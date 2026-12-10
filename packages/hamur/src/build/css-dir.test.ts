import { expect, test } from "bun:test"
import { protectCssDir, restoreCssDir } from "./css-dir.ts"

test("Bun still lowers :dir() to :lang(): when this fails, Bun is fixed and css-dir.ts can go", async () => {
  const result = await Bun.build({ entrypoints: ["/a/a.css"], files: { "/a/a.css": ".x:dir(rtl){top:0}" } })
  const text = await result.outputs[0]!.text()
  expect(
    text,
    "Bun keeps :dir() now (oven-sh/bun#40361): delete css-dir.ts, cssDirStep in transforms.ts and sub-build.ts, restoreCssDirFiles in client.ts, and this test",
  ).toContain(":lang(")
})

test("a protected :dir() comes back as written, in any case and spacing", () => {
  const css = ".a:dir(rtl),.b:is(:dir( LTR ),.c){top:0}.d{&:dir(ltr){top:1px}}.e:dirx{top:2px}"
  const held = protectCssDir(css)
  expect(held).not.toContain(":dir(")
  expect(restoreCssDir(held)).toBe(".a:dir(rtl),.b:is(:dir(ltr),.c){top:0}.d{&:dir(ltr){top:1px}}.e:dirx{top:2px}")
})

test("Bun leaves the protected form alone", async () => {
  const css = ".a:dir(rtl){top:0}.b:is(.c,.d):not(:dir(ltr)){top:1px}.e{&:dir(rtl){top:2px}}"
  const result = await Bun.build({ entrypoints: ["/a/a.css"], files: { "/a/a.css": protectCssDir(css) }, minify: true })
  const text = restoreCssDir(await result.outputs[0]!.text())
  expect(text).not.toContain(":lang(")
  expect(text).toContain(".a:dir(rtl){top:0}")
  expect(text).toContain(":not(:dir(ltr)){top:1px}")
  expect(text).toContain(".e:dir(rtl){top:2px}")
})
