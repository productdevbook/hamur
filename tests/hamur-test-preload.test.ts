import { afterAll, describe, expect, test } from "bun:test"
import { realpathSync } from "node:fs"
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { linkPackages } from "./utils/app.ts"
import { track } from "./utils/processes.ts"

const TEMPLATES = join(import.meta.dir, "../packages/hamur/templates")
const TIMEOUT = 300_000

const COUNTERS: Record<string, { ext: string; source: string }> = {
  vue: {
    ext: "vue",
    source: [
      `<script setup lang="ts">`,
      `import { ref } from "vue";`,
      `import { useStep } from "../composables/useStep.ts";`,
      `const count = ref(0);`,
      `const by = useStep();`,
      `</script>`,
      ``,
      `<template>`,
      `  <button type="button">Count: {{ count }} Step: {{ by }}</button>`,
      `</template>`,
      ``,
    ].join("\n"),
  },
  svelte: {
    ext: "svelte",
    source: [
      `<script lang="ts">`,
      `  import { useStep } from "../composables/useStep.ts";`,
      `  let count = 0;`,
      `  const by = useStep();`,
      `</script>`,
      ``,
      `<button type="button">Count: {count} Step: {by}</button>`,
      ``,
    ].join("\n"),
  },
  react: {
    ext: "tsx",
    source: [
      `import { useState } from "react";`,
      `import { useStep } from "../composables/useStep.ts";`,
      ``,
      `export default function Counter() {`,
      `  const [count] = useState(0);`,
      `  const by = useStep();`,
      `  return <button type="button">Count: {count} Step: {by}</button>;`,
      `}`,
      ``,
    ].join("\n"),
  },
  solid: {
    ext: "tsx",
    source: [
      `import { createSignal } from "solid-js";`,
      `import { useStep } from "../composables/useStep.ts";`,
      ``,
      `export default function Counter() {`,
      `  const [count] = createSignal(0);`,
      `  const by = useStep();`,
      `  return <button type="button">Count: {count()} Step: {by}</button>;`,
      `}`,
      ``,
    ].join("\n"),
  },
}

const COMPOSABLE = `export function useStep(): number {\n  return 2;\n}\n`

const childTest = (ext: string) =>
  [
    `import { expect, test } from "bun:test";`,
    `import { renderComponent } from "hamur/test";`,
    `import Counter from "./app/components/Counter.` + ext + `";`,
    `import { useStep } from "./app/composables/useStep.ts";`,
    ``,
    `test("the component and the composable load through the preload", async () => {`,
    `  expect(useStep()).toBe(2);`,
    `  const { html } = await renderComponent(Counter);`,
    `  expect(html.replace(/<!--[^>]*-->/g, "")).toContain("Count: 0 Step: 2");`,
    `});`,
    ``,
  ].join("\n")

const roots: string[] = []
afterAll(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))))

async function initApp(framework: string, files: Record<string, string>): Promise<string> {
  const root = realpathSync(await mkdtemp(join(tmpdir(), "hamur-preload-")))
  roots.push(root)
  await cp(join(TEMPLATES, framework), root, { recursive: true })
  // The raw template still holds init's {{name}} placeholder, which the sample test's page render would evaluate.
  await rm(join(root, "test"), { recursive: true, force: true })
  await linkPackages(root)
  await writeFile(join(root, "package.json"), JSON.stringify({ name: "preload-app", private: true, type: "module" }))
  await writeFile(join(root, "bunfig.toml"), `[test]\npreload = ["hamur/test/preload"]\n`)
  for (const [file, source] of Object.entries(files)) {
    await mkdir(dirname(join(root, file)), { recursive: true })
    await writeFile(join(root, file), source)
  }
  return root
}

async function bunTest(root: string, env: Record<string, string> = {}): Promise<{ code: number; output: string }> {
  const vars: Record<string, string | undefined> = { ...process.env, ...env }
  delete vars.VITEST
  delete vars.HAMUR_TEST_ROOT
  if (!("HAMUR_TEST_TARGET" in env)) delete vars.HAMUR_TEST_TARGET
  const child = track(Bun.spawn([process.execPath, "test"], { cwd: root, env: vars, stdout: "pipe", stderr: "pipe" }))
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  return { code, output: stdout + "\n" + stderr }
}

describe("hamur/test/preload in apps made by hamur init", () => {
  for (const [framework, { ext, source }] of Object.entries(COUNTERS)) {
    test(
      framework + ": a test file imports a component that imports its composable",
      async () => {
        const root = await initApp(framework, {
          ["app/components/Counter." + ext]: source,
          "app/composables/useStep.ts": COMPOSABLE,
          "counter.test.ts": childTest(ext),
        })
        const result = await bunTest(root)
        expect({ code: result.code, output: result.output }).toMatchObject({ code: 0 })
      },
      TIMEOUT,
    )
  }

  test(
    "an import of an unknown #hamur module fails with the virtual module's error",
    async () => {
      const root = await initApp("react", {
        "app/utils/broken.ts": `import "#hamur/does-not-exist";\nexport const broken = 1;\n`,
        "broken.test.ts": `import { test } from "bun:test";\ntest("loads", async () => {\n  await import("./app/utils/broken.ts");\n});\n`,
      })
      const result = await bunTest(root)
      expect(result.code).not.toBe(0)
      expect(result.output).toContain(`Unknown virtual module "#hamur/does-not-exist". Known:`)
    },
    TIMEOUT,
  )

  test(
    "an invalid HAMUR_TEST_TARGET fails the run with the exact message",
    async () => {
      const root = await initApp("react", { "any.test.ts": `import { test } from "bun:test";\ntest("x", () => {});\n` })
      const result = await bunTest(root, { HAMUR_TEST_TARGET: "browser" })
      expect(result.code).not.toBe(0)
      expect(result.output).toContain(`hamur/test: HAMUR_TEST_TARGET must be "server" or "client" (got "browser")`)
    },
    TIMEOUT,
  )

  test(
    "a layer the test file imports and passes in overrides.use is rooted at its hamur.config.ts",
    async () => {
      const root = await initApp("react", {
        "layers/base/hamur.config.ts": `import { defineConfig } from "hamur";\nexport default defineConfig(() => ({}));\n`,
        "layers/base/app/pages/from-layer.tsx": `export default function FromLayer() {\n  return <p>From the layer</p>;\n}\n`,
        "layer.test.ts": [
          `import { expect, test } from "bun:test";`,
          `import { fetch, setup } from "hamur/test";`,
          `import base from "./layers/base/hamur.config.ts";`,
          ``,
          `setup({ overrides: { use: [base()] } });`,
          ``,
          `test("the layer's page answers", async () => {`,
          `  expect(await (await fetch("/from-layer")).text()).toContain("From the layer");`,
          `});`,
          ``,
        ].join("\n"),
      })
      const result = await bunTest(root)
      expect({ code: result.code, output: result.output }).toMatchObject({ code: 0 })
    },
    TIMEOUT,
  )
})
