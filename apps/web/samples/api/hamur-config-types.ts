import type { HamurConfig, ResolvedConfig } from "hamur"

export const config = { framework: "vue", ssr: false } satisfies HamurConfig

export function describe(resolved: ResolvedConfig): string {
  return `${resolved.framework} on ${resolved.preset}, output in ${resolved.outputDir}`
}
