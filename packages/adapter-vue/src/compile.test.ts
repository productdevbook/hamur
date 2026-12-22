import { afterAll, expect, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { compileComponent, type ComponentInput } from "./compile.ts"
import { createPool } from "./pool.ts"

const dir = await mkdtemp(join(tmpdir(), "hamur-vue-compile-"))
afterAll(() => rm(dir, { recursive: true, force: true }))
const worker = new URL("./compile-worker.ts", import.meta.url)
const pool = () => createPool<ComponentInput, ReturnType<typeof compileComponent>>(worker, 2)

function component(source: string, ssr: boolean): ComponentInput {
  return { path: join(dir, "Example.vue"), source, ssr, imports: !ssr, hot: false, dev: false }
}

test("worker and local compiles keep identical maps, style blocks and imported props dependencies", async () => {
  const props = join(dir, "props.ts")
  await writeFile(props, "export interface Imported { label: string }")
  const source = `<script setup lang="ts">
import type { Imported } from "./props"
defineProps<Imported>()
</script>
<template><p>😀 {{ label }}</p></template>`.replaceAll("\n", "\r\n")
  const workers = pool()
  try {
    for (const ssr of [false, true]) {
      const input = component(source, ssr)
      const result = await workers.run(input)
      expect(result).toEqual(compileComponent(input))
      expect(result.deps).toEqual([props.replaceAll("\\", "/")])
      expect(result.inline).toContain("sourceMappingURL")
      const styled = component(
        source + '\n<style scoped>p{color:red}</style><style module src="./more.css"></style>',
        ssr,
      )
      expect(await workers.run(styled)).toEqual(compileComponent(styled))
    }
  } finally {
    workers.dispose()
  }
})

test("worker preserves the message and location for parse, script and template errors", async () => {
  const workers = pool()
  try {
    for (const source of [
      "<template>\n<div></template>",
      '<script setup lang="ts">\nconst a: = 3\n</script><template/>',
      "<template>\n<div>{{ foo + }}</div>\n</template>",
    ]) {
      for (const ssr of [false, true]) {
        const input = component(source, ssr)
        const result = await workers.run(input).catch((error: Error & { loc: unknown }) => error)
        expect(result).toBeInstanceOf(Error)
        if (!(result instanceof Error)) continue
        expect(result.loc).toBeDefined()
        expect(() => compileComponent(input)).toThrow(result.message)
        try {
          compileComponent(input)
        } catch (error) {
          expect(result.loc).toEqual((error as { loc: unknown }).loc)
          expect(result.name).toBe((error as Error).name)
        }
      }
    }
  } finally {
    workers.dispose()
  }
})

test("disposing a pool rejects active and queued compiles, and a fresh pool can compile again", async () => {
  const input = component("<template>done</template>", true)
  const workers = pool()
  const pending = Promise.allSettled(Array.from({ length: 5 }, () => workers.run(input)))
  workers.dispose()
  expect((await pending).every((r) => r.status === "rejected")).toBe(true)
  const next = pool()
  try {
    expect(await next.run(input)).toEqual(compileComponent(input))
  } finally {
    next.dispose()
  }
})

test("an unexpected worker exit rejects active, queued and later loads", async () => {
  const file = join(dir, "exit.ts")
  await writeFile(file, "self.onmessage = () => process.exit(0)")
  const workers = createPool<string, string>(pathToFileURL(file), 1)
  try {
    const pending = await Promise.allSettled([workers.run("active"), workers.run("queued")])
    expect(pending.map((result) => result.status)).toEqual(["rejected", "rejected"])
    await expect(workers.run("later")).rejects.toThrow("Compiler worker exited")
  } finally {
    workers.dispose()
  }
})
