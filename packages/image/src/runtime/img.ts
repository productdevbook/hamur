import type { ImageMeta } from "hamur"
import type { HeadInput } from "hamur/app"
import type { ImageFit, ImageFormat, ImageProviderChoice, HamurImagePreset } from "../types.ts"
import type { ImageApi } from "./image.ts"
import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E6021 } from "../diagnostics/HAMUR_E6021.ts"
import { HAMUR_E6022 } from "../diagnostics/HAMUR_E6022.ts"
import type { SizesInput } from "./sizes.ts"

/** A number of CSS pixels: `300`, `"300"` or `"300px"`. */
export type ImgPixels = number | `${number}` | `${number}px`

/** `ImgOptions` but `provider` and `modifiers`. */
export interface ImgCommonOptions {
  src: string | ImageMeta
  /** `""` for a decorative image. */
  alt: string
  width?: ImgPixels
  height?: ImgPixels
  sizes?: SizesInput
  densities?: number[]
  format?: ImageFormat
  quality?: number
  fit?: ImageFit
  preset?: HamurImagePreset
  loading?: "lazy" | "eager"
  /** The LCP image; `loading="eager"`, `fetchpriority="high"` unless set, and a `<link rel="preload" as="image">` in the head. */
  preload?: boolean
  /** A URL or data URL painted as the `<img>`'s background until it loads (`import blur from "./hero.jpg?placeholder"`). */
  placeholder?: string
  /** A class on the `<img>` until it loads. */
  placeholderClass?: string
}

/** The props every adapter's `Img` takes besides the `<img>` attributes it passes through; `modifiers` is typed by the `provider` beside it. */
export type ImgOptions = ImgCommonOptions & ImageProviderChoice

export type ImgAttributes = (props: object) => Record<string, unknown>

const PIXELS = /^(\d+(?:\.\d+)?)(?:px)?$/

const devWarn = (message: string): void => {
  if ((import.meta as { dev?: boolean }).dev) console.warn(message)
}

const defined = <T extends object>(values: T): T =>
  Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined)) as T

/** The attributes of an `<img>` in the order `src srcset sizes width height alt loading decoding fetchpriority`, then the props that are not `Img`'s own. `fetchpriority` is lower-case here; React's adapter renames it. */
export function createImgAttributes(
  api: Pick<ImageApi, "getSizes">,
  warn: (message: string) => void = devWarn,
): ImgAttributes {
  const warned = new Set<string>()
  const once = (key: string, message: string): void => {
    if (warned.has(key)) return
    warned.add(key)
    warn(message)
  }
  return (props: object) => {
    const {
      src,
      alt,
      width,
      height,
      sizes,
      densities,
      format,
      quality,
      fit,
      modifiers,
      provider,
      preset,
      loading,
      preload,
      placeholder: _placeholder,
      placeholderClass: _placeholderClass,
      decoding,
      fetchpriority,
      ...rest
    } = props as unknown as ImgOptions & {
      decoding?: string
      fetchpriority?: string
    } & Record<string, unknown>
    const source = typeof src === "string" ? src : src?.src
    if (typeof source !== "string") throw new DiagnosticError(HAMUR_E6021, {})
    const label = `<Img src=${JSON.stringify(source)}>`
    const pixels = (name: string, value: unknown): number | undefined => {
      if (value === undefined) return undefined
      if (typeof value === "number" && Number.isFinite(value) && value > 0) return value
      const match = typeof value === "string" ? PIXELS.exec(value) : null
      if (match && Number(match[1]) > 0) return Number(match[1])
      throw new DiagnosticError(HAMUR_E6022, { label, name, value: JSON.stringify(value) })
    }
    if (alt === undefined) once(`alt ${source}`, `[image] ${label} has no alt; pass alt="" for a decorative image`)
    const w = pixels("width", width)
    const h = pixels("height", height)
    const resolved = api.getSizes(src, {
      ...defined({ sizes, densities, provider, preset, width: w, height: h }),
      modifiers: { ...modifiers, ...defined({ fit, format, quality }) },
    })
    if (resolved.width === undefined && resolved.height === undefined) {
      once(`size ${source}`, `[image] ${label} has no width and height; the layout shifts when it loads`)
    }
    return defined({
      src: resolved.src,
      srcset: resolved.srcset,
      sizes: resolved.sizes,
      width: resolved.width,
      height: resolved.height,
      alt,
      loading: loading ?? (preload ? "eager" : "lazy"),
      decoding: decoding ?? "async",
      fetchpriority: fetchpriority ?? (preload ? "high" : undefined),
      ...rest,
    })
  }
}

const camel = (name: string): string => name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())

/** The style the placeholder paints, in CSS property names. */
export function placeholderStyle(url: string): Record<string, string> {
  return {
    "background-image": `url("${url.replace(/["\\\n\r]/g, encodeURIComponent)}")`,
    "background-size": "cover",
    "background-position": "center",
    "background-repeat": "no-repeat",
  }
}

export interface PlaceholderTarget {
  /** React: `className` and an object `style` with camel-case names. */
  react?: boolean
}

/**
 * `attributes` with the placeholder's `style` and class added until the image has loaded. The app's own style wins over the placeholder's;
 * a string style stays a string and an object stays an object (React always takes an object).
 */
export function applyPlaceholder(
  attributes: Record<string, unknown>,
  props: { placeholder?: unknown; placeholderClass?: unknown },
  loaded: boolean,
  target: PlaceholderTarget = {},
): Record<string, unknown> {
  const url = typeof props.placeholder === "string" && props.placeholder !== "" ? props.placeholder : undefined
  const added =
    typeof props.placeholderClass === "string" && props.placeholderClass !== "" ? props.placeholderClass : undefined
  if (loaded || (url === undefined && added === undefined)) return attributes
  const out = { ...attributes }
  if (url !== undefined) {
    const style = out.style
    const own = placeholderStyle(url)
    if (target.react || (style !== undefined && typeof style !== "string")) {
      const rename = target.react ? camel : (name: string) => name
      const merged: Record<string, unknown> = Object.fromEntries(
        Object.entries(own).map(([name, value]) => [rename(name), value]),
      )
      if (typeof style === "string") {
        for (const declaration of style.split(";")) {
          const colon = declaration.indexOf(":")
          if (colon > 0) merged[rename(declaration.slice(0, colon).trim())] = declaration.slice(colon + 1).trim()
        }
      } else Object.assign(merged, style)
      out.style = merged
    } else {
      const css = Object.entries(own)
        .map(([name, value]) => `${name}: ${value}`)
        .join("; ")
      out.style = typeof style === "string" && style.trim() !== "" ? `${css}; ${style}` : css
    }
  }
  if (added !== undefined) {
    const key = target.react ? "className" : "class"
    const existing = out[key]
    out[key] =
      existing === undefined || existing === ""
        ? added
        : typeof existing === "string"
          ? `${existing} ${added}`
          : [existing, added]
  }
  return out
}

export type ImagePreloadLink = NonNullable<HeadInput["link"]>[number]

/** The `<link rel="preload" as="image">` of an image's attributes, keyed `image:<href>` so two `Img` of one source give one link. `source` is a `Picture`'s first `<source>`: its `srcset`, `sizes` and `type` replace the `<img>`'s. The link takes the `<img>`'s `crossorigin` and `referrerpolicy`, since a preload made in another request mode is fetched twice. */
export function imagePreloadLink(
  attributes: Record<string, unknown>,
  source?: { type: string; srcset: string; sizes?: string },
): ImagePreloadLink {
  const srcset = source ? source.srcset : attributes.srcset
  const sizes = source ? source.sizes : attributes.sizes
  const href = source ? source.srcset.split(/\s/)[0]! : String(attributes.src)
  const link: ImagePreloadLink = { key: `image:${href}`, rel: "preload", as: "image", href }
  if (srcset !== undefined) link.imagesrcset = String(srcset)
  if (sizes !== undefined) link.imagesizes = String(sizes)
  if (attributes.fetchpriority !== undefined) link.fetchpriority = String(attributes.fetchpriority)
  const crossorigin = attributes.crossorigin ?? attributes.crossOrigin
  if (crossorigin !== undefined && crossorigin !== null && crossorigin !== false)
    link.crossorigin = crossorigin === true || crossorigin === "" ? "anonymous" : String(crossorigin)
  const referrerpolicy = attributes.referrerpolicy ?? attributes.referrerPolicy
  if (typeof referrerpolicy === "string" && referrerpolicy !== "") link.referrerpolicy = referrerpolicy
  if (source) link.type = source.type
  return link
}

/** What a `custom` render receives. `imgAttrs` is spread on the app's own `<img>`; in a client library it also holds that library's `load` and `error` listeners and a ref. */
export interface ImgState<Attributes extends object = Record<string, unknown>> {
  imgAttrs: Attributes
  src: string
  isLoaded: boolean
}

export interface ImgEvents {
  load(event: Event): void
  error(event: Event): void
  /** Fires `load` or `error` on an image the browser finished before the listeners existed. */
  replay(image: HTMLImageElement): void
}

/**
 * The listeners of one `<img>`: each calls the app's own handler once per `src`, so an image that the browser finished while the page was
 * still hydrating (no event) and one whose event is still on its way (a fresh mount) both fire exactly once.
 */
export function createImgEvents(
  handlers: () => { load?: (event: Event) => void; error?: (event: Event) => void },
  loaded: (value: boolean) => void,
): ImgEvents {
  let settled: string | undefined
  const once = (event: Event): boolean => {
    const src = (event.target as HTMLImageElement | null)?.src ?? ""
    if (settled === src) return false
    settled = src
    return true
  }
  return {
    load(event) {
      if (!once(event)) return
      loaded(true)
      handlers().load?.(event)
    },
    error(event) {
      if (!once(event)) return
      loaded(false)
      handlers().error?.(event)
    },
    replay: replayImage,
  }
}

/** Fires `load` or `error` on an image the browser finished before the listeners existed. */
export function replayImage(image: HTMLImageElement): void {
  if (!image.complete || !image.getAttribute("src")) return
  image.dispatchEvent(new Event(image.naturalWidth > 0 ? "load" : "error"))
}

/**
 * Loads the image of `attributes` off the page and sends its `load` or `error` to `events`, for a custom render that may draw no `<img>`
 * until `isLoaded`. An `<img>` the render does draw with `imgAttrs` fires for the same `src`, which `events` runs once. The result stops it.
 */
export function watchImage(attributes: Record<string, unknown>, events: Pick<ImgEvents, "load" | "error">): () => void {
  if (typeof Image === "undefined" || typeof attributes.src !== "string") return () => {}
  const image = new Image()
  image.onload = events.load
  image.onerror = (event) => events.error(event as Event)
  const srcset = attributes.srcset ?? attributes.srcSet
  if (typeof attributes.sizes === "string") image.sizes = attributes.sizes
  if (typeof srcset === "string") image.srcset = srcset
  image.src = attributes.src
  return () => {
    image.onload = null
    image.onerror = null
  }
}
