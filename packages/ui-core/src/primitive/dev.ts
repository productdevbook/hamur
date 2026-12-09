/**
 * Every development message of the kernel and the binding runtime goes through here, inside a
 * `process.env.NODE_ENV !== 'production'` branch, so a production bundle has none. The size stage
 * of `scripts/ui/perf/index.ts` fails when a production entry contains the prefix (`DEV_PREFIX`).
 */
export const DEV_PREFIX = 'Base UI: primitive '

export function devMessage(primitive: string, text: string) {
  return `${DEV_PREFIX}${primitive}: ${text}`
}

export function devError(primitive: string, text: string): never {
  throw new Error(devMessage(primitive, text))
}
