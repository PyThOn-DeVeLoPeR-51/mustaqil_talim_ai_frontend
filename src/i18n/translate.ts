import messages from './messages.json';
export type Locale = 'uz' | 'en' | 'ru';
export const normalize = (text: string) => text.replace(/[‘’ʻʼ`]/g, "'").replace(/\s+/g, ' ').trim();
const catalog = messages as Record<string, { en: string; ru: string }>;
export function translate<T>(locale: Locale, value: T, ...args: unknown[]): T {
  if (typeof value !== 'string') return value;
  const entry = catalog[normalize(value)];
  const text = locale === 'uz' ? value : entry?.[locale] ?? (value.includes('; ') ? value.split('; ').map(part => catalog[normalize(part)]?.[locale] ?? part).join('; ') : value);
  return text.replace(/\{(\d+)\}/g, (match, index) => Number(index) < args.length ? String(args[Number(index)]) : match) as T;
}
