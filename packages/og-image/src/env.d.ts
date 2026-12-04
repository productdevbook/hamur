interface ImportMeta {
  readonly dev?: boolean
  readonly prerender?: boolean
}

declare module "#hamur/og-image/config" {
  /** What the server reads of `ogImage`, the templates and the build; it holds no secret. */
  const config: import("./build/templates.ts").OgImageRuntime
  export default config
}

declare module "#hamur/og-image/fonts" {
  /** The `@font-face` rules of `ogImage.fonts` and the Noto Color Emoji faces, resolved at build. */
  const fonts: import("./fonts.ts").OgFontData
  export default fonts
}

declare module "#hamur/og-image/templates" {
  /** Template name → a lazy import of its module in the server build; the default export is an `OgTemplate`, or a component for a name in `config.components`. */
  const templates: Record<string, () => Promise<{ default: unknown }>>
  export default templates
}

declare module "#hamur/env/source" {
  /** The run-time env: `process.env`, or the `cloudflare:workers` env on the cloudflare family. */
  export const env: Record<string, string | undefined>
  export const atLoad: boolean
}

declare module "#hamur/og-image/adapter" {
  /** The `renderComponent` of the adapter's server entry; `undefined` while no template in `app/og/` is a component. */
  const renderComponent: import("hamur/adapter").AdapterServerEntry["renderComponent"]
  export default renderComponent
}

declare module "#hamur/og-image/raster" {
  /** The preset's run-time rasteriser of `.png` images: `Bun.WebView` on bun and in `hamur dev`, Browser Rendering on cloudflare; `undefined` elsewhere, where the route answers SVG. */
  const raster: import("./raster/job.ts").RuntimeRaster | undefined
  export default raster
}
