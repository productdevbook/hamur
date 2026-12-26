import { describe, expect, test } from "bun:test"
import { basename, relative, resolve } from "node:path"
import {
  analyzeHandler,
  extractAsyncDataHandlers,
  maybeShadowed,
  type ExtractOptions,
  type HandlerScope,
} from "./async-data-handlers.ts"
import { mask } from "./source-scan.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { posix } from "../../../../tests/utils/paths.ts"

const read = (text: string, imports: string[] = [], scope: Partial<HandlerScope> = {}) =>
  analyzeHandler(text, { imports: new Set(imports), ts: true, jsx: false, ...scope })
const moves = (text: string, free: string[], imports: string[] = [], scope: Partial<HandlerScope> = {}) =>
  expect(read(text, imports, scope)).toEqual({ inline: true, moved: true, free })
const stays = (text: string, reason: string, imports: string[] = [], scope: Partial<HandlerScope> = {}) =>
  expect(read(text, imports, scope)).toEqual({ inline: true, moved: false, reason })

describe("analyzeHandler", () => {
  test("an argument that is not an inline function is not a handler to read", () => {
    for (const text of ["load", "handlers.todos", "(() => 1)", "cond ? a : b", "async(1)"])
      expect(read(text)).toEqual({ inline: false })
  })

  test("globals of the fixed list, imports and the handler's own bindings move; any other name stays", () => {
    moves('() => $fetch("/api/todos")', ["$fetch"])
    moves("() => api.list({ limit: 5 })", ["api"], ["api"])
    moves("(a, b) => Math.max(a, b)", ["Math"])
    stays('() => $fetch("/api/todos/" + id)', 'it uses "id"')
    stays("() => Promise.resolve(window.location)", 'it uses "window"')
    stays("() => Promise.resolve(undefined)", 'it uses "undefined"')
  })

  test("strings, template literals and comments hide names; a template's ${} does not", () => {
    moves('() => /* count */ $fetch("count") // count', ["$fetch"])
    moves("() => $fetch('it\\'s count')", ["$fetch"])
    moves('() => $fetch(`/api/${encodeURIComponent("a b")}/count`)', ["$fetch", "encodeURIComponent"])
    moves("() => $fetch(`/a/${`${String(1)}`}`)", ["$fetch", "String"])
    stays("() => $fetch(`/api/${id}`)", 'it uses "id"')
    stays("() => $fetch(`/api/${`${id}`}`)", 'it uses "id"')
  })

  test("a property name is no reference, the object it is read from is", () => {
    moves('() => Promise.resolve("a".toUpperCase().count)', ["Promise"])
    moves("() => Promise.resolve(Math?.count)", ["Promise", "Math"])
    stays("() => JSON.parse(data.count)", 'it uses "data"')
  })

  test("object keys are no references, shorthand properties and values are", () => {
    moves('() => $fetch("/x", { query: { count: 1, "page": 2, 3: 4 } })', ["$fetch"])
    stays('() => $fetch("/x", { query: { count } })', 'it uses "count"')
    stays('() => $fetch("/x", { query: { page: count } })', 'it uses "count"')
    stays("() => Promise.resolve({ a: Math.random() ? count : 1 })", 'it uses "count"')
    stays("() => Promise.resolve({ ...rest })", 'it uses "rest"')
    moves("() => Promise.resolve({ get value() { return 1; }, twice(n) { return n * 2; } })", ["Promise"])
  })

  test("arrow functions with or without parentheses or braces, async or not, and function expressions", () => {
    moves("x => JSON.stringify(x)", ["JSON"])
    moves("async x => JSON.stringify(x)", ["JSON"])
    moves('async (opts) => { const res = await fetch("/x", { signal: opts.signal }); return res.json(); }', ["fetch"])
    moves("() => { return Promise.resolve(1); }", ["Promise"])
    moves("async function load(opts) { return 1; }", [])
    moves("function () { return Promise.resolve(1); }", ["Promise"])
    moves("() => ({ count: 1 })", [])
  })

  test("nested functions bind their own parameters and declarations, and block scopes end with their block", () => {
    moves("() => Promise.all([1, 2].map(function double(n) { return n * 2; }))", ["Promise"])
    moves("() => Promise.all([1, 2].map((n) => n * 2))", ["Promise"])
    moves("() => { return twice(2); function twice(n) { return n * 2; } }", [])
    moves("async () => { const out = []; for (const id of [1, 2]) { out.push(id); } return out; }", [])
    moves('() => { try { return JSON.parse("1"); } catch (error) { return String(error); } }', ["JSON", "String"])
    stays("() => { { const count = 1; } return count; }", 'it uses "count"')
    stays("() => { [1].map((n) => n); return n; }", 'it uses "n"')
    stays("(a = count) => { const count = 1; return a; }", 'it uses "count"')
    stays("() => { function twice(n) { return n; } return n; }", 'it uses "n"')
  })

  test("this, arguments, super, import and class stay", () => {
    stays("function () { return this.x; }", 'it uses "this"')
    stays("function () { return arguments.length; }", 'it uses "arguments"')
    stays('() => import("./a.ts")', 'it uses "import"')
    stays("() => Promise.resolve(class {})", 'it uses "class"')
  })

  test("await is a keyword", () => {
    moves('async () => await $fetch("/a")', ["$fetch"])
    moves('async () => { const a = await $fetch("/a"); return await Promise.resolve(a); }', ["$fetch", "Promise"])
  })

  test("a destructuring pattern stays, wherever it is", () => {
    stays('async ({ signal }) => fetch("/x", { signal })', "it uses a destructuring pattern")
    stays("([first]) => Promise.resolve(first)", "it uses a destructuring pattern")
    stays('async () => { const { data } = await $fetch("/a"); return data; }', "it uses a destructuring pattern")
    stays('() => { let a, b; ({ a, b } = JSON.parse("{}")); return a; }', "it uses a destructuring pattern")
    stays("() => { for (const [k, v] of Object.entries({})) {} }", "it uses a destructuring pattern")
  })

  test("a regular expression literal stays; a division does not", () => {
    stays('() => Promise.resolve("a".replace(/a/g, "b"))', "it uses a regular expression literal")
    stays('() => { if (true) /x/.test("x"); }', "it uses a regular expression literal")
    moves("() => Promise.resolve(Math.round(10 / 3) / 2)", ["Promise", "Math"])
  })

  test("TypeScript type arguments are skipped; in JavaScript the same text is read as values", () => {
    moves('() => $fetch<{ count: number }>("/api")', ["$fetch"])
    moves('() => $fetch<Array<Map<string, number>>>("/api")', ["$fetch"])
    stays('() => $fetch<{ count: number }>("/api")', 'it uses "number"', [], { ts: false })
    stays("() => Promise.resolve(a < b > (c))", 'it uses "a"', [], { ts: false })
  })

  test("JSX in a .jsx or .tsx file stays; a comparison does not", () => {
    stays("() => Promise.resolve(<div>{count}</div>)", "it uses JSX", [], { jsx: true })
    stays("() => Promise.resolve(<p>'{count}'</p>)", "it uses JSX", [], { jsx: true })
    moves("() => Promise.resolve(Math.random() < 0.5)", ["Promise", "Math"], [], { jsx: true })
  })

  test("what the reading cannot place stays", () => {
    stays("() => { for (const id of [1]) Promise.resolve(id); }", "its text cannot be read without a parser")
    stays("() => Promise.resolve('unterminated)", "its text cannot be read without a parser")
    stays("() => { #x; }", "its text cannot be read without a parser")
    stays("(a): number => a", "its text cannot be read without a parser")
  })
})

describe("maybeShadowed", () => {
  const shadowed = (code: string, name: string) => maybeShadowed(mask(code, { jsx: false }), name, [])
  test("a declaration, a parameter or a bare mention may bind the name; a call, a member read and a property do not", () => {
    expect(shadowed("const URL = 1;", "URL")).toBe(true)
    expect(shadowed("function f(URL) {}", "URL")).toBe(true)
    expect(shadowed("function URL() {}", "URL")).toBe(true)
    expect(shadowed("const { URL } = x;", "URL")).toBe(true)
    expect(shadowed('new URL("/a"); JSON.stringify(1); a.URL; a?.JSON; $fetch<T>("/b");', "URL")).toBe(false)
    expect(shadowed('JSON.stringify(1); "JSON"; // JSON', "JSON")).toBe(false)
  })
})

const OPTIONS: ExtractOptions = {
  file: resolve("/app/app/pages/x.ts"),
  shown: "app/pages/x.ts",
  loader: "ts",
  adapter: "@hamur/adapter-html",
  chunkFile: (hash) => resolve(`/app/.hamur/async-data/${hash}.ts`),
}

describe("extractAsyncDataHandlers", () => {
  test("moves the handler into a module that imports what it uses by relative paths, and the call imports that module when it runs", () => {
    const code = [
      'import { useAsyncData } from "@hamur/adapter-html";',
      'import { $fetch } from "hamur/app";',
      'import { limit, unused } from "../api/limits.ts";',
      "export default function X(): string {",
      '  const todos = useAsyncData("todos", () => $fetch("/api/todos", { query: { limit } }), { lazy: true });',
      "  return String(todos.data);",
      "}",
    ].join("\n")
    const result = extractAsyncDataHandlers(code, OPTIONS)!
    expect(result.refused).toEqual([])
    expect(result.chunks).toHaveLength(1)
    const [chunk] = result.chunks
    expect(posix(relative(resolve("/app"), chunk!.file))).toMatch(/^\.hamur\/async-data\/[0-9a-f]{16}\.ts$/)
    expect(chunk!.source).toBe(
      'import { $fetch } from "hamur/app";\nimport { limit } from "../../app/api/limits.ts";\nexport default () => $fetch("/api/todos", { query: { limit } });\n',
    )
    expect(result.code).toContain(
      `useAsyncData("todos", (...args) => import(${JSON.stringify(`../../.hamur/async-data/${basename(chunk!.file)}`)}).then((m) => m.default(...args)), { lazy: true });`,
    )
    expect(result.code).not.toContain("/api/todos")
  })

  test("a handler is read past the commas between its type arguments", () => {
    const code = [
      'import { useAsyncData } from "@hamur/adapter-html";',
      'import { $fetch } from "hamur/app";',
      'useAsyncData("todos", () => $fetch<Todo, Problem>("/api/todos"), { lazy: true });',
    ].join("\n")
    const result = extractAsyncDataHandlers(code, OPTIONS)!
    expect(result.refused).toEqual([])
    expect(result.chunks.map((chunk) => chunk.source)).toEqual([
      'import { $fetch } from "hamur/app";\nexport default () => $fetch<Todo, Problem>("/api/todos");\n',
    ])
    expect(result.code).toEndWith("m.default(...args)), { lazy: true });")
  })

  test("a handler that closes over a component local stays and gives the log line", () => {
    const code = [
      'import { useAsyncData } from "@hamur/adapter-html";',
      "export default function X(): string {",
      "  const count = 2;",
      '  useAsyncData("k", () => Promise.resolve(count * 2));',
      '  return "";',
      "}",
    ].join("\n")
    const result = extractAsyncDataHandlers(code, OPTIONS)!
    expect(result).toEqual({
      code,
      chunks: [],
      refused: [
        "app/pages/x.ts: " + diagnostic("HAMUR_W1216", 'useAsyncData("k") handler is not extracted: it uses "count"'),
      ],
    })
  })

  test("a global or an import that a binding of the file may shadow stays", () => {
    const code = [
      'import { useAsyncData } from "@hamur/adapter-html";',
      "export default function X(): string {",
      '  const URL = "x";',
      '  useAsyncData("k", () => Promise.resolve(new URL("/a")));',
      '  return "";',
      "}",
    ].join("\n")
    expect(extractAsyncDataHandlers(code, OPTIONS)!.refused).toEqual([
      "app/pages/x.ts: " + diagnostic("HAMUR_W1216", 'useAsyncData("k") handler is not extracted: it uses "URL"'),
    ])
  })

  test("a call without a literal key or an inline handler, and a useAsyncData of another module, are left alone silently", () => {
    const code = [
      'import { useAsyncData } from "@hamur/adapter-html";',
      'useAsyncData(() => "k", () => $fetch("/a"));',
      'useAsyncData("k", load);',
      "useAsyncData(getPost, { id: 1 });",
    ].join("\n")
    expect(extractAsyncDataHandlers(code, OPTIONS)).toEqual({ code, chunks: [], refused: [] })
    expect(
      extractAsyncDataHandlers(
        'import { useAsyncData } from "./mine.ts";\nuseAsyncData("k", () => $fetch("/a"));',
        OPTIONS,
      ),
    ).toBeUndefined()
  })

  test("a namespace import of the adapter is read, and the handler keeps its import attributes and type imports", () => {
    const code = [
      'import * as H from "@hamur/adapter-html";',
      'import data from "./data.json" with { type: "json" };',
      'import type { Todo } from "./types.ts";',
      'H.useAsyncData("k", (input: Todo) => Promise.resolve(data));',
    ].join("\n")
    const result = extractAsyncDataHandlers(code, OPTIONS)!
    expect(result.chunks[0]!.source).toBe(
      'import data from "../../app/pages/data.json" with { type: "json" };\nimport type { Todo } from "../../app/pages/types.ts";\nexport default (input: Todo) => Promise.resolve(data);\n',
    )
  })
})
