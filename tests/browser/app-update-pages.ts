import { pagePath, type ModuleLibrary } from "../conformance/module-runner.ts"
import { angularPage } from "./angular-page.ts"

/** `useAppUpdate()` of the library on a page that prints it, a button that calls `check()`, and a `Link` to /about. The source holds no template literal: it is written into the fixture as is. */
const LINE = `"available: " + `

function source(library: ModuleLibrary, title: string): string {
  if (library === "angular") {
    return angularPage({
      imports: [`import { Link, injectAppUpdate } from "@hamur/adapter-angular";`],
      uses: ["Link"],
      template: `<main><h1>${title}</h1><p data-update="state">{{ "available: " + update.available() + " · build: " + (update.buildId() ?? "none") }}</p><button type="button" data-update="check" (click)="update.check()">Check</button><a hamurLink="/about">About</a></main>`,
      body: ["readonly update = injectAppUpdate();"],
    })
  }
  if (library === "html") {
    return [
      `import { Link, useAppUpdate } from "@hamur/adapter-html";`,
      ``,
      `export default function Page(): string {`,
      `  const update = useAppUpdate();`,
      `  const text = () => ${LINE}update.available + " · build: " + (update.buildId ?? "none");`,
      `  if (typeof window !== "undefined") {`,
      `    const paint = () => {`,
      `      const target = document.querySelector('[data-update="state"]');`,
      `      if (target) target.textContent = text();`,
      `    };`,
      `    update.subscribe(paint);`,
      `    queueMicrotask(paint);`,
      `    document.addEventListener("click", (event) => {`,
      `      if (event.target instanceof Element && event.target.closest('[data-update="check"]')) void update.check();`,
      `    });`,
      `  }`,
      `  return "<main><h1>${title}</h1><p data-update=\\"state\\">" + text() + "</p><button type=\\"button\\" data-update=\\"check\\">Check</button>" + Link({ to: "/about", children: "About" }) + "</main>";`,
      `}`,
      ``,
    ].join("\n")
  }
  if (library === "vue") {
    return [
      `<script setup lang="ts">`,
      `import { Link, useAppUpdate } from "@hamur/adapter-vue";`,
      ``,
      `const { available, buildId, check } = useAppUpdate();`,
      `</script>`,
      ``,
      `<template>`,
      `  <main>`,
      `    <h1>${title}</h1>`,
      `    <p data-update="state">{{ "available: " + available + " · build: " + (buildId ?? "none") }}</p>`,
      `    <button type="button" data-update="check" @click="check()">Check</button>`,
      `    <Link to="/about">About</Link>`,
      `  </main>`,
      `</template>`,
      ``,
    ].join("\n")
  }
  if (library === "svelte") {
    return [
      `<script lang="ts">`,
      `  import { Link, useAppUpdate } from "@hamur/adapter-svelte";`,
      ``,
      `  const update = useAppUpdate();`,
      `</script>`,
      ``,
      `<main>`,
      `  <h1>${title}</h1>`,
      `  <p data-update="state">{"available: " + update.available + " · build: " + (update.buildId ?? "none")}</p>`,
      `  <button type="button" data-update="check" onclick={() => update.check()}>Check</button>`,
      `  <Link to="/about">About</Link>`,
      `</main>`,
      ``,
    ].join("\n")
  }
  const read = (name: string) => (library === "solid" ? `update.${name}()` : `update.${name}`)
  return [
    `import { Link, useAppUpdate } from "@hamur/adapter-${library}";`,
    ``,
    `export default function Page() {`,
    `  const update = useAppUpdate();`,
    `  return (`,
    `    <main>`,
    `      <h1>${title}</h1>`,
    `      <p data-update="state">{"available: " + ${read("available")} + " · build: " + (${read("buildId")} ?? "none")}</p>`,
    `      <button type="button" data-update="check" onClick={() => void update.check()}>Check</button>`,
    `      <Link to="/about">About</Link>`,
    `    </main>`,
    `  );`,
    `}`,
    ``,
  ].join("\n")
}

export const APP_UPDATE_TITLE = "App update"
export const APP_UPDATE_TITLE_NEXT = "App update next"

/** The page of the first build; `appUpdatePageNext` has another heading, so its client chunk and the build id differ. None for qwik, whose adapter exports no `useAppUpdate`. */
export const appUpdatePage = (library: ModuleLibrary): Record<string, string> =>
  library === "qwik" ? {} : { [pagePath(library, "app-update")]: source(library, APP_UPDATE_TITLE) }
export const appUpdatePageNext = (library: ModuleLibrary): Record<string, string> =>
  library === "qwik" ? {} : { [pagePath(library, "app-update")]: source(library, APP_UPDATE_TITLE_NEXT) }
