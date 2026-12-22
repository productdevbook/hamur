import { describe, expect, test } from "bun:test"
import { join } from "node:path"
import { createComponent } from "solid-js"
import { Dynamic } from "@solidjs/web"
import type { RenderContext } from "hamur/adapter"
import {
  COVERED,
  DECLARATIONS,
  LEVELS,
  NAVIGATED,
  italics,
  readsContext,
  readsPages,
  runClient,
  shown,
} from "../../../tests/utils/page-reads.ts"

const { Outlet, useData } = await import("./index.ts")
const { render } = await import("./runtime/server.ts")

function Case(props: { label?: string; side?: boolean; children?: unknown }) {
  const calls = DECLARATIONS.map((reads) => useData(reads))
  return [
    createComponent(Dynamic, {
      component: "i",
      get children() {
        return shown(props.label ?? "boundary", calls)
      },
    } as never),
    () => props.children,
    props.side ? createComponent(Outlet as () => null, { name: "side" } as never) : undefined,
  ]
}
const Broken = (): never => {
  throw new Error("broke")
}
const pages = readsPages(Case, Broken)
const texts = async (page: (typeof pages)[keyof typeof pages]) =>
  italics((await render(readsContext("blog", page) as unknown as RenderContext)).body as string)

describe("useData(reads)", () => {
  test("a layout, its page and a slot of the page each get their own data and that of the levels above", async () => {
    expect(await texts(pages.levels)).toEqual(LEVELS)
  })

  test("a boundary gets the data of the layout, and HAMUR_E3083 for its page's own", async () => {
    expect(await texts(pages.caughtByTheRender)).toEqual(COVERED)
    expect(await texts(pages.caughtByTheLoad)).toEqual(COVERED)
  })

  test("a client navigation throws for a page on screen without data, also in the instance two pages share, and never for one it leaves", async () => {
    expect(await runClient(join(import.meta.dir, "test/reads-client.ts"), "--conditions=browser")).toEqual(NAVIGATED)
  })
})
