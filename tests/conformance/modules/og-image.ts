import { pagePath, type ConformanceCheck, type ConformanceLibrary } from "../module-runner.ts"

export const module = "@hamur/og-image"

export const config = {
  preset: "bun",
  site: { url: "https://example.com", name: "Conformance" },
  routeRules: { "/og/card": { prerender: true }, "/og/component": { prerender: true } },
}

const CALL = `defineOgImage({ props: { title: "Hello OG" }, alt: "A card" });`
const COMPONENT_CALL = `defineOgImage({ template: "Card", props: { title: "Hello OG" } });`

/** `app/og/Card` in each library's form, a component, and for html the `.ts` template. */
const CARDS: Record<ConformanceLibrary, [string, string]> = {
  react: [
    "app/og/Card.tsx",
    `export default function Card(props: { title: string }) {\n  return (\n    <div style={{ display: "flex", color: "#fff" }}>\n      <h1>{props.title}</h1>\n    </div>\n  );\n}\n`,
  ],
  preact: [
    "app/og/Card.tsx",
    `export default function Card(props: { title: string }) {\n  return (\n    <div style={{ display: "flex", color: "#fff" }}>\n      <h1>{props.title}</h1>\n    </div>\n  );\n}\n`,
  ],
  solid: [
    "app/og/Card.tsx",
    `export default function Card(props: { title: string }) {\n  return (\n    <div style={{ display: "flex", color: "#fff" }}>\n      <h1>{props.title}</h1>\n    </div>\n  );\n}\n`,
  ],
  vue: [
    "app/og/Card.vue",
    `<script setup lang="ts">\ndefineProps<{ title: string }>();\n</script>\n\n<template>\n  <div style="display: flex; color: #fff">\n    <h1>{{ title }}</h1>\n  </div>\n</template>\n`,
  ],
  svelte: [
    "app/og/Card.svelte",
    `<script lang="ts">\n  let { title }: { title: string } = $props();\n</script>\n\n<div style="display: flex; color: #fff">\n  <h1>{title}</h1>\n</div>\n`,
  ],
  html: [
    "app/og/Card.ts",
    `import { defineOgTemplate, html } from "@hamur/og-image/template";\n\nexport default defineOgTemplate((props: { title: string }) => html\`<div style="display: flex; color: #fff"><h1>\${props.title}</h1></div>\`);\n`,
  ],
}

/** One call in each library's form, in a page that only renders a heading. */
function page(library: ConformanceLibrary, call = CALL): string {
  if (library === "html")
    return `import { defineOgImage } from "@hamur/og-image/html";\n\nexport default function Page(): string {\n  ${call}\n  return "<main><h1>OG</h1></main>";\n}\n`
  if (library === "vue")
    return `<script setup lang="ts">\nimport { defineOgImage } from "@hamur/og-image/vue";\n${call}\n</script>\n\n<template>\n  <main><h1>OG</h1></main>\n</template>\n`
  if (library === "svelte")
    return `<script lang="ts">\n  import { defineOgImage } from "@hamur/og-image/svelte";\n  ${call}\n</script>\n\n<main><h1>OG</h1></main>\n`
  return `import { defineOgImage } from "@hamur/og-image/${library}";\n\nexport default function Page() {\n  ${call}\n  return <main><h1>OG</h1></main>;\n}\n`
}

export const files = (library: ConformanceLibrary): Record<string, string> => ({
  [pagePath(library, "og/card")]: page(library),
  [pagePath(library, "og/component")]: page(library, COMPONENT_CALL),
  [CARDS[library][0]]: CARDS[library][1],
})

const IMAGE = String.raw`https://example\.com/_hamur/og/og/card\.[0-9a-f]{8}\.png"`
const COMPONENT_IMAGE = String.raw`https://example\.com/_hamur/og/og/component\.[0-9a-f]{8}\.png"`

export const checks: ConformanceCheck[] = [
  {
    name: "K116 · on a prerendered page defineOgImage writes the absolute og:image, its size, type and alt, and the Twitter card",
    path: "/og/card",
    contains: [
      new RegExp(`<meta property="og:image" content="${IMAGE}`),
      '<meta property="og:image:width" content="1200"',
      '<meta property="og:image:height" content="630"',
      '<meta property="og:image:type" content="image/png"',
      '<meta property="og:image:alt" content="A card"',
      new RegExp(`<meta name="twitter:image" content="${IMAGE}`),
      '<meta name="twitter:card" content="summary_large_image"',
      '"hamur:og-image"',
    ],
    excludes: ["?p="],
  },
  {
    name: "K117 · a page naming an app/og/Card template (a component, for html a .ts file) gets a versioned PNG URL",
    path: "/og/component",
    contains: [
      new RegExp(`<meta property="og:image" content="${COMPONENT_IMAGE}`),
      '<meta property="og:image:width" content="1200"',
      '<meta name="twitter:card" content="summary_large_image"',
    ],
    excludes: ["?p=", "no template"],
  },
]
