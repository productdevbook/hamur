import { setRuntimeEnv } from "../server/runtime-env.ts"

const specifier = "cloudflare:workers"
const platform = await import(specifier).then(
  (mod: { env: Record<string, unknown> }) => mod.env,
  () => undefined,
)
if (platform) setRuntimeEnv(() => platform)
