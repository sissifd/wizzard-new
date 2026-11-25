import de from './de.json';

type Translations = typeof de;

export function t(key: string, params?: Record<string, string | number>): string {
  const parts = key.split('.');
  let current: unknown = de as Translations;
  for (const part of parts) {
    if (typeof current !== 'object' || current === null) return key;
    current = (current as Record<string, unknown>)[part];
  }
  if (typeof current !== 'string') return key;
  if (!params) return current;
  return current.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
}
