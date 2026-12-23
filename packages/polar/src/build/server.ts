import { DiagnosticError, diagnostic, runtimeName, type HamurContext } from "hamur/kit"
import { shown, type ResolvedPolarOptions, type SecretKey } from "../options.ts"
import type { PolarServer } from "../types.ts"
import { HAMUR_E7201 } from "../diagnostics/HAMUR_E7201.ts"
import { HAMUR_E7206 } from "../diagnostics/HAMUR_E7206.ts"
import { HAMUR_E7207 } from "../diagnostics/HAMUR_E7207.ts"
import { HAMUR_E7208 } from "../diagnostics/HAMUR_E7208.ts"
import { HAMUR_E7209 } from "../diagnostics/HAMUR_E7209.ts"
import { HAMUR_W7210 } from "../diagnostics/HAMUR_W7210.ts"

export interface PolarRun {
  dev: boolean
  /** The build is made by `hamur/test`'s `setup` or the test preload (`HAMUR_TEST_BUILD`), so no test reaches Polar. */
  testBuild: boolean
}

export function chooseServer(configured: PolarServer | undefined, { dev, testBuild }: PolarRun): PolarServer {
  if (testBuild) return "fake"
  if (dev && configured === "production") throw new DiagnosticError(HAMUR_E7209, {})
  return configured ?? (dev ? "fake" : "production")
}

/** `site.url`, or the variable that stands in for it. */
export const siteUrlOf = (hamur: HamurContext): string | undefined =>
  hamur.options.site.url ?? (process.env.HAMUR_SITE_URL || undefined)

/** The load error of an option that every call to Polar reads and the config does not set. */
export function requireSecrets(options: ResolvedPolarOptions, keys: readonly SecretKey[]): void {
  for (const key of keys)
    if (options[key] === undefined)
      throw new DiagnosticError(HAMUR_E7201, {
        subject: `polar.${key}`,
        expected: 'env("NAME")',
        shown: shown(undefined),
      })
}

/** The errors and the warning of a build that is neither `hamur dev` nor a test build. */
export function checkBuild(
  options: ResolvedPolarOptions,
  server: PolarServer,
  preset: string,
  siteUrl: string | undefined,
): string | undefined {
  if (runtimeName(preset) === "static") throw new DiagnosticError(HAMUR_E7206, {})
  if (server === "fake") throw new DiagnosticError(HAMUR_E7208, {})
  if (siteUrl === undefined) throw new DiagnosticError(HAMUR_E7207, {})
  requireSecrets(options, ["accessToken", "webhookSecret"])
  return server === "sandbox" ? diagnostic(HAMUR_W7210, {}) : undefined
}
