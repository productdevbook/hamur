import { pagePath, type ConformanceCheck, type ConformanceLibrary } from "../module-runner.ts"

export const module = "@hamur/pwa"

const TEXT = "installable: false · needRefresh: false · offlineReady: false"

const ACTIONS = `data-pwa="install"`

/** One page per library that prints the three flags and has an install and an update button; the text is the same everywhere. */
function page(library: ConformanceLibrary): string {
  const label = (read: (name: string) => string) =>
    `\`installable: \${${read("installable")}} · needRefresh: \${${read("needRefresh")}} · offlineReady: \${${read("offlineReady")}}\``
  const buttons = (click: (call: string) => string) =>
    `<button type="button" ${ACTIONS} ${click("pwa.install()")}>Install</button><button type="button" data-pwa="update" ${click("pwa.update()")}>Update</button>`
  if (library === "html") {
    return `import { usePwa } from "@hamur/pwa/html";

export default function Page(): string {
  const pwa = usePwa();
  const text = () => ${label((name) => `pwa.${name}`)};
  if (typeof window !== "undefined") {
    const paint = () => {
      const target = document.querySelector('[data-pwa="state"]');
      if (target) target.textContent = text();
    };
    pwa.subscribe(paint);
    queueMicrotask(paint);
    document.addEventListener("click", (event) => {
      const button = event.target instanceof Element ? event.target.closest("[data-pwa]") : null;
      if (button?.getAttribute("data-pwa") === "install") void pwa.install();
      if (button?.getAttribute("data-pwa") === "update") void pwa.update();
    });
  }
  return \`<main><h1>PWA module</h1><p data-pwa="state">\${text()}</p><button type="button" data-pwa="install">Install</button><button type="button" data-pwa="update">Update</button></main>\`;
}
`
  }
  if (library === "vue") {
    return `<script setup lang="ts">
import { usePwa } from "@hamur/pwa/vue";

const pwa = usePwa();
const { needRefresh, offlineReady, installable } = pwa;
</script>

<template>
  <main>
    <h1>PWA module</h1>
    <p data-pwa="state">{{ \`installable: \${installable} · needRefresh: \${needRefresh} · offlineReady: \${offlineReady}\` }}</p>
    <button type="button" data-pwa="install" @click="pwa.install()">Install</button>
    <button type="button" data-pwa="update" @click="pwa.update()">Update</button>
  </main>
</template>
`
  }
  if (library === "svelte") {
    return `<script lang="ts">
  import { usePwa } from "@hamur/pwa/svelte";

  const pwa = usePwa();
</script>

<main>
  <h1>PWA module</h1>
  <p data-pwa="state">{${label((name) => `pwa.${name}`)}}</p>
  <button type="button" data-pwa="install" onclick={() => pwa.install()}>Install</button>
  <button type="button" data-pwa="update" onclick={() => pwa.update()}>Update</button>
</main>
`
  }
  const accessor = library === "solid" ? (name: string) => `pwa.${name}()` : (name: string) => `pwa.${name}`
  return `import { usePwa } from "@hamur/pwa/${library}";

export default function Page() {
  const pwa = usePwa();
  return (
    <main>
      <h1>PWA module</h1>
      <p data-pwa="state">{${label(accessor)}}</p>
      ${buttons((call) => `onClick={() => void ${call}}`)}
    </main>
  );
}
`
}

export const files = (library: ConformanceLibrary): Record<string, string | Uint8Array> => ({
  [pagePath(library, "pwa-state")]: page(library),
})

export const checks: ConformanceCheck[] = [
  { name: "usePwa() renders all three flags false on the server", path: "/pwa-state", contains: ["PWA module", TEXT] },
]
