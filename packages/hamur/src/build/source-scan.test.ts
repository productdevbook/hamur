import { expect, test } from "bun:test"
import { findCalls, jsxOf, mask, scriptBlocks } from "./source-scan.ts"

test("a slash after a non-null assertion divides", () => {
  const source = "const s = `${maxResolveTime! / 1000}s`; const t = `x`; const u = list[0]! / 2; const v = f()! / 2"
  expect(mask(source, { jsx: false })).toBe(
    "const s = `${maxResolveTime! / 1000} `; const t = ` `; const u = list[0]! / 2; const v = f()! / 2",
  )
})

test("a slash after the head of if, while, for or with starts a regular expression", () => {
  expect(mask("if (ok) /useLocation/.test(path)", { jsx: false })).toBe("if (ok) /           /.test(path)")
  expect(mask("while (a(b)) /x'/.exec(c)", { jsx: false })).toBe("while (a(b)) /  /.exec(c)")
  expect(mask("for await (const x of y) /'/.test(x)", { jsx: false })).toBe("for await (const x of y) / /.test(x)")
  expect(mask("const half = f(a) / 2; const s = 'x'", { jsx: false })).toBe("const half = f(a) / 2; const s = ' '")
})

test("a slash after a block starts a regular expression, and after an object literal divides", () => {
  expect(mask('function f() {}\n/\'/.test(a); g("x")', { jsx: false })).toBe('function f() {}\n/ /.test(a); g(" ")')
  expect(mask("const o = {} / 2; const p = 'a'", { jsx: false })).toBe("const o = {} / 2; const p = ' '")
  expect(mask("const t = `${{ a: 1 }.a / 2}`; const u = 'b'", { jsx: false })).toBe(
    "const t = `${{ a: 1 }.a / 2}`; const u = ' '",
  )
})

test("a closing tag is code and its name stays", () => {
  expect(mask('const a = <Link href="/docs">Link</Link>; f(a)', { jsx: true })).toBe(
    'const a = <Link href="     ">    </Link>; f(a)',
  )
})

test("a quote in JSX text is text and the expression after it stays code", () => {
  expect(mask("return <p>'{data.value}' it's</p>", { jsx: true })).toBe("return <p> {data.value}      </p>")
})

test("a URL in JSX text hides nothing after it", () => {
  expect(mask("const a = <p>see https://valibot.dev</p>; next()", { jsx: true })).toBe(
    "const a = <p>                       </p>; next()",
  )
  expect(mask("const a = <p>a /* b</p>; next()", { jsx: true })).toBe("const a = <p>      </p>; next()")
})

test("the words of JSX text are not code, and its line breaks stay", () => {
  expect(mask("<ul>\n  <li>Link here</li>\n</ul>", { jsx: true })).toBe("<ul>\n  <li>         </li>\n</ul>")
})

test("an element's attributes, spreads, nested elements and fragments", () => {
  expect(mask("<div style={{ color: 'red' }} {...rest}>{/* c */}{ok && <b>x</b>}<>y</></div>; z", { jsx: true })).toBe(
    "<div style={{ color: '   ' }} {...rest}>{       }{ok && <b> </b>}<> </></div>; z",
  )
  expect(mask('<Input value={v} disabled onInput$={(e) => f("a")} />; g', { jsx: true })).toBe(
    '<Input value={v} disabled onInput$={(e) => f(" ")} />; g',
  )
})

test("type parameters are no element", () => {
  expect(mask("const f = <T,>(x: T) => x", { jsx: true })).toBe("const f = <T,>(x: T) => x")
  expect(mask("const f = <T extends object>(x: T) => x", { jsx: true })).toBe("const f = <T extends object>(x: T) => x")
  expect(mask("const g = <T>x", { jsx: false })).toBe("const g = <T>x")
  expect(mask("const b = a < c && c > d; const e = f<<g", { jsx: true })).toBe(
    "const b = a < c && c > d; const e = f<<g",
  )
})

test("a hashbang at the start is a comment", () => {
  expect(mask("#!/usr/bin/env bun\nconst a = 'b'", { jsx: false })).toBe("                  \nconst a = ' '")
})

test("keepStrings blanks the comments only", () => {
  const source = 'const a = "x" // c\n/* d */ const r = /e`/; const t = `f`; const j = <p>g</p>'
  expect(mask(source, { jsx: true, keepStrings: true })).toBe(
    'const a = "x"     \n        const r = /e`/; const t = `f`; const j = <p>g</p>',
  )
})

test("regular expressions: a backtick, a slash in a class, after return", () => {
  expect(mask('const FENCE = /^(`{3,})$/\nthrow new Error("after")\n', { jsx: false })).toBe(
    'const FENCE = /         /\nthrow new Error("     ")\n',
  )
  expect(mask('const r = /[/`]/g; const s = "x"\n', { jsx: false })).toBe('const r = /    /g; const s = " "\n')
  expect(mask("function f() { return /`/.test(x) }\n", { jsx: false })).toBe("function f() { return / /.test(x) }\n")
  expect(mask("const half = total / 2 + `${a / b}`\n", { jsx: false })).toBe("const half = total / 2 + `${a / b}`\n")
})

test("jsxOf is false for TypeScript's .ts, .mts and .cts only", () => {
  expect(["a.ts", "a.mts", "a.cts", "a.d.ts"].map(jsxOf)).toEqual([false, false, false, false])
  expect(["a.tsx", "a.js", "a.jsx", "a.mjs", "a.cjs"].map(jsxOf)).toEqual([true, true, true, true, true])
})

test("scriptBlocks gives each block's lang, js without one", () => {
  const source =
    '<script lang="ts">a</script>\n<script setup lang="tsx">b</script>\n<script lang=\'jsx\'>c</script>\n<script>d</script>'
  expect(scriptBlocks(source).map((block) => block.lang)).toEqual(["ts", "tsx", "jsx", "js"])
})

test("scriptBlocks ends a tag past its quoted values, and reads no block in a comment", () => {
  const codes = (source: string) => scriptBlocks(source).map(({ start, end }) => source.slice(start, end))
  const tag = '<script lang="ts" generics="T extends Record<string, X>">'
  const source = `${tag}a</script>\n<script setup generic='T extends A<B>'>b</script >`
  expect(codes(source)).toEqual(["a", "b"])
  expect(scriptBlocks(source).map((block) => [block.tag, block.lang, block.close])).toEqual([
    [tag, "ts", "</script>"],
    ["<script setup generic='T extends A<B>'>", "js", "</script >"],
  ])
  expect(codes("<!-- a <script> block -->\n<script>c</script>")).toEqual(["c"])
  expect(codes('<script src="./a.ts" />\n<script>d</script>')).toEqual(["", "d"])
  expect(codes("<script-tag>e</script-tag><Script>f</Script>")).toEqual([])
})

test("findCalls balances a type argument nested to any depth, with arrows and brackets inside", () => {
  const callee = ["import\\.meta\\.glob"]
  const named = (source: string) =>
    findCalls(mask(source, { jsx: false }), callee).map((call) => source.slice(call.start, call.open))
  expect(named("import.meta.glob<{ default: Array<Set<string>> }>('./x/*.ts')")).toEqual([
    "import.meta.glob<{ default: Array<Set<string>> }>",
  ])
  expect(named("import.meta.glob<Map<string, Array<Set<Record<string, number>>>>>('./x')")).toHaveLength(1)
  expect(named("import.meta.glob<{ run: (a: Array<string>) => void; n: 'a>b' }>('./x')")).toHaveLength(1)
  expect(named("import.meta.glob < Array<string> > ('./x')")).toHaveLength(1)
  expect(named("import.meta.glob<() => Promise<void>>('./x')")).toHaveLength(1)
})

test("findCalls skips what is no call", () => {
  const callee = ["import\\.meta\\.glob"]
  const found = (source: string) => findCalls(mask(source, { jsx: false }), callee)
  expect(found("const a = import.meta.glob")).toEqual([])
  expect(found("if (import.meta.glob < 3) f(1)")).toEqual([])
  expect(found("import.meta.glob<Array<string>")).toEqual([])
  const named = (source: string) => findCalls(mask(source, { jsx: false }), ["only"]).map((call) => call.start)
  expect(named("({ get only() { return only }, set only(v) {} })")).toEqual([])
  expect(named("class A { get\nonly(): number { return 1 } static set only(v) {} }")).toEqual([])
  expect(named("target(only(1)); budget, only(2)")).toEqual([7, 25])
  expect(named("let get\nonly(() => 1)\nlet set\nonly(2)")).toEqual([8, 30])
})

test("the same source masked again, with JSX, without, or keeping strings, gets the mask of those options", () => {
  const source = `const a = <p>"x"</p>; const b = "y"; // c\n`
  const masks = () => [
    mask(source, { jsx: true }),
    mask(source, { jsx: false }),
    mask(source, { jsx: false, keepStrings: true }),
  ]
  const expected = [
    `const a = <p>   </p>; const b = " ";     \n`,
    `const a = <p>" "</                   // c\n`,
    `const a = <p>"x"</p>; const b = "y"; // c\n`,
  ]
  expect(masks()).toEqual(expected)
  expect(masks()).toEqual(expected)
})
