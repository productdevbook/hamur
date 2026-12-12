import type { HamurContext } from "../build/context.ts"
import type { Preset } from "./index.ts"

/** What an Edge Function preset (`netlify-edge`, `lambda-edge`) cannot take: it is one bundle with no prerender-time drivers. */
export function edgeFunctionProblems(hamur: HamurContext, preset: Preset): string[] {
  const problems: string[] = []
  if (Object.keys(hamur.options.devStorage ?? {}).length) {
    problems.push(
      `devStorage is not supported with the "${preset.name}" preset: the prerender loads its drivers with a top-level await, which an Edge Function bundle cannot hold`,
    )
  }
  if (Object.keys(hamur.options.build?.serverBundles ?? {}).length) {
    problems.push(`build.serverBundles is not supported on the "${preset.name}" preset: an Edge Function is one file`)
  }
  return problems
}
