import type { HamurRuntimeEnv } from "./event.ts"

let provider: (() => Record<string, unknown>) | undefined

/** A preset entry's own env source, registered before the app's modules load; without one `useRuntimeEnv()` reads `process.env`. */
export function setRuntimeEnv(next: (() => Record<string, unknown>) | undefined): void {
  provider = next
}

/** The platform's env without an event: `cloudflare:workers`' `env` on cloudflare, `Netlify.env.toObject()` on netlify, `process.env` elsewhere. Works at module scope and in plugins before a request. */
export function useRuntimeEnv(): HamurRuntimeEnv {
  return (provider ? provider() : (globalThis.process?.env ?? {})) as unknown as HamurRuntimeEnv
}

let preset: string | undefined

/** Called with the preset name by `setServerRuntimeConfig`; kept here so the fetch client reads it without the server config's imports. */
export function setRuntimePreset(name: string | undefined): void {
  preset = name
}

export function runtimePreset(): string | undefined {
  return preset
}
