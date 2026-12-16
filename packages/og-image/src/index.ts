export { default } from "./module.ts"
export type { OgImageInput, OgTemplates } from "./template.ts"

/** What `ogImage()` takes. */
export interface OgImageOptions {
  template?: string
  width?: number
  height?: number
  prerender?: boolean
  runtime?: false | { cloudflare?: string; bun?: boolean }
  fonts?: string[]
  emoji?: "noto" | false
}
