// Run by reads.test.ts as `bun --conditions=browser`, so `solid-js` resolves to its client build: Solid renders into the fake DOM; prints JSON.
import { createFakeDom, installFakeDom } from "../../../../tests/utils/fake-dom.ts"
import { DECLARATIONS, navigations, shown } from "../../../../tests/utils/page-reads.ts"

installFakeDom()
const { createComponent, createEffect } = await import("solid-js")
const { mount, update } = await import("../runtime/client.ts")
const { Outlet, useData } = await import("../index.ts")
type Context = Parameters<typeof update>[0]

const dom = createFakeDom()
const page = () => (props: { label: string }) => {
  const calls = DECLARATIONS.map((reads) => useData(reads))
  createEffect(
    () => shown(props.label, calls),
    () => {},
  )
  return null
}
const Layout = () => createComponent(Outlet as () => null, {})

const result = await navigations({ Layout, Leaving: page(), Plain: () => null, Twin: page() }, (context, first) =>
  (first ? mount : update)({ ...context, root: dom.root } as unknown as Context),
)
console.log(JSON.stringify(result))
