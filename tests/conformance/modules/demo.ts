import { readFileSync } from "node:fs"
import { join } from "node:path"
import { posix } from "../../utils/paths.ts"
import { pagePath, type ConformanceCheck, type ConformanceLibrary } from "../module-runner.ts"

export const module = posix(join(import.meta.dir, "demo/module.ts"))

export const entryPath = (library: ConformanceLibrary): string => `app/demo/${library}.ts`

const PAGES: Record<ConformanceLibrary, string> = {
  react: `import { demoLabel } from "../demo/react.ts";\nexport default function Page() {\n  return <main><h1>Demo module</h1><p>{demoLabel()}</p></main>;\n}\n`,
  preact: `import { demoLabel } from "../demo/preact.ts";\nexport default function Page() {\n  return <main><h1>Demo module</h1><p>{demoLabel()}</p></main>;\n}\n`,
  solid: `import { demoLabel } from "../demo/solid.ts";\nexport default function Page() {\n  return <main><h1>Demo module</h1><p>{demoLabel()}</p></main>;\n}\n`,
  vue: `<script setup lang="ts">\nimport { demoLabel } from "../demo/vue.ts";\nconst label = demoLabel();\n</script>\n\n<template>\n  <main><h1>Demo module</h1><p>{{ label }}</p></main>\n</template>\n`,
  svelte: `<script lang="ts">\n  import { demoLabel } from "../demo/svelte.ts";\n  const label = demoLabel();\n</script>\n\n<main><h1>Demo module</h1><p>{label}</p></main>\n`,
  html: `import { demoLabel } from "../demo/html.ts";\nexport default function Page(): string {\n  return \`<main><h1>Demo module</h1><p>\${demoLabel()}</p></main>\`;\n}\n`,
}

export function files(library: ConformanceLibrary): Record<string, string> {
  return {
    [entryPath(library)]: readFileSync(join(import.meta.dir, "demo", `${library}.ts`), "utf8"),
    [pagePath(library, "demo-module")]: PAGES[library],
  }
}

export const checks: ConformanceCheck[] = [
  {
    name: "the module is loaded and its adapter entry renders",
    path: "/demo-module",
    contains: [/demo:(react|vue|preact|svelte|solid|html)/],
    headers: { "x-demo-module": "on" },
  },
]
