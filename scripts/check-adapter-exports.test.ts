import { afterEach, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { checkAdapterExports } from "./check-adapter-exports.ts"

const roots: string[] = []

function project(manifest: unknown, indexes: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "hamur-adapter-exports-"))
  roots.push(root)
  mkdirSync(join(root, "scripts"), { recursive: true })
  writeFileSync(join(root, "scripts/adapter-exports.json"), JSON.stringify(manifest, null, 2))
  for (const [adapter, source] of Object.entries(indexes)) {
    mkdirSync(join(root, "packages", `adapter-${adapter}`, "src"), { recursive: true })
    writeFileSync(join(root, "packages", `adapter-${adapter}`, "src/index.ts"), source)
  }
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

const report = (manifest: unknown, indexes: Record<string, string>) =>
  checkAdapterExports(project(manifest, indexes), Object.keys(indexes)).map((v) => v.detail)

const BOTH = {
  react: "export function useRoute() {}\nexport type RouteView = {}",
  vue: "export { useRoute } from './a.ts'",
}

test("adapters that export every name pass", () => {
  expect(report({ names: ["useRoute"] }, BOTH)).toEqual([])
})

test("a missing name names the adapter and the manifest", () => {
  expect(report({ names: ["useRoute", "useAsyncData"] }, BOTH)).toEqual([
    "adapter-react: useAsyncData is missing; add it or list the exception in scripts/adapter-exports.json",
    "adapter-vue: useAsyncData is missing; add it or list the exception in scripts/adapter-exports.json",
  ])
})

test("a listed exception with a reason passes", () => {
  const manifest = {
    names: ["useRoute", "RouteView"],
    adapters: { vue: { exceptions: [{ names: ["RouteView"], reason: "not exported yet" }] } },
  }
  expect(report(manifest, BOTH)).toEqual([])
})

test("an exception for a name the adapter exports, or one the manifest lacks, fails", () => {
  const manifest = {
    names: ["useRoute"],
    adapters: { react: { exceptions: [{ names: ["useRoute", "other"], reason: "r" }] } },
  }
  expect(report(manifest, BOTH)).toEqual([
    "adapter-react: useRoute is exported; remove its exception from scripts/adapter-exports.json",
    "adapter-react: the exception other is not in the names of scripts/adapter-exports.json",
  ])
})

test("an exception without a reason fails", () => {
  const manifest = { names: ["RouteView"], adapters: { vue: { exceptions: [{ names: ["RouteView"], reason: " " }] } } }
  expect(report(manifest, BOTH)).toEqual(["adapter-vue: an exception in scripts/adapter-exports.json has no reason"])
})

test("a renamed prefix is read back to the manifest's name", () => {
  const manifest = { names: ["useRoute"], adapters: { angular: { rename: { use: "inject" } } } }
  expect(report(manifest, { angular: "export function injectRoute() {}" })).toEqual([])
  expect(report(manifest, { angular: "export function useRoute() {}" })).toEqual([
    "adapter-angular: injectRoute is missing; add it or list the exception in scripts/adapter-exports.json",
  ])
})

test("an adapter that is not published cannot have an entry", () => {
  const manifest = { names: [], adapters: { ghost: {} } }
  expect(report(manifest, BOTH)).toEqual([
    'scripts/adapter-exports.json lists adapter "ghost", which is not a published adapter',
  ])
})
