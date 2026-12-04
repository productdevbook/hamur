import type { HamurContext } from "./context.ts"

/** The deployment id the `vercel` and `vercel-static` presets pin a page to, read at build; `undefined` unless Vercel's skew protection is on. */
export function vercelDeploymentId(
  hamur: HamurContext,
  env: Record<string, string | undefined> = process.env,
): string | undefined {
  const { preset } = hamur.options
  if (preset !== "vercel" && preset !== "vercel-static") return undefined
  const id = env.VERCEL_DEPLOYMENT_ID
  return env.VERCEL_SKEW_PROTECTION_ENABLED === "1" && id ? id : undefined
}
