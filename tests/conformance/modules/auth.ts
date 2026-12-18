import { pagePath, type ConformanceCheck, type ModuleLibrary } from "../module-runner.ts"
import { memory } from "../../../packages/hamur/src/storage/index.ts"

export const module = "@hamur/auth"

export const env = { HAMUR_KEY: Buffer.from(new Uint8Array(32).fill(9)).toString("base64url") }

export const config = { storage: { session: memory() } }

type Library = Exclude<ModuleLibrary, "qwik">

const tsx = (library: "react" | "preact"): string =>
  `import { useUserSession } from "@hamur/auth/${library}";\nexport default function Page() {\n  const { loggedIn, user } = useUserSession();\n  return <main><h1>Auth module</h1><p>{loggedIn ? \`Welcome \${user?.name}\` : "Logged out"}</p></main>;\n}\n`

const PAGES: Record<Library, string> = {
  react: tsx("react"),
  preact: tsx("preact"),
  solid: `import { useUserSession } from "@hamur/auth/solid";\nexport default function Page() {\n  const { loggedIn, user } = useUserSession();\n  return <main><h1>Auth module</h1><p>{loggedIn() ? \`Welcome \${user()?.name}\` : "Logged out"}</p></main>;\n}\n`,
  vue: `<script setup lang="ts">\nimport { useUserSession } from "@hamur/auth/vue";\nconst { loggedIn, user } = useUserSession();\n</script>\n\n<template>\n  <main><h1>Auth module</h1><p>{{ loggedIn ? \`Welcome \${user?.name}\` : "Logged out" }}</p></main>\n</template>\n`,
  svelte: `<script lang="ts">\n  import { useUserSession } from "@hamur/auth/svelte";\n  const session = useUserSession();\n</script>\n\n<main><h1>Auth module</h1><p>{$session.loggedIn ? \`Welcome \${$session.user?.name}\` : "Logged out"}</p></main>\n`,
  html: `import { useUserSession } from "@hamur/auth/html";\nexport default function Page(): string {\n  const { loggedIn, user } = useUserSession();\n  return \`<main><h1>Auth module</h1><p>\${loggedIn ? \`Welcome \${user?.name}\` : "Logged out"}</p></main>\`;\n}\n`,
  angular: `import { Component } from "@angular/core";\nimport { injectUserSession } from "@hamur/auth/angular";\n\n@Component({\n  template: \`<main><h1>Auth module</h1><p>{{ session.loggedIn() ? "Welcome" : "Logged out" }}</p></main>\`,\n})\nexport default class Page {\n  readonly session = injectUserSession();\n}\n`,
}

export const files = (library: Library): Record<string, string> => ({
  [pagePath(library, "auth-module")]: PAGES[library],
})

export const checks: ConformanceCheck[] = [
  {
    name: "the adapter entry's useUserSession renders a visitor without a session as logged out",
    path: "/auth-module",
    contains: ["Auth module", "Logged out"],
    excludes: ["Welcome"],
  },
]
