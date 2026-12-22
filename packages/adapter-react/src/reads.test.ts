import { describe, expect, test } from "bun:test"
import { join } from "node:path"
import { Fragment, createElement, type ReactNode } from "react"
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
import { Outlet, useData } from "./index.ts"
import { render } from "./runtime/server.ts"

function Case({ label = "boundary", side, children }: { label?: string; side?: boolean; children?: ReactNode }) {
  const text = shown(
    label,
    DECLARATIONS.map((reads) => () => useData(reads)),
  )
  return createElement(
    Fragment,
    null,
    createElement("i", null, text),
    children,
    side ? createElement(Outlet, { name: "side" }) : null,
  )
}
const Broken = (): ReactNode => {
  throw new Error("broke")
}
const pages = readsPages(Case, Broken)
const texts = async (page: (typeof pages)[keyof typeof pages]) =>
  italics(String((await render(readsContext("blog", page) as unknown as RenderContext)).body))

describe("useData(reads)", () => {
  test("a layout, its page and a slot of the page each get their own data and that of the levels above", async () => {
    expect(await texts(pages.levels)).toEqual(LEVELS)
  })

  test("a boundary gets the data of the layout, and HAMUR_E3083 for its page's own", async () => {
    expect(await texts(pages.caughtByTheRender)).toEqual(COVERED)
    expect(await texts(pages.caughtByTheLoad)).toEqual(COVERED)
  })

  test("a client navigation throws for a page on screen without data and never for one it leaves", async () => {
    expect(await runClient(join(import.meta.dir, "test/reads-client.ts"))).toEqual(NAVIGATED)
  })
})
