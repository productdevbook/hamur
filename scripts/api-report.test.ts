import { afterEach, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { apiReports, Reporter, reportPackages, staleReports } from "./api-report.ts"

const roots: string[] = []

function tree(files: Record<string, string>): string {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "hamur-api-report-")))
  roots.push(root)
  for (const [path, content] of Object.entries(files)) {
    const full = join(root, path)
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, content)
  }
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

const body = (report: string) => report.split("\n").slice(2).join("\n")

const FILES: Record<string, string> = {
  "packages/m/src/index": `/** Not part of the report. */
export { a, b as c } from "./values.ts";
export type { Options } from "./types.ts";
export { default as Page } from "./Page.svelte";
export * from "./more.ts";
export { definePlugin } from "hamur/kit";
import "./augment.ts";
export declare function defineM(options: Options): import("./types.ts").Result;
export declare function defineM(): void;
export default defineM;
export {};
`,
  "packages/m/src/values": `import type { Options } from "./types.ts";
export declare const a: Map<string, Set<number>>, b: (options: Options) => void;
declare const _default: {
    run(): void;
};
export default _default;
`,
  "packages/m/src/types": `export interface Options extends Base<{ x: 1 }> {
    name: string;
}
interface Base<T> {
    base: T;
}
export type Result = "ok" | "no";
`,
  "packages/m/src/more": `export * as types from "./types.ts";
export declare let counter: number;
`,
  "packages/m/src/augment": `import type { Options } from "./types.ts";
declare module "hamur" {
    interface HamurConfig {
        m?: Options;
        kit?: import("../../hamur/src/kit/index.ts").Kit;
    }
}
export {};
`,
}

const reporter = (files = FILES) => new Reporter(new Map(Object.entries(files)), "/repo")

test("each entry is a block under its specifier, in exports order; an internal entry is left out", () => {
  const report = reporter().report({
    name: "@hamur/m",
    dir: "packages/m",
    exports: {
      ".": "./src/index.ts",
      "./server/internal": "./src/internal.ts",
      "./values": "./src/values.ts",
      "./style.css": "./src/style.css",
      "./package.json": "./package.json",
    },
  })
  expect(report.split("\n").filter((line) => line.startsWith("// ") || line.startsWith("declare module "))).toEqual([
    "// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.",
    "// @hamur/m",
    'declare module "@hamur/m" {',
    'declare module "hamur" {',
    "// @hamur/m/values",
    'declare module "@hamur/m/values" {',
    "// @hamur/m/style.css",
    'declare module "@hamur/m/style.css" {}',
  ])
})

test("an entry holds every name it exports through re-exports and stars, sorted, with paths relative to the package", () => {
  const report = reporter().report({ name: "@hamur/m", dir: "packages/m", exports: { ".": "./src/index.ts" } })
  expect(body(report)).toBe(`// @hamur/m
declare module "@hamur/m" {
interface Base<T> {
    base: T;
}
export interface Options extends Base<{ x: 1 }> {
    name: string;
}
export { default as Page } from "./src/Page.svelte"
type Result = "ok" | "no";
export const a: Map<string, Set<number>>
export const c: (options: Options) => void;
export let counter: number;
export { defineM as default }
export function defineM(options: Options): import("./src/types.ts").Result;
export function defineM(): void;
export { definePlugin } from "hamur/kit"
export * as types from "./src/types.ts"
}
declare module "hamur" {
    interface HamurConfig {
        m?: Options;
        kit?: import("../hamur/src/kit/index.ts").Kit;
    }
}
`)
})

test("a default export of a value keeps its declaration beside the export", () => {
  const report = reporter().report({ name: "@hamur/m", dir: "packages/m", exports: { "./values": "./src/values.ts" } })
  expect(body(report)).toBe(`// @hamur/m/values
declare module "@hamur/m/values" {
interface Base<T> {
    base: T;
}
interface Options extends Base<{ x: 1 }> {
    name: string;
}
export const a: Map<string, Set<number>>
export const b: (options: Options) => void;
const _default: {
    run(): void;
};
export { _default as default }
}
`)
})

test("a changed parameter changes the report", () => {
  const changed = {
    ...FILES,
    "packages/m/src/index": FILES["packages/m/src/index"]!.replace("options: Options)", "options?: Options)"),
  }
  const pkg = { name: "@hamur/m", dir: "packages/m", exports: { ".": "./src/index.ts" } }
  const before = reporter().report(pkg)
  const after = reporter(changed).report(pkg)
  expect(after).not.toBe(before)
  expect(after).toContain('export function defineM(options?: Options): import("./src/types.ts").Result;')
})

test("a type no name of the entry exports is written without export, so a change to it shows", () => {
  const files = {
    "packages/m/src/index": `import type { Input } from "./input.ts";
import * as shapes from "./shapes.ts";
export declare function send(input: Input): shapes.Sent;
`,
    "packages/m/src/input": `export interface Input {
    retry?: Retry;
    unused: string;
}
type Retry = {
    times: number;
};
type unused = never;
`,
    "packages/m/src/shapes": `export interface Sent {
    id: string;
}
`,
  }
  const pkg = { name: "@hamur/m", dir: "packages/m", exports: { ".": "./src/index.ts" } }
  expect(body(reporter(files).report(pkg))).toBe(`// @hamur/m
declare module "@hamur/m" {
interface Input {
    retry?: Retry;
    unused: string;
}
type Retry = {
    times: number;
};
interface Sent {
    id: string;
}
export function send(input: Input): shapes.Sent;
}
`)
})

test("the @experimental tag of a declaration stays, and an entry the package lists as internal is left out", () => {
  const files = {
    "packages/m/src/index": `import type { Input } from "./input.ts";
/**
 * Sends it.
 * @experimental experimental.webmcp
 */
export declare function send(input: Input): void;
/** Not tagged. */
export declare const plain: 1;
`,
    "packages/m/src/input": `/** @experimental experimental.webmcp, experimental.mcp */
export interface Input {
    id: string;
}
`,
    "packages/m/src/cli": "export declare const run: 1;\n",
  }
  const report = reporter(files).report({
    name: "@hamur/m",
    dir: "packages/m",
    exports: { ".": "./src/index.ts", "./cli": "./src/cli.ts" },
    hamur: { stability: { "./cli": "internal" } },
  })
  expect(body(report)).toBe(`// @hamur/m
declare module "@hamur/m" {
/** @experimental experimental.webmcp, experimental.mcp */
interface Input {
    id: string;
}
export const plain: 1;
/** @experimental experimental.webmcp */
export function send(input: Input): void;
}
`)
})

test("an augmentation reached by two entries is written once", () => {
  const report = reporter().report({
    name: "@hamur/m",
    dir: "packages/m",
    exports: { ".": "./src/index.ts", "./again": "./src/index.ts" },
  })
  expect(report.split('declare module "hamur" {').length).toBe(2)
})

test("an absolute path under the repository becomes relative to the package", () => {
  const files = {
    "packages/m/src/index": `export declare const kit: import("/repo/packages/hamur/src/kit/index.ts").Kit;\n`,
  }
  const report = reporter(files).report({ name: "@hamur/m", dir: "packages/m", exports: { ".": "./src/index.ts" } })
  expect(report).toContain('export const kit: import("../hamur/src/kit/index.ts").Kit;')
})

test("an entry tsc wrote no declarations for fails", () => {
  expect(() => reporter().report({ name: "@hamur/m", dir: "packages/m", exports: { "./x": "./src/x.ts" } })).toThrow(
    "tsc emitted no declarations for packages/m/src/x.ts",
  )
})

test("only packages with an exports map get a report", () => {
  const root = tree({
    "packages/a/package.json": JSON.stringify({ name: "@hamur/a", exports: { ".": "./src/index.ts" } }),
    "packages/create-hamur/package.json": JSON.stringify({ name: "create-hamur", bin: { "create-hamur": "bin/x.ts" } }),
  })
  expect(reportPackages(root)).toEqual([{ name: "@hamur/a", dir: "packages/a", exports: { ".": "./src/index.ts" } }])
})

test("a missing or different report is out of date", () => {
  const root = tree({ "packages/a/api-report.d.ts": "old\n", "packages/b/api-report.d.ts": "same\n" })
  const reports = new Map([
    ["packages/a/api-report.d.ts", "new\n"],
    ["packages/b/api-report.d.ts", "same\n"],
    ["packages/c/api-report.d.ts", "new\n"],
  ])
  expect(staleReports(root, reports)).toEqual([
    "packages/a/api-report.d.ts is out of date: run bun run api-report and commit it",
    "packages/c/api-report.d.ts is out of date: run bun run api-report and commit it",
  ])
})
test("a report is written from what tsc emits, and a changed parameter makes it out of date", async () => {
  const root = tree({
    "tsconfig/core.json": JSON.stringify({
      compilerOptions: {
        target: "ESNext",
        module: "ESNext",
        moduleResolution: "bundler",
        allowImportingTsExtensions: true,
        noEmit: true,
        types: [],
      },
    }),
    "packages/m/package.json": JSON.stringify({ name: "@hamur/m", exports: { ".": "./src/index.ts" } }),
    "packages/m/src/index.ts": "export function greet(name: string) {\n  return name.length\n}\n",
  })
  symlinkSync(join(import.meta.dir, "../node_modules"), join(root, "node_modules"), "junction")
  const reports = await apiReports(root)
  const report = reports.get("packages/m/api-report.d.ts")!
  expect(report).toContain('declare module "@hamur/m" {')
  expect(report).toContain("export function greet(name: string): number")
  writeFileSync(join(root, "packages/m/api-report.d.ts"), report)
  expect(staleReports(root, await apiReports(root))).toEqual([])
  writeFileSync(join(root, "packages/m/src/index.ts"), "export function greet(name?: string) {\n  return 0\n}\n")
  expect(staleReports(root, await apiReports(root))).toEqual([
    "packages/m/api-report.d.ts is out of date: run bun run api-report and commit it",
  ])
}, 120_000)

test("two entries name one generated contract and keep the signatures and their own options", () => {
  const file =
    'import type { Contract } from "./contract.ts"; interface Options { limit: number }; export declare function read(opts: Options): Contract;'
  const render = (field: string) =>
    reporter({
      "packages/m/src/server": file,
      "packages/m/src/test": file,
      "packages/m/src/contract": `/** @generatedContract Example */\nexport interface Contract { ${field}: string }`,
    }).report({ name: "m", dir: "packages/m", exports: { "./server": "./src/server.ts", "./test": "./src/test.ts" } })
  const report = render("hiddenField")
  expect(report.split('type Contract = import("./src/contract.ts").Contract')).toHaveLength(2)
  expect(report).not.toContain("hiddenField")
  expect(report.match(/interface Options/g)).toHaveLength(2)
  expect(report.match(/function read/g)).toHaveLength(2)
  expect(render("anotherField")).not.toBe(report)
})
