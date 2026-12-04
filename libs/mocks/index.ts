import { authHandlers } from './auth.handlers';
import { ccmHandlers } from './ccm.handlers';
import { findingsHandlers } from './findings.handlers';
import { meHandlers } from './me.handlers';
import { missionsHandlers } from './missions.handlers';
import { publicHandlers } from './public.handlers';
import { tasksHandlers } from './tasks.handlers';

/** Tous les handlers MSW de la Plateforme Fonctionnelle (un groupe par fichier de contrat). */
export const handlers = [...authHandlers, ...meHandlers, ...missionsHandlers, ...findingsHandlers, ...ccmHandlers, ...tasksHandlers, ...publicHandlers];

export * from './auth.handlers';
export * from './ccm.handlers';
export * from './findings.handlers';
export * from './me.handlers';
export * from './missions.handlers';
export * from './public.handlers';
export * from './tasks.handlers';
