import { realpathSync } from "node:fs"
import { mkdir, mkdtemp, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { linkPackages } from "./app.ts"
import { track } from "./processes.ts"
import { trackDirectory } from "./processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../packages/hamur/src/config/use.ts"))

export interface MockLibrary {
  ext: string
  button: string
  page: string
  card: string
  mock: string
}

const jsx = (): Omit<MockLibrary, "ext"> => ({
  button: `export default function Button(props: { label: string }) {\n  return <button type="button">{props.label}</button>;\n}\n`,
  page: `import BaseButton from "../components/base/Button.tsx";\n\nexport default function Home() {\n  return (\n    <main>\n      <h1>Components</h1>\n      <BaseButton label="Press" />\n    </main>\n  );\n}\n`,
  card: `import BaseButton from "./base/Button.tsx";\n\nexport default function Card() {\n  return (\n    <section>\n      <BaseButton label="Press" />\n    </section>\n  );\n}\n`,
  mock: `export default function BaseButton(props: { label: string }) {\n  return <button type="button">mock:{props.label}</button>;\n}\n`,
})

/** `index` and `Card` import `app/components/base/Button`; `test/mocks/BaseButton` shows `mock:<label>`. */
export const MOCK_LIBRARIES: Record<string, MockLibrary> = {
  react: { ext: ".tsx", ...jsx() },
  preact: { ext: ".tsx", ...jsx() },
  solid: { ext: ".tsx", ...jsx() },
  vue: {
    ext: ".vue",
    button: `<script setup lang="ts">\ndefineProps<{ label: string }>();\n</script>\n\n<template>\n  <button type="button">{{ label }}</button>\n</template>\n`,
    page: `<script setup lang="ts">\nimport BaseButton from "../components/base/Button.vue";\n</script>\n\n<template>\n  <main>\n    <h1>Components</h1>\n    <BaseButton label="Press" />\n  </main>\n</template>\n`,
    card: `<script setup lang="ts">\nimport BaseButton from "./base/Button.vue";\n</script>\n\n<template>\n  <section>\n    <BaseButton label="Press" />\n  </section>\n</template>\n`,
    mock: `<script setup lang="ts">\ndefineProps<{ label: string }>();\n</script>\n\n<template>\n  <button type="button">mock:{{ label }}</button>\n</template>\n`,
  },
  svelte: {
    ext: ".svelte",
    button: `<script lang="ts">\n  let { label }: { label: string } = $props();\n</script>\n\n<button type="button">{label}</button>\n`,
    page: `<script lang="ts">\n  import BaseButton from "../components/base/Button.svelte";\n</script>\n\n<main>\n  <h1>Components</h1>\n  <BaseButton label="Press" />\n</main>\n`,
    card: `<script lang="ts">\n  import BaseButton from "./base/Button.svelte";\n</script>\n\n<section>\n  <BaseButton label="Press" />\n</section>\n`,
    mock: `<script lang="ts">\n  let { label }: { label: string } = $props();\n</script>\n\n<button type="button">mock:{label}</button>\n`,
  },
}

export const SHOWN = "mock:(?:<!--[^>]*-->)*Press"

/** An app of `library` in a temp dir (named by its real path: macOS's temp dir is a symlink) with a page and a `Card` that import `BaseButton`, `test/mocks/BaseButton` (`mock:`) and `test/mocks/FactoryButton` (`factory:`), and the given test files. */
export async function mockComponentApp(library: string, tests: Record<string, string>): Promise<string> {
  const root = realpathSync(trackDirectory(await mkdtemp(join(tmpdir(), `hamur-mock-component-${library}-`))))
  await linkPackages(root)
  const { ext, button, page, card, mock } = MOCK_LIBRARIES[library]!
  const files: Record<string, string> = {
    "hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: ${JSON.stringify(library)} }));\n`,
    [`app/pages/index${ext}`]: page,
    [`app/components/base/Button${ext}`]: button,
    [`app/components/Card${ext}`]: card,
    [`test/mocks/BaseButton${ext}`]: mock,
    [`test/mocks/FactoryButton${ext}`]: mock.replace("mock:", "factory:"),
    ...tests,
  }
  for (const [file, source] of Object.entries(files)) {
    await mkdir(dirname(join(root, file)), { recursive: true })
    await writeFile(join(root, file), source)
  }
  return root
}

export async function bunTest(
  root: string,
  files: string[],
  timeout = 150_000,
): Promise<{ code: number; output: string }> {
  const env: Record<string, string | undefined> = { ...process.env, HAMUR_TEST_ROOT: root }
  delete env.HAMUR_TEST_TARGET
  delete env.VITEST
  const child = track(
    Bun.spawn([process.execPath, "test", ...files], {
      cwd: root,
      env,
      stdout: "pipe",
      stderr: "pipe",
      timeout,
      killSignal: "SIGKILL",
    }),
  )
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  return { code, output: `${stdout}\n${stderr}` }
}
