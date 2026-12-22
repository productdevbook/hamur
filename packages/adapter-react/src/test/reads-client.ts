// Run by reads.test.ts in its own process: React renders into the fake DOM; prints JSON.
import type { ReactNode } from "react"
import { createFakeDom, installFakeDom } from "../../../../tests/utils/fake-dom.ts"
import { DECLARATIONS, navigations, shown } from "../../../../tests/utils/page-reads.ts"

process.env.NODE_ENV = "production"
installFakeDom()
const { createElement } = await import("react")
const { mount, update } = await import("../runtime/client.ts")
const { useData } = await import("../index.ts")
type Context = Parameters<typeof update>[0]

const dom = createFakeDom()
const page = () =>
  function Page({ label }: { label: string }) {
    const text = shown(
      label,
      DECLARATIONS.map((reads) => () => useData(reads)),
    )
    return createElement("p", null, text)
  }
const Layout = ({ children }: { children?: ReactNode }) => createElement("main", null, children)
const Plain = () => createElement("p", null, "plain")

const result = await navigations({ Layout, Leaving: page(), Plain, Twin: page() }, (context, first) =>
  (first ? mount : update)({ ...context, root: dom.root } as unknown as Context),
)
console.log(JSON.stringify(result))
