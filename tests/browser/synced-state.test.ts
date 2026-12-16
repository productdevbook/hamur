import { afterAll, beforeAll, expect } from "bun:test"
import { join } from "node:path"
import {
  browserDescribe,
  browserTest,
  editFile,
  LIBRARIES,
  libraryDescribe,
  openPage,
  previewChanged,
  SERVER_TIMEOUT,
} from "./runner.ts"

const MOUNT = `const mounted = globalThis as { syncedMounts?: number };
  mounted.syncedMounts = (mounted.syncedMounts ?? 0) + 1;`

const PAGES: Record<string, [file: string, source: string]> = {
  react: [
    "synced.tsx",
    `import { useEffect } from "react";
import { useSyncedState } from "@hamur/adapter-react";

export default function Synced() {
  const [count, setCount] = useSyncedState("count", 0);
  useEffect(() => {
    ${MOUNT}
  }, []);
  return (
    <main>
      <h1>Synced</h1>
      <p>{\`Count: \${count}\`}</p>
      <button onClick={() => setCount(count + 1)}>Increment</button>
    </main>
  );
}
`,
  ],
  preact: [
    "synced.tsx",
    `import { useEffect } from "preact/hooks";
import { useSyncedState } from "@hamur/adapter-preact";

export default function Synced() {
  const [count, setCount] = useSyncedState("count", 0);
  useEffect(() => {
    ${MOUNT}
  }, []);
  return (
    <main>
      <h1>Synced</h1>
      <p>{\`Count: \${count}\`}</p>
      <button onClick={() => setCount(count + 1)}>Increment</button>
    </main>
  );
}
`,
  ],
  solid: [
    "synced.tsx",
    `import { onSettled } from "solid-js";
import { useSyncedState } from "@hamur/adapter-solid";

export default function Synced() {
  const [count, setCount] = useSyncedState("count", 0);
  onSettled(() => {
    ${MOUNT}
  });
  return (
    <main>
      <h1>Synced</h1>
      <p>{\`Count: \${count()}\`}</p>
      <button onClick={() => setCount(count() + 1)}>Increment</button>
    </main>
  );
}
`,
  ],
  vue: [
    "synced.vue",
    `<script setup lang="ts">
import { onMounted } from "vue";
import { useSyncedState } from "@hamur/adapter-vue";

const count = useSyncedState("count", 0);
onMounted(() => {
  ${MOUNT}
});
</script>

<template>
  <main>
    <h1>Synced</h1>
    <p>Count: {{ count }}</p>
    <button @click="count++">Increment</button>
  </main>
</template>
`,
  ],
  svelte: [
    "synced.svelte",
    `<script lang="ts">
  import { onMount } from "svelte";
  import { useSyncedState } from "@hamur/adapter-svelte";

  const count = useSyncedState("count", 0);
  onMount(() => {
    ${MOUNT}
  });
</script>

<main>
  <h1>Synced</h1>
  <p>Count: {count.value}</p>
  <button onclick={() => count.value++}>Increment</button>
</main>
`,
  ],
  angular: [
    "synced.ts",
    `import { Component, afterNextRender } from "@angular/core";
import { injectSyncedState } from "@hamur/adapter-angular";

@Component({
  template: \`<main>
    <h1>Synced</h1>
    <p>Count: {{ count() }}</p>
    <button (click)="count.set(count() + 1)">Increment</button>
  </main>\`,
})
export default class Synced {
  readonly count = injectSyncedState("count", 0);

  constructor() {
    afterNextRender(() => {
      ${MOUNT}
    });
  }
}
`,
  ],
  html: [
    "synced.ts",
    `import { useSyncedState } from "@hamur/adapter-html";

export default function Synced(): string {
  const count = useSyncedState("count", 0);
  const bound = globalThis as { syncedMounts?: number };
  if (typeof document !== "undefined" && bound.syncedMounts === undefined) {
    ${MOUNT}
    count.subscribe((value) => {
      const element = document.getElementById("synced-count");
      if (element) element.textContent = \`Count: \${value}\`;
    });
    document.addEventListener("click", (event) => {
      if ((event.target as Element).closest("#synced-increment")) count.set(count.get() + 1);
    });
  }
  return \`<main><h1>Synced</h1><p id="synced-count">Count: \${count.get()}</p><button id="synced-increment">Increment</button></main>\`;
}
`,
  ],
}

browserDescribe("useSyncedState", () => {
  for (const library of LIBRARIES) {
    libraryDescribe(library, `conformance-${library} · preview with server.syncedState`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>> | undefined
      beforeAll(async () => {
        server = await previewChanged(library, "synced-state", async (root) => {
          const [file, source] = PAGES[library]!
          await editFile(root, "hamur.config.ts", (config) =>
            config.replace(
              "export default defineConfig(() => ({",
              "export default defineConfig(() => ({\n  server: { syncedState: true },",
            ),
          )
          await Bun.write(join(root, "app/pages", file), source)
        })
      }, SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = {
        label: `${library}-synced-state`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        "two pages share one value: an increment in one shows in the other within 200 ms, each mounts once",
        target,
        async (first) => {
          const served = await (await fetch(new URL("/synced", server!.origin))).text()
          expect(served).toContain("Count: 0")
          const second = await openPage(server!.origin)
          try {
            await first.goto("/synced")
            await second.goto("/synced")
            await first.waitForLines(["Synced", "Count: 0"])
            await second.waitForLines(["Synced", "Count: 0"])
            for (const page of [first, second])
              await page.waitFor(
                () => page.evaluate("globalThis.syncedMounts"),
                (mounts) => mounts === 1,
                "the page to mount",
              )

            await first.click("Increment")
            await second.waitForText("Count: 1")
            await first.waitForText("Count: 1")

            await second.click("Increment")
            await first.waitForText("Count: 2", 200)
            await second.waitForText("Count: 2")

            expect(await first.evaluate("globalThis.syncedMounts")).toBe(1)
            expect(await second.evaluate("globalThis.syncedMounts")).toBe(1)
            expect(first.problems()).toEqual([])
            expect(second.problems()).toEqual([])
          } finally {
            await second.close()
          }
        },
      )
    })
  }
})
