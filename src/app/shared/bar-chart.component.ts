import { AfterViewInit, Component, ElementRef, OnDestroy, effect, input, signal, viewChild } from '@angular/core';
import type { EChartsType } from 'echarts/core';

export interface BarPoint {
  label: string;
  value: number;
  /** Token CSS de couleur (`--ct-…`) ; par défaut la primaire. La couleur ne porte jamais seule le sens. */
  colorToken?: string;
}

/**
 * Diagramme à barres (Apache ECharts, chargé à la demande) : une série, infobulle, zoom si la série est
 * longue, couleurs prises dans les tokens --ct-* (thème du tenant, clair/sombre), sens droite-gauche, et
 * un tableau des mêmes valeurs pour l'accessibilité.
 */
@Component({
  selector: 'ct-bar-chart',
  standalone: true,
  template: `
    <figure>
      <div #host class="plot" [style.height.px]="height()" role="img" [attr.aria-label]="title()"></div>
      <details>
        <summary>Voir les valeurs</summary>
        <table>
          <caption>{{ title() }}</caption>
          <tbody>
            @for (p of points(); track p.label) {
              <tr [attr.data-cy]="pointCy()"><th scope="row">{{ p.label }}</th><td>{{ p.value }}</td></tr>
            }
          </tbody>
        </table>
      </details>
    </figure>
  `,
  styles: [
    `
      figure { margin: 0; }
      .plot { width: 100%; }
      summary { cursor: pointer; color: var(--ct-color-muted); font-size: 0.82rem; }
      table { width: auto; min-width: 14rem; border-collapse: collapse; margin-top: var(--ct-space-2); font-size: 0.85rem; }
      caption { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
      th, td { text-align: start; padding: var(--ct-space-1) var(--ct-space-3); border-bottom: 1px solid var(--ct-color-border); font-weight: 400; height: auto; }
      td { text-align: end; font-variant-numeric: tabular-nums; }
    `,
  ],
})
export class BarChartComponent implements AfterViewInit, OnDestroy {
  readonly points = input.required<BarPoint[]>();
  readonly title = input.required<string>();
  readonly height = input(220);
  readonly horizontal = input(false);
  /** `data-cy` posé sur chaque ligne du tableau des valeurs. */
  readonly pointCy = input('chart-point');

  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  private readonly chart = signal<EChartsType | undefined>(undefined);
  private readonly themeTick = signal(0);
  private cleanup: (() => void)[] = [];
  private destroyed = false;

  constructor() {
    effect(() => {
      this.themeTick();
      this.render(this.chart(), this.points(), this.horizontal());
    });
  }

  async ngAfterViewInit(): Promise<void> {
    const { init } = await import('./echarts-setup');
    if (this.destroyed) return;
    const el = this.host().nativeElement;
    const instance = init(el, undefined, { renderer: 'svg' });

    const resize = new ResizeObserver(() => instance.resize());
    resize.observe(el);
    const repaint = () => this.themeTick.update((v) => v + 1);
    const attrs = new MutationObserver(repaint);
    attrs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'dir'] });
    const dark = window.matchMedia('(prefers-color-scheme: dark)');
    dark.addEventListener('change', repaint);
    this.cleanup = [() => resize.disconnect(), () => attrs.disconnect(), () => dark.removeEventListener('change', repaint), () => instance.dispose()];
    this.chart.set(instance);
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.cleanup.forEach((c) => c());
  }

  private render(chart: EChartsType | undefined, points: BarPoint[], horizontal: boolean): void {
    if (!chart) return;
    const css = getComputedStyle(this.host().nativeElement);
    const token = (name: string) => css.getPropertyValue(name).trim();
    const rtl = css.direction === 'rtl';
    const text = { color: token('--ct-color-muted'), fontFamily: css.fontFamily, fontSize: 12 };
    const category = {
      type: 'category' as const,
      data: points.map((p) => p.label),
      axisLabel: text,
      axisTick: { show: false },
      axisLine: { lineStyle: { color: token('--ct-color-border') } },
      inverse: horizontal ? true : rtl,
      position: horizontal && rtl ? ('right' as const) : undefined,
    };
    const value = {
      type: 'value' as const,
      minInterval: 1,
      axisLabel: text,
      splitLine: { lineStyle: { color: token('--ct-color-border') } },
      inverse: horizontal && rtl,
      position: !horizontal && rtl ? ('right' as const) : undefined,
    };
    const zoom = !horizontal && points.length > 14;
    chart.setOption(
      {
        animation: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        grid: { left: 8, right: 8, top: 24, bottom: zoom ? 56 : 8, containLabel: true },
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          backgroundColor: token('--ct-color-surface'),
          borderColor: token('--ct-color-border'),
          textStyle: { color: token('--ct-color-text'), fontFamily: css.fontFamily },
        },
        dataZoom: zoom ? [{ type: 'slider', height: 20, bottom: 8 }, { type: 'inside' }] : [],
        xAxis: horizontal ? value : category,
        yAxis: horizontal ? category : value,
        series: [
          {
            type: 'bar',
            name: this.title(),
            barMaxWidth: 28,
            data: points.map((p) => ({
              value: p.value,
              itemStyle: {
                color: token(p.colorToken ?? '--ct-color-primary'),
                borderRadius: horizontal ? (rtl ? [4, 0, 0, 4] : [0, 4, 4, 0]) : [4, 4, 0, 0],
              },
            })),
            label: { show: points.length <= 14, position: horizontal ? (rtl ? 'left' : 'right') : 'top', color: token('--ct-color-text') },
          },
        ],
      },
      true,
    );
  }
}
