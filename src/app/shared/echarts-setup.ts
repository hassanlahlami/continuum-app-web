// Only the ECharts modules actually used: static named imports so the bundler can drop the rest.
// This file is itself loaded on demand by the chart component.
import { BarChart } from 'echarts/charts';
import { DataZoomComponent, GridComponent, TooltipComponent } from 'echarts/components';
import { init, use } from 'echarts/core';
import { SVGRenderer } from 'echarts/renderers';

use([BarChart, GridComponent, TooltipComponent, DataZoomComponent, SVGRenderer]);

export { init };
