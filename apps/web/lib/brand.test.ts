import { expect, test } from "bun:test"
import { join } from "node:path"
import { hamurMark } from "../../../packages/devtools/src/mark.ts"
import { KEYS, faviconSvg, markShapes } from "@hamur/ui-site/brand"
import { logo } from "./brand.ts"

const APPS = join(import.meta.dir, "../..")

test("the favicons and the devtools draw the mark of the brand page", async () => {
  for (const app of ["ui", "web"])
    expect(await Bun.file(join(APPS, app, "public/favicon.svg")).text()).toBe(faviconSvg())
  expect(hamurMark(20)).toContain(`>${markShapes()}<`)
})

test("the logo's key is white on a yellow ground and yellow elsewhere", () => {
  expect(logo(22, "yellow")).toContain(markShapes(KEYS.white))
  expect(logo(22)).toContain(markShapes(KEYS.yellow))
})
