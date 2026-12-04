// Loads hamur so the augmentation below resolves in a program where nothing else imports bare "hamur".
import type {} from "hamur"

export { default } from "./module.ts"
export type { OgImageInput, OgTemplates } from "./template.ts"

/** The `ogImage` config key. */
export interface OgImageOptions {
  template?: string
  width?: number
  height?: number
  prerender?: boolean
  runtime?: false | { cloudflare?: string; bun?: boolean }
  fonts?: string[]
  emoji?: "noto" | false
}

declare module "hamur" {
  interface HamurModuleOptions {
    ogImage?: OgImageOptions
  }
}
