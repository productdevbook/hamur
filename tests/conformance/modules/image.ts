import { pagePath, type ConformanceCheck, type ModuleLibrary } from "../module-runner.ts"

export const module = "@hamur/image"

type Library = Exclude<ModuleLibrary, "qwik">

/** A PNG header with the given size: all the build reads of a source. */
function png(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(33)
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52])
  const view = new DataView(bytes.buffer)
  view.setUint32(16, width)
  view.setUint32(20, height)
  bytes.set([8, 6], 24)
  return bytes
}

const PROPS = `src="/a.png" width="300" sizes="sm:100vw md:50vw" alt=""`

const PICTURE_PROPS = `${PROPS} format="webp"`

type Repeat = (markup: string) => string

const tsx = (library: "react" | "preact" | "solid", component: string, props: string, times: Repeat): string =>
  `import { ${component} } from "@hamur/image/${library}";\nexport default function Page() {\n  return <main><h1>Image module</h1>${times(`<${component} ${props} />`)}</main>;\n}\n`

const vue = (props: string, component: string, times: Repeat): string =>
  `<script setup lang="ts">\nimport { ${component} } from "@hamur/image/vue";\n</script>\n\n<template>\n  <main><h1>Image module</h1>${times(`<${component} ${props} />`)}</main>\n</template>\n`

const svelte = (props: string, component: string, times: Repeat): string =>
  `<script lang="ts">\n  import { ${component} } from "@hamur/image/svelte";\n</script>\n\n<main><h1>Image module</h1>${times(`<${component} ${props} />`)}</main>\n`

const html = (call: string, component: string, preload: number): string =>
  `import { ${component} } from "@hamur/image/html";\nexport default function Page(): string {\n  return \`<main><h1>Image module</h1>${`\${${component}(${call})}`.repeat(Math.max(preload, 1))}</main>\`;\n}\n`

/** The properties are bound, not written as attributes, so the element holds only what the directive writes, in the order of the other libraries. */
const angularImg = (props: string, tag: "img hamurImg" | "hamur-picture", times: Repeat): string => {
  const bound = props
    .replace(`src="/a.png"`, `[src]="'/a.png'"`)
    .replace(`width="300"`, `[width]="300"`)
    .replace(`sizes="sm:100vw md:50vw"`, `[sizes]="'sm:100vw md:50vw'"`)
    .replace(`alt=""`, `[alt]="''"`)
    .replace(`format="webp"`, `[format]="'webp'"`)
  const name = tag === "hamur-picture" ? "Picture" : "Img"
  return `import { Component } from "@angular/core";\nimport { ${name} } from "@hamur/image/angular";\n\n@Component({\n  imports: [${name}],\n  template: \`<main><h1>Image module</h1>${times(`<${tag} ${bound} />`)}</main>\`,\n})\nexport default class Page {}\n`
}

const CALL = `{ src: "/a.png", width: 300, sizes: "sm:100vw md:50vw", alt: "" }`

const pages = (component: "Img" | "Picture", preload = 0): Record<Library, string> => {
  const props = `${component === "Img" ? PROPS : PICTURE_PROPS}${preload ? " preload" : ""}`
  const call = (component === "Img" ? CALL : CALL.replace(" }", `, format: "webp" }`)).replace(
    " }",
    preload ? ", preload: true }" : " }",
  )
  const times = (markup: string): string => markup.repeat(Math.max(preload, 1))
  return {
    react: tsx("react", component, props, times),
    preact: tsx("preact", component, props, times),
    solid: tsx("solid", component, props, times),
    vue: vue(props, component, times),
    svelte: svelte(props, component, times),
    html: html(call, component, preload),
    angular: angularImg(props, component === "Img" ? "img hamurImg" : "hamur-picture", times),
  }
}

const CUSTOM_PAGES: Record<Library, string> = {
  angular: `import { Component } from "@angular/core";\nimport { getSizes } from "@hamur/image/angular";\n\n@Component({\n  template: \`<main><h1>Image module</h1><div [attr.data-src]="src"></div></main>\`,\n})\nexport default class Page {\n  readonly src = getSizes("/a.png", { width: 300, sizes: "sm:100vw md:50vw" }).src;\n}\n`,
  react: `import { Img } from "@hamur/image/react";\nexport default function Page() {\n  return <main><h1>Image module</h1><Img ${PROPS}>{({ src }) => <div data-src={src} />}</Img></main>;\n}\n`,
  preact: `import { Img } from "@hamur/image/preact";\nexport default function Page() {\n  return <main><h1>Image module</h1><Img ${PROPS}>{({ src }) => <div data-src={src} />}</Img></main>;\n}\n`,
  solid: `import { Img } from "@hamur/image/solid";\nexport default function Page() {\n  return <main><h1>Image module</h1><Img ${PROPS}>{({ src }) => <div data-src={src} />}</Img></main>;\n}\n`,
  vue: `<script setup lang="ts">\nimport { Img } from "@hamur/image/vue";\n</script>\n\n<template>\n  <main><h1>Image module</h1><Img ${PROPS}><template #default="{ src }"><div :data-src="src"></div></template></Img></main>\n</template>\n`,
  svelte: `<script lang="ts">\n  import { Img } from "@hamur/image/svelte";\n</script>\n\n<main><h1>Image module</h1><Img ${PROPS}>{#snippet children({ src })}<div data-src={src}></div>{/snippet}</Img></main>\n`,
  html: `import { Img } from "@hamur/image/html";\nexport default function Page(): string {\n  return \`<main><h1>Image module</h1>\${Img({ ...${CALL}, custom: ({ src }) => \`<div data-src="\${src}"></div>\` })}</main>\`;\n}\n`,
}

const IMG_PAGES = pages("Img")
const PICTURE_PAGES = pages("Picture")
const PRELOAD_PAGES = pages("Img", 1)
const PRELOAD_TWICE_PAGES = pages("Img", 2)

export const files = (library: Library): Record<string, string | Uint8Array> => ({
  "public/a.png": png(1200, 800),
  [pagePath(library, "image-module")]: IMG_PAGES[library],
  [pagePath(library, "picture-module")]: PICTURE_PAGES[library],
  [pagePath(library, "image-custom")]: CUSTOM_PAGES[library],
  [pagePath(library, "image-preload")]: PRELOAD_PAGES[library],
  [pagePath(library, "image-preload-twice")]: PRELOAD_TWICE_PAGES[library],
})

/** The snippet: the same attributes in every library; React writes `srcSet`, Solid adds `_hk`, Svelte adds its `onload`/`onerror` event replay, and React and Svelte may close the tag with `/>`. */
const ATTRIBUTES =
  /<img(?: _hk=(?:"[^"]*"|[^\s>]*))? src="\/_hamur\/image\/[^"]*a\.png\.webp" srcset="[^"]*a\.png\.webp 1200w" sizes="\(min-width: 768px\) 50vw, \(min-width: 640px\) 100vw, 100vw" width="300" height="200" alt(?:="")? loading="lazy" decoding="async"(?: onload="this\.__e=event" onerror="this\.__e=event")?\s*\/?>/i

/** One webp `<source>` then the png `<img>`; the libraries differ in `_hk`, event replay, comments and whitespace between the tags. */
const GAP = String.raw`(?:\s|<!--.*?-->)*`
const PICTURE = new RegExp(
  `<picture[^>]*>${GAP}<source[^>]* type="image/webp"[^>]* srcset="[^"]*a\\.png\\.webp 1200w"[^>]*>${GAP}<img[^>]* srcset="[^"]*a\\.png\\.png 1200w"[^>]*>${GAP}</picture>`,
  "i",
)

/** A custom render writes the app's own `<div>` with the computed `src`, and no `<img>`. */
const CUSTOM = /<div(?: _hk=(?:"[^"]*"|[^\s>]*))? data-src="\/_hamur\/image\/[^"]*a\.png\.webp"\s*(?:\/>|>\s*<\/div>)/i

/** The head holds one image preload link whose `imagesrcset` is the img's own `srcset` (the backreference), however many `Img` share the `src`; `TWO_LINKS` matches a second one. */
const IMAGE_LINK = String.raw`<link\b(?=[^>]* rel="preload")(?=[^>]* as="image")[^>]*>`
const PRELOAD_LINK =
  /<link\b(?=[^>]* rel="preload")(?=[^>]* as="image")(?=[^>]* fetchpriority="high")[^>]* imagesrcset="([^"]*)"[^>]*>[\s\S]*<img\b[^>]* srcset="\1"/i
const PRELOAD_IMG = /<img\b(?=[^>]* loading="eager")(?=[^>]* fetchpriority="high")[^>]*>/i
const TWO_LINKS = new RegExp(`${IMAGE_LINK}[\\s\\S]*${IMAGE_LINK}`, "i")

export const checks: ConformanceCheck[] = [
  {
    name: "<Img> of a local source renders src, srcset, sizes, width, height, alt, loading and decoding",
    path: "/image-module",
    contains: ["Image module", ATTRIBUTES],
  },
  {
    name: "<Picture> of a PNG source with format webp renders one webp <source> and an <img> in png",
    path: "/picture-module",
    contains: ["Image module", PICTURE],
  },
  {
    name: "<Img> with a custom render outputs the app's <div data-src> with the computed src",
    path: "/image-custom",
    contains: ["Image module", CUSTOM],
    excludes: ["<img"],
  },
  {
    name: "<Img preload> pushes one preload link whose imagesrcset is the img's srcset, and the img is eager with fetchpriority high",
    path: "/image-preload",
    contains: ["Image module", PRELOAD_LINK, PRELOAD_IMG],
    excludes: [TWO_LINKS],
  },
  {
    name: "two <Img preload> of one src push one preload link",
    path: "/image-preload-twice",
    contains: ["Image module", PRELOAD_LINK, PRELOAD_IMG],
    excludes: [TWO_LINKS],
  },
]
