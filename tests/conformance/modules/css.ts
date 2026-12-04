import { pagePath, type ConformanceCheck, type ConformanceLibrary } from "../module-runner.ts"

export const module = "@hamur/css"

export const fixtureDeps = "css-sass"

const PAGES: Record<ConformanceLibrary, string> = {
  react: `import "../css-module.scss";\nexport default function Page() {\n  return <main><h1 className="sass-title">Sass module</h1></main>;\n}\n`,
  preact: `import "../css-module.scss";\nexport default function Page() {\n  return <main><h1 class="sass-title">Sass module</h1></main>;\n}\n`,
  solid: `import "../css-module.scss";\nexport default function Page() {\n  return <main><h1 class="sass-title">Sass module</h1></main>;\n}\n`,
  vue: `<script setup lang="ts">\nimport "../css-module.scss";\n</script>\n\n<template>\n  <main><h1 class="sass-title">Sass module</h1></main>\n</template>\n`,
  svelte: `<script lang="ts">\n  import "../css-module.scss";\n</script>\n\n<main><h1 class="sass-title">Sass module</h1></main>\n`,
  html: `import "../css-module.scss";\nexport default function Page(): string {\n  return \`<main><h1 class="sass-title">Sass module</h1></main>\`;\n}\n`,
}

export const files = (library: ConformanceLibrary): Record<string, string> => ({
  "app/css-module.scss": "$c: red;\n.sass-title { color: $c }\n",
  [pagePath(library, "css-module")]: PAGES[library],
})

export const checks: ConformanceCheck[] = [
  {
    name: "a page importing a .scss file builds in the client and server builds and renders with a stylesheet link",
    path: "/css-module",
    contains: ["Sass module", /<link\b[^>]*\.css"/],
  },
]
