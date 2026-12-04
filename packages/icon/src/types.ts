/** One icon of the Iconify JSON format; `width` and `height` default to the collection's, then 16. */
export interface IconifyIcon {
  body: string
  width?: number
  height?: number
  left?: number
  top?: number
  /** Quarter turns clockwise. */
  rotate?: number
  hFlip?: boolean
  vFlip?: boolean
  hidden?: boolean
}

/** An alias: another icon of the collection by name, with its own size or transformation over the parent's. */
export interface IconifyAlias extends Omit<Partial<IconifyIcon>, "body"> {
  parent: string
}

/** The Iconify JSON format of `@iconify-json/<prefix>/icons.json`, read with no Iconify package. */
export interface IconifyJSON {
  prefix: string
  icons: Record<string, IconifyIcon>
  aliases?: Record<string, IconifyAlias>
  width?: number
  height?: number
  left?: number
  top?: number
  not_found?: string[]
}

export type IconMode = "svg" | "css"

export type IconCustomize = (content: string, name: string, prefix: string) => string

/** The props every adapter's `Icon` takes; every other attribute goes on the `<svg>` or the `<span>`. */
export interface IconProps {
  /** `"mdi:home"`, `"i-mdi-home"` or `"i-mdi:home"`. */
  name: string
  /** Default `"1em"`; a number is CSS pixels. */
  size?: string | number
  /** Default `"svg"`. */
  mode?: IconMode
  /** The icon's accessible name; without it the icon is decorative. */
  title?: string
  /** Receives the icon's body and returns the one drawn. */
  customize?: IconCustomize
}

/** The keys of `icon` that `Icon` reads at render, sent as `runtimeConfig.public.icon`. */
export interface IconDefaults {
  size?: string | number
  class?: string
  mode?: IconMode
  aliases?: Record<string, string>
}

/** `icon` in `hamur.config.ts`. */
export interface IconOptions extends IconDefaults {
  provider?: "server" | "iconify" | "none"
  iconifyApiEndpoint?: string
  fallbackToApi?: boolean
  fetchTimeout?: number
  serverBundle?: "local" | false | { collections: string[] }
  clientBundle?: { icons?: string[]; scan?: boolean | { include?: string[]; exclude?: string[] }; sizeLimitKb?: number }
  customCollections?: Array<{ prefix: string; dir: string; recursive?: boolean }>
  cssLayer?: string
  cssSelectorPrefix?: string
  cssWherePseudo?: boolean
  cssClasses?: boolean
}

/** `#hamur/icon/options`: what the render reads. */
export interface IconRuntimeOptions {
  /** Every prefix the build knows, longest first, so the `i-` form finds the longest that leaves a name. */
  prefixes: string[]
  /** The prefixes of the icon server bundle, each `<prefix>.json` of `useStorage("assets:icons")`. */
  serverBundle: string[]
  /** Where the browser asks for an icon the payload and the client bundle lack. */
  provider: "server" | "iconify" | "none"
  iconifyApiEndpoint: string
  fetchTimeout: number
  cssLayer?: string
  cssSelectorPrefix: string
  cssWherePseudo: boolean
}

/** `app.modulePayload.icon`, the icons a server render used, by prefix, in the Iconify JSON shape. */
export type IconPayload = Record<string, { icons: Record<string, IconifyIcon> }>

/** `#hamur/icon/endpoint`: what the endpoint reads. */
export interface IconEndpointOptions {
  dev: boolean
  fallbackToApi: boolean
  iconifyApiEndpoint: string
  fetchTimeout: number
}
