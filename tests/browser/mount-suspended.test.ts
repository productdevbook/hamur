import { afterAll, expect, test } from "bun:test"
import { realpathSync } from "node:fs"
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { hasBrowser } from "../../packages/hamur/src/test/index.ts"
import { linkPackages } from "../utils/app.ts"
import { track } from "../utils/processes.ts"
import { runnerEnabled } from "./runner.ts"

const FIXTURES = join(import.meta.dir, "../fixtures")
const TIMEOUT = 300_000

const COUNTERS: Record<string, { file: string; source: string; other: string }> = {
  react: {
    file: "app/components/Counter.tsx",
    other: "vue",
    source: `import { useEffect, useState } from "react";\n\nexport default function Counter(props: { start?: number }) {\n  const start = props.start ?? 0;\n  const [count, setCount] = useState(start);\n  useEffect(() => setCount(start), [start]);\n  return <button type="button" onClick={() => setCount((value) => value + 1)}>{count}</button>;\n}\n`,
  },
  preact: {
    file: "app/components/Counter.tsx",
    other: "react",
    source: `import { useEffect, useState } from "preact/hooks";\n\nexport default function Counter(props: { start?: number }) {\n  const start = props.start ?? 0;\n  const [count, setCount] = useState(start);\n  useEffect(() => setCount(start), [start]);\n  return <button type="button" onClick={() => setCount((value) => value + 1)}>{count}</button>;\n}\n`,
  },
  solid: {
    file: "app/components/Counter.tsx",
    other: "react",
    source: `import { createSignal } from "solid-js";\n\nexport default function Counter(props: { start?: number }) {\n  const [count, setCount] = createSignal(() => props.start ?? 0);\n  return <button type="button" onClick={() => setCount((value) => value + 1)}>{count()}</button>;\n}\n`,
  },
  vue: {
    file: "app/components/Counter.vue",
    other: "react",
    source: `<script setup lang="ts">\nimport { ref, watch } from "vue";\n\nconst props = defineProps<{ start?: number }>();\nconst count = ref(props.start ?? 0);\nwatch(\n  () => props.start,\n  (start) => {\n    count.value = start ?? 0;\n  },\n);\n</script>\n\n<template>\n  <button type="button" @click="count++">{{ count }}</button>\n</template>\n`,
  },
  svelte: {
    file: "app/components/Counter.svelte",
    other: "react",
    source: `<script lang="ts">\n  let { start = 0 }: { start?: number } = $props();\n  let count = $derived(start);\n</script>\n\n<button type="button" onclick={() => (count += 1)}>{count}</button>\n`,
  },
}

// One mount server and test preload per process, so each copy runs its own bun test.
const childTest = (library: string, file: string, other: string) => `import { expect, test } from "bun:test";
import { hasBrowser } from "hamur/test";
import { mountSuspended, renderSuspended } from "@hamur/test-utils/${library}";
import { mountSuspended as mountOther } from "@hamur/test-utils/${other}";

const COUNTER = ${JSON.stringify(file)};

test("an entry of another library than the app's throws", async () => {
  await expect(mountOther(COUNTER)).rejects.toThrow(${JSON.stringify(`@hamur/test-utils: the app's framework is "${library}"; import mountSuspended from "@hamur/test-utils/${library}"`)});
});

test.skipIf(!hasBrowser())("the counter mounted in a browser counts a click and takes new props", async () => {
  const counter = await mountSuspended(COUNTER, { props: { start: 0 } });
  try {
    expect(await counter.text()).toBe("0");
    await counter.click("button");
    expect(await counter.text()).toBe("1");
    await counter.setProps({ start: 5 });
    expect(await counter.text()).toBe("5");
  } finally {
    await counter.unmount();
  }
}, 120_000);

test("renderSuspended renders the counter on the server with its props", async () => {
  const { html } = await renderSuspended(COUNTER, { props: { start: 3 } });
  expect(html).toMatch(/<button[^>]*>(?:<!--[^>]*-->)*3(?:<!--[^>]*-->)*<\\/button>/);
});
`

const roots: string[] = []
afterAll(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))))

async function runIn(library: string): Promise<{ code: number; output: string }> {
  // A fixture has no node_modules of its own, and on macOS the temp dir is a symlink: the copy is named by its real path.
  const root = realpathSync(await mkdtemp(join(tmpdir(), `hamur-mount-${library}-`)))
  roots.push(root)
  await cp(join(FIXTURES, `conformance-${library}`), root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)
  const { file, source, other } = COUNTERS[library]!
  await writeFile(join(root, file), source)
  await writeFile(join(root, "mount.test.ts"), childTest(library, file, other))
  const env: Record<string, string | undefined> = { ...process.env, HAMUR_TEST_ROOT: root }
  delete env.HAMUR_TEST_TARGET
  delete env.VITEST
  const child = track(
    Bun.spawn([process.execPath, "test", "./mount.test.ts"], { cwd: root, env, stdout: "pipe", stderr: "pipe" }),
  )
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  return { code, output: `${stdout}\n${stderr}` }
}

const enabled = runnerEnabled() && hasBrowser()

for (const library of Object.keys(COUNTERS)) {
  test.skipIf(!enabled)(
    `mountSuspended of @hamur/test-utils/${library} mounts, clicks and re-props a counter of conformance-${library} in a browser`,
    async () => {
      expect(await runIn(library)).toMatchObject({ code: 0 })
    },
    TIMEOUT,
  )
}
