import { describe, expect, test } from "bun:test"
import adapter from "./adapter.ts"
import { locateJsx } from "./jsx-locator.ts"
import { appModuleId } from "./plugin.ts"

const FILE = "app/pages/index.tsx"
const count = (source: string) => source.split("data-hamur-src").length - 1

describe("locateJsx (the source locator)", () => {
  test("a page's returned root gets its file, line and column, 1-based, and nothing else changes", () => {
    const source = `export default function Page() {\n  return (\n    <main>\n      <h1>Home</h1>\n    </main>\n  );\n}\n`
    expect(locateJsx(source, FILE)).toBe(source.replace("<main>", `<main data-hamur-src="${FILE}:3:5">`))
  })

  test("an arrow with an expression body is a component; the column is the element's `<`", () => {
    const source = `export const Card = ({ title }: { title: string }) => <section className="card">{title}</section>;\n`
    expect(locateJsx(source, FILE)).toContain(
      `<section data-hamur-src="${FILE}:1:${source.indexOf("<section") + 1}" className="card">`,
    )
  })

  test("memo and forwardRef around an arrow are components", () => {
    expect(locateJsx(`export const Fancy = memo(({ a }: { a: string }) => <i>{a}</i>);\n`, FILE)).toContain(
      `<i data-hamur-src="${FILE}:1:`,
    )
  })

  test("every own return of a component is a root; JSX inside a nested function is not", () => {
    const early = `function Maybe({ on }: { on: boolean }) {\n  if (!on) return <p>off</p>;\n  return <div>on</div>;\n}\n`
    const located = locateJsx(early, FILE)
    expect(located).toContain(`<p data-hamur-src="${FILE}:2:`)
    expect(located).toContain(`<div data-hamur-src="${FILE}:3:`)
    const list = `export function List({ items }: { items: string[] }) {\n  return (\n    <ul>\n      {items.map((item) => <li key={item}>{item}</li>)}\n    </ul>\n  );\n}\n`
    expect(count(locateJsx(list, FILE))).toBe(1)
    const nested = `export default function Page() {\n  const render = () => {\n    return <span>x</span>;\n  };\n  return <div>{render()}</div>;\n}\n`
    const out = locateJsx(nested, FILE)
    expect(out).toContain(`<div data-hamur-src="${FILE}:5:`)
    expect(out).not.toContain("<span data-hamur-src")
  })

  test("a root that is a component or a fragment, and a lowercase helper, are left alone", () => {
    const layout = `export default function Page() {\n  return <Layout><main /></Layout>;\n}\n`
    expect(locateJsx(layout, FILE)).toBe(layout)
    const fragment = `export default function Page() {\n  return <><main /></>;\n}\n`
    expect(locateJsx(fragment, FILE)).toBe(fragment)
    const helper = `function helper() {\n  return <b>x</b>;\n}\n`
    expect(locateJsx(helper, FILE)).toBe(helper)
  })

  test("an apostrophe in the text does not hide the component", () => {
    const source = `export default function Page() {\n  return (\n    <p>Don't {"worry"}</p>\n  );\n}\n`
    expect(locateJsx(source, FILE)).toContain(`<p data-hamur-src="${FILE}:3:5">`)
  })

  test("a second pass changes nothing", () => {
    const source = `export default function Page() {\n  return <main>x</main>;\n}\n`
    const once = locateJsx(source, FILE)
    expect(locateJsx(once, FILE)).toBe(once)
  })

  test("a component written inside a template literal is left as written", () => {
    const source = [
      "const sample = `",
      "export default function Card() {",
      '  return <div className="card">Hi</div>',
      "}",
      "const Small = () => <b>x</b>",
      "`",
      "",
      "export default function Home() {",
      '  return <pre id="sample">{sample}</pre>',
      "}",
      "",
    ].join("\n")
    expect(locateJsx(source, FILE)).toBe(source.replace("<pre", `<pre data-hamur-src="${FILE}:9:10"`))
  })

  test("a component written inside a comment or a string is left as written", () => {
    const source = [
      "/*",
      "function Old() {",
      "  return <i>x</i>",
      "}",
      "*/",
      "const text = 'a \\",
      "function Str() { return <u>x</u> }'",
      "export default function Page() {",
      "  return <main />",
      "}",
      "",
    ].join("\n")
    expect(count(locateJsx(source, FILE))).toBe(1)
    expect(locateJsx(source, FILE)).toContain(`<main data-hamur-src="${FILE}:9:10" />`)
  })

  test("code inside a `${}` of a template is still located, the template text around it is not", () => {
    const source = [
      "const sample = `a",
      "${",
      "function Inner() {",
      "  return <i>x</i>",
      "}",
      "}",
      "function Text() {",
      "  return <b>x</b>",
      "}`",
      "",
    ].join("\n")
    const located = locateJsx(source, FILE)
    expect(count(located)).toBe(1)
    expect(located).toContain(`<i data-hamur-src="${FILE}:4:10">`)
  })
})

describe("the adapter's transforms", () => {
  const ctx = { target: "server" as const, hmr: false, rootDir: "/app", buildDir: "/app/.hamur" }
  const names = (dev: boolean) => (adapter.transforms?.({ ...ctx, dev }) ?? []).map(({ name }) => name)

  test("dev adds the locator on the server and the client alike, a build never does", () => {
    expect(names(true)).toEqual(["hamur-react-locator-server"])
    expect(adapter.transforms?.({ ...ctx, dev: true, target: "client" }).map(({ name }) => name)).toEqual([
      "hamur-react-locator-client",
      "hamur-react-hydration",
    ])
    expect(names(false).some((name) => name.includes("locator"))).toBe(false)
  })

  test("only app modules are located, by their root-relative path", async () => {
    const [locator] = adapter.transforms!({ ...ctx, dev: true })
    const run = (id: string) =>
      locator!.transform(`export default function P() {\n  return <main />;\n}\n`, {
        id,
        loader: "tsx",
        target: "server",
        dev: true,
      })
    expect(await run("/app/app/pages/index.tsx")).toContain(`data-hamur-src="app/pages/index.tsx:2:10"`)
    expect(await run("/app/node_modules/x/index.tsx")).toBeUndefined()
    expect(await run("/other/index.tsx")).toBeUndefined()
    expect(await run("/app/.hamur/entry.tsx")).toBeUndefined()
  })
})

test("appModuleId writes a Windows app file with / and names no package, build file or file on another drive", () => {
  const root = "C:\\Temp\\hamur-app-x"
  const id = appModuleId(root, `${root}\\.hamur`)
  expect(id(`${root}\\app\\pages\\blog\\[slug].tsx`)).toBe("app/pages/blog/[slug].tsx")
  expect(id(`${root}\\node_modules\\react\\index.tsx`)).toBeUndefined()
  expect(id(`${root}\\.hamur\\dev\\virtual\\x.tsx`)).toBeUndefined()
  expect(id("D:\\a\\hamur\\packages\\adapter-react\\src\\index.ts")).toBeUndefined()
})
