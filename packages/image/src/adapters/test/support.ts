import { resolveOptions } from "../../options.ts"
import none from "../../providers/none.ts"
import { createHamurProvider } from "../../providers/hamur-url.ts"
import { createImage } from "../../runtime/image.ts"
import { createImgAttributes, type ImgAttributes } from "../../runtime/img.ts"
import { createPictureAttributes, type PictureAttributes } from "../../runtime/picture.ts"
import type { ImageProvider, ImageRuntimeOptions, ImageSources } from "../../types.ts"

export const SOURCES: ImageSources = { "/a.png": [1200, 800, "png", "aaaaaaaa"] }

/** The conformance snippet. */
export const SNIPPET = { src: "/a.png", width: 300, sizes: "sm:100vw md:50vw", alt: "" }

export const ATTRIBUTES =
  'src="/_hamur/image/v_aaaaaaaa,w_1200/a.png.webp" srcset="/_hamur/image/v_aaaaaaaa,w_640/a.png.webp 640w, /_hamur/image/v_aaaaaaaa,w_768/a.png.webp 768w, /_hamur/image/v_aaaaaaaa,w_1200/a.png.webp 1200w" sizes="(min-width: 768px) 50vw, (min-width: 640px) 100vw, 100vw" width="300" height="200" alt="" loading="lazy" decoding="async"'

export const SRC = "/_hamur/image/v_aaaaaaaa,w_1200/a.png.webp"

/** Preact and Vue write an empty attribute value bare; the attribute means the same. */
export const BARE_ATTRIBUTES = ATTRIBUTES.replace('alt=""', "alt")

export function testEnvironment(warn: (message: string) => void = () => {}, sources: ImageSources = SOURCES) {
  const resolved = resolveOptions({}, { rootDir: "/app", publicDirs: ["/app/public"], exists: () => true })
  const options: ImageRuntimeOptions = {
    baseURL: "/",
    provider: resolved.provider,
    providers: {},
    presets: resolved.presets,
    screens: resolved.screens,
    densities: resolved.densities,
    widths: resolved.widths,
    format: resolved.format,
    domains: resolved.domains,
    alias: resolved.alias,
  }
  const providers: Record<string, ImageProvider> = { hamur: createHamurProvider(sources), none }
  return { options, sources, providers, warn }
}

export function testImgAttributes(warn: (message: string) => void = () => {}): ImgAttributes {
  return createImgAttributes(createImage(testEnvironment()), warn)
}

export const SIZES = "(min-width: 768px) 50vw, (min-width: 640px) 100vw, 100vw"

export const SOURCE =
  '<source type="image/webp" srcset="/_hamur/image/v_aaaaaaaa,w_640/a.png.webp 640w, /_hamur/image/v_aaaaaaaa,w_768/a.png.webp 768w, /_hamur/image/v_aaaaaaaa,w_1200/a.png.webp 1200w" sizes="(min-width: 768px) 50vw, (min-width: 640px) 100vw, 100vw">'

/** The `<img>` of a PNG source in its own format. */
export const LEGACY_IMG = `<img ${ATTRIBUTES.replaceAll(".webp", ".png")}>`

export const PICTURE = `<picture>${SOURCE}${LEGACY_IMG}</picture>`

export const PICTURE_SNIPPET = { ...SNIPPET, format: "webp" as const }

/** Libraries differ in the closing `/>`, a bare empty `alt`, hydration keys, Svelte's event replay and the whitespace between tags; the markup means the same. */
export function canonical(html: string): string {
  return html
    .replace(/<!--.*?-->/g, "")
    .replace(/ _hk=(?:"[^"]*"|[^\s>]*)/g, "")
    .replace(/ onload="this\.__e=event" onerror="this\.__e=event"/g, "")
    .replace(/\s*\/>/g, ">")
    .replace(/<(\w+) >/g, "<$1>")
    .replace(/ alt(?=[ >])/g, ' alt=""')
    .replace(/>\s+</g, "><")
    .replace(/ srcSet=/gi, " srcset=")
}

export function testPictureAttributes(
  providers: Record<string, ImageProvider> = {},
  warn: (message: string) => void = () => {},
): PictureAttributes {
  const environment = testEnvironment(warn)
  return createPictureAttributes(
    createImgAttributes(createImage({ ...environment, providers: { ...environment.providers, ...providers } }), warn),
    {
      options: environment.options,
      providers: { ...environment.providers, ...providers },
    },
  )
}

export const SRCSET = / srcset="([^"]*)"/.exec(ATTRIBUTES)![1]!

/** The `<img>` of `ATTRIBUTES` with `preload`: eager, and fetchpriority high. */
export const PRELOAD_ATTRIBUTES = `${ATTRIBUTES.replace('loading="lazy"', 'loading="eager"')} fetchpriority="high"`

export const PRELOAD_BARE_ATTRIBUTES = PRELOAD_ATTRIBUTES.replace('alt=""', "alt")

/** The attributes of the one `<link>` in the rendered head `tags`; throws when there is not exactly one. */
export function preloadLink(tags: string[]): Record<string, string> {
  const links = tags.filter((tag) => tag.startsWith("<link"))
  if (links.length !== 1) throw new Error(`expected one <link>, got ${links.length}: ${links.join("")}`)
  return Object.fromEntries([...links[0]!.matchAll(/ ([\w-]+)="([^"]*)"/g)].map(([, name, value]) => [name!, value!]))
}

export const PRELOAD_LINK = {
  rel: "preload",
  as: "image",
  href: SRC,
  imagesrcset: SRCSET,
  imagesizes: SIZES,
  fetchpriority: "high",
}

export const SOURCE_SRCSET = / srcset="([^"]*)"/.exec(SOURCE)![1]!

export const PICTURE_PRELOAD_LINK = {
  rel: "preload",
  as: "image",
  href: SOURCE_SRCSET.split(" ")[0]!,
  imagesrcset: SOURCE_SRCSET,
  imagesizes: SIZES,
  fetchpriority: "high",
  type: "image/webp",
}
