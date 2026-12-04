import { setRuntimeEnv } from "../server/runtime-env.ts"

export const netlifyEnv = (): Record<string, unknown> =>
  (globalThis as { Netlify?: { env: { toObject(): Record<string, string> } } }).Netlify?.env.toObject() ??
  globalThis.process?.env ??
  {}

setRuntimeEnv(netlifyEnv)
