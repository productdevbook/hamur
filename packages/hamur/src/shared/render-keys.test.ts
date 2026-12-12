import { expect, test } from "bun:test"
import { layoutRenderKey, renderKeys, ROOT_RENDER_KEY } from "./render-keys.ts"

test("renderKeys lists each record of the chain, the app root, then the layout's key", () => {
  expect(renderKeys([{ name: "guides" }, { name: "guides-introduction" }], "default")).toEqual([
    "guides",
    "guides-introduction",
    ROOT_RENDER_KEY,
    layoutRenderKey("default"),
  ])
  expect(renderKeys([{ name: "index" }])).toEqual(["index", "app:root"])
  expect(layoutRenderKey("docs")).toBe("layout:docs")
})
