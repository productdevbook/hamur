declare module "@tailwindcss/postcss" {
  export interface TailwindPostcssOptions {
    base?: string
    optimize?: boolean | { minify?: boolean }
    transformAssetUrls?: boolean
  }
  export default function tailwindcss(options?: TailwindPostcssOptions): unknown
}

declare module "@unocss/postcss" {
  export interface UnoPostcssPluginOptions {
    cwd?: string
    configOrPath?: string | object
  }
  export default function unocss(options?: UnoPostcssPluginOptions): unknown
}

declare module "@unocss/preset-mini" {
  export default function presetMini(): object
}

declare module "*?inline" {
  const css: string
  export default css
}

declare module "*.css"
