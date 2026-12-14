import { describe, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { appModuleId, preactDebugPlugin, preactPlugin, refreshTransform } from "./plugin.ts"

const PAGE = `import { useState } from "preact/hooks";
import { useRoute } from "@hamur/adapter-preact";

export const meta = { title: "Home" };

export default function Home() {
  const [count, setCount] = useState<number>(0);
  const route = useRoute();
  return <button onClick={() => setCount(count + 1)}>{route.path} {count}</button>;
}
`

const transform = (source: string, route = false) =>
  refreshTransform(source, { id: "app/components/x.tsx", route, runtime: "/hmr.ts" })

describe("refreshTransform", () => {
  test("a page with meta wraps its default export and accepts", () => {
    const result = refreshTransform(PAGE, { id: "app/pages/index.tsx", route: true, runtime: "/hmr.ts" })
    expect(result.accepted).toBe(true)
    expect(result.code).toContain(`import { hotModule as __hamurHot } from "/hmr.ts";`)
    expect(result.code).toContain(
      `__hamurHot(import.meta.hot ? import.meta.hot.data.hamur : undefined, "app/pages/index.tsx", ${JSON.stringify(result.signature)}, `,
    )
    expect(result.code).toContain(`Home = __hamurMod.component("default", Home);`)
    expect(result.code).toContain("export { Home as default };")
    expect(result.code).toContain('export const meta = { title: "Home" };')
    expect(result.code).toMatch(/__hamurMod\.commit\(\);\nif \(import\.meta\.hot\) import\.meta\.hot\.accept\(\);$/)
    expect(result.code).not.toContain("export default")
  })

  test("the signature lists the hook calls in source order with their bindings, and useState/useReducer arguments", () => {
    const source = `export function Counter() {\n  const ref = useRef<HTMLElement>(null);\n  const [a] = useState(0);\n  useEffect(() => {}, []);\n  return useMemo(() => <p ref={ref}>{a}</p>, [a]);\n}\n`
    expect(transform(source).signature).toBe("ref=useRef;[a]=useState(0);=useEffect;=useMemo")
    expect(refreshTransform(PAGE, { id: "p", route: true }).signature).toBe(
      "[count, setCount]=useState(0);route=useRoute",
    )
  })

  test("swapping two state hooks changes the signature, so the module remounts", () => {
    const a = `export function P() { const [name] = useState(""); const [count] = useState(0); return <p />; }`
    const b = `export function P() { const [count] = useState(0); const [name] = useState(""); return <p />; }`
    const c = `export function P() { const [count] = useState(0); const [total] = useState(0); return <p />; }`
    const d = `export function P() { const [total] = useState(0); const [count] = useState(0); return <p />; }`
    expect(transform(a).signature).not.toBe(transform(b).signature)
    expect(transform(c).signature).not.toBe(transform(d).signature)
    expect(transform(`export function P() { useHead({ title: "One" }); return <p />; }`).signature).toBe(
      transform(`export function P() { useHead({ title: "Two" }); return <p />; }`).signature,
    )
  })

  test("named component exports are wrapped and a module of only components accepts", () => {
    const source = `export function Card() { return <p />; }\nexport const Badge = (props: { n: number }) => <b>{props.n}</b>;\nexport type Props = { n: number };\n`
    const result = transform(source)
    expect(result.accepted).toBe(true)
    expect(result.code).toContain("export { Card, Badge };")
  })

  test("a component used by another component of the same module renders through its wrapper", () => {
    const source = `export function Card() { return <p />; }\nexport default function Home() { return <main><Card /></main>; }\n`
    const result = transform(source)
    expect(result.code).toContain(`Card = __hamurMod.component("Card", Card);`)
    expect(result.code).toContain(`Home = __hamurMod.component("default", Home);`)
    expect(result.code).toContain("function Card() { return <p />; }")
  })

  test("a component export stays a hoisted function binding, so a circular import can read it before the tail runs", () => {
    const result = transform(`export function Card() { return <p />; }\n`)
    expect(result.code).toMatch(/(^|[; ])function Card\(\)/m)
    expect(result.code).toContain("export { Card };")
    expect(result.code).not.toMatch(/\bconst __hamur_\d/)
  })

  test("a module that also exports a helper function is wrapped but does not accept", () => {
    const source = `export function Card() { return <p />; }\nexport function format(n: number) { return String(n); }\n`
    const result = transform(source)
    expect(result.accepted).toBe(false)
    expect(result.code).toContain(`__hamurMod.component("Card", Card)`)
    expect(result.code).toContain("export function format(")
    expect(result.code).not.toContain("import.meta.hot.accept()")
  })

  test("capitalised exports that render no JSX are not components and are left alone", () => {
    for (const source of [
      `const Theme = { color: "red" };\nexport default Theme;\n`,
      `export const Format = (n: number) => String(n);\n`,
      `export function Total(items: number[]) { return items.reduce((a, b) => a + b, 0); }\n`,
      `export const Config: Array<string> = ["a"];\n`,
    ]) {
      expect(transform(source)).toEqual({ code: source, signature: "", accepted: false })
    }
    const page = `const Theme = { color: "red" };\nexport default function Home() { return <p>{Theme.color}</p>; }\n`
    expect(transform(page).code).not.toContain(`component("Theme"`)
  })

  test("memo(...) outside a route module is left to its importer", () => {
    const source = `import { memo } from "preact/compat";\nconst Row = () => <li />;\nexport default memo(Row);\n`
    expect(transform(source)).toEqual({ code: source, signature: "", accepted: false })
  })
})

describe("line numbers", () => {
  const THROWING = `import { useEffect } from "preact/hooks";\nimport { label } from "./label";\n\nexport default function Home() {\n  useEffect(() => {\n    throw new Error("client boom");\n  }, []);\n  return <p>{label}</p>;\n}\n`
  const lineOf = (code: string, needle: string) => code.split("\n").findIndex((text) => text.includes(needle)) + 1

  test("every source line keeps its number in the output, for a page and for a component", () => {
    for (const route of [true, false]) {
      const { code } = refreshTransform(THROWING, { id: "app/pages/index.tsx", route, runtime: "/hmr.ts" })
      expect(lineOf(code, 'throw new Error("client boom")')).toBe(lineOf(THROWING, 'throw new Error("client boom")'))
      expect(lineOf(code, "return <p>{label}</p>;")).toBe(lineOf(THROWING, "return <p>{label}</p>;"))
    }
  })
})

describe("appModuleId", () => {
  test("app sources are keyed by their path under rootDir; node_modules and the build dir are not", () => {
    const id = appModuleId("/app", "/app/.hamur")
    expect(id("/app/app/pages/index.tsx")).toBe("app/pages/index.tsx")
    expect(id("/app/node_modules/x/index.tsx")).toBeUndefined()
    expect(id("/app/.hamur/dev/virtual/x.tsx")).toBeUndefined()
    expect(id("/elsewhere/a.tsx")).toBeUndefined()
  })
})

test("appModuleId writes a Windows app file with / and names no package, build file or file on another drive", () => {
  const root = "C:\\Temp\\hamur-app-x"
  const id = appModuleId(root, `${root}\\.hamur`)
  expect(id(`${root}\\app\\pages\\blog\\[slug].tsx`)).toBe("app/pages/blog/[slug].tsx")
  expect(id(`${root}\\node_modules\\preact\\index.tsx`)).toBeUndefined()
  expect(id(`${root}\\.hamur\\dev\\virtual\\x.tsx`)).toBeUndefined()
  expect(id("D:\\a\\hamur\\packages\\adapter-preact\\src\\index.ts")).toBeUndefined()
})

/** Runs the entry's `transform` on the file the way the transform chain would. */
async function load(rootDir: string, path: string, hmr = true): Promise<string> {
  const entry = preactPlugin({ target: "client", dev: true, hmr, rootDir, buildDir: join(rootDir, ".hamur") })
  expect(entry.filter.id.test(path)).toBe(true)
  const result = await entry.transform(await Bun.file(path).text(), {
    id: path,
    loader: "tsx",
    target: "client",
    dev: true,
  })
  return result as string
}

describe("preactPlugin", () => {
  test("the dev output keeps the lines of the source, jsxImportSource pragma included", async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-preact-lines-"))
    try {
      await mkdir(join(dir, "app/pages"), { recursive: true })
      const page = join(dir, "app/pages/index.tsx")
      const source = `import { useEffect } from "preact/hooks";\n\nexport default function Home() {\n  useEffect(() => {\n    throw new Error("client boom");\n  }, []);\n  return <p />;\n}\n`
      await writeFile(page, source)
      const code = await load(dir, page)
      expect(code.startsWith("/** @jsxImportSource preact */ ")).toBe(true)
      expect(code.split("\n").findIndex((text) => text.includes("client boom"))).toBe(
        source.split("\n").findIndex((text) => text.includes("client boom")),
      )
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  test("hmr false keeps the jsxImportSource pragma and emits no hot runtime", async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-preact-nohmr-"))
    try {
      await mkdir(join(dir, "app/pages"), { recursive: true })
      const page = join(dir, "app/pages/index.tsx")
      await writeFile(page, `export default function Home() { return <p />; }\n`)
      const on = await load(dir, page, true)
      expect(on).toContain("__hamurMod")
      const off = await load(dir, page, false)
      expect(off.startsWith("/** @jsxImportSource preact */ ")).toBe(true)
      for (const marker of ["__hamurMod", "__hamurHot", "import.meta.hot", "hmr.ts"]) expect(off).not.toContain(marker)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  test("a layer's page outside rootDir is still wrapped and accepts itself", async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-preact-layer-"))
    try {
      await mkdir(join(dir, "layer/app/pages"), { recursive: true })
      await mkdir(join(dir, "app"), { recursive: true })
      const page = join(dir, "layer/app/pages/docs.tsx")
      await writeFile(page, `export default function Docs() { return <h1>Docs</h1>; }\n`)
      const code = await load(join(dir, "app"), page)
      expect(code).toContain(`Docs = __hamurMod.component("default", Docs);`)
      expect(code).toContain("import.meta.hot.accept()")
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})

describe("preactDebugPlugin", () => {
  const client = join(import.meta.dir, "runtime/client.ts")
  const context = { id: client, loader: "ts", target: "client", dev: true } as const

  test("the client runtime gets preact/debug as its first import, on its first line", async () => {
    const step = preactDebugPlugin()
    expect(step.filter.id.test(client)).toBe(true)
    const code = (await step.transform('import { h } from "preact";\nexport {};', context)) as string
    expect(code.startsWith('import "preact/debug"; import { h }')).toBe(true)
    expect(code.split("\n")).toHaveLength(2)
  })

  test("no other module is touched", () => {
    const step = preactDebugPlugin()
    for (const file of ["runtime/server.ts", "runtime/hmr.ts", "context.ts"])
      expect(step.filter.id.test(join(import.meta.dir, file))).toBe(false)
  })
})
