import type { ModuleId } from '../types/platform';

export const LOGIN_PATH = '/login';

export const MODULE_TO_PATH: Record<ModuleId, string> = {
  overview: '/dashboard',
  safety: '/safety',
  cracks: '/cracks',
  planning: '/planning',
  costing: '/costing',
  reports: '/reports',
};

const PATH_TO_MODULE: Record<string, ModuleId> = {
  '/dashboard': 'overview',
  '/safety': 'safety',
  '/cracks': 'cracks',
  '/planning': 'planning',
  '/costing': 'costing',
  '/reports': 'reports',
};

export function normalizePathname(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed === '' ? '/' : trimmed.toLowerCase();
}

export function resolveModuleFromPath(pathname: string): ModuleId | null {
  const normalized = normalizePathname(pathname);
  return PATH_TO_MODULE[normalized] ?? null;
}
