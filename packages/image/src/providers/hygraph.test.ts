import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./hygraph.ts"

const url = (
  src: string,
  modifiers: ImageModifiers,
  options: Record<string, unknown> = { origin: "https://eu-central-1-shared-euc1-02.graphassets.com/env1" },
) => provider.getImage(src, { modifiers, options, baseURL: "/" })

// https://hygraph.com/docs/api-reference/assets/transformations (`resize=width:,height:,fit:clip|crop|scale|max`, `output=format:`, `quality=value:`, `auto_image`)
const base = "https://eu-central-1-shared-euc1-02.graphassets.com/env1"
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  ["/handle1", {}, `${base}/auto_image/handle1`],
  ["/handle1", { width: 300 }, `${base}/resize=width:300/auto_image/handle1`],
  [
    "/handle1",
    { width: 300, height: 200, fit: "cover", format: "webp", quality: 80 },
    `${base}/resize=fit:crop,width:300,height:200/quality=value:80/output=format:webp/handle1`,
  ],
  [
    "/handle1",
    { width: 300, height: 200, fit: "inside", format: "jpeg" },
    `${base}/resize=fit:clip,width:300,height:200/output=format:jpg/handle1`,
  ],
  [
    "/handle1",
    { width: 300, height: 200, fit: "fill", quality: 80 },
    `${base}/resize=fit:scale,width:300,height:200/auto_image/handle1`,
  ],
  [
    "https://us-west-2.graphassets.com/env2/handle2",
    { width: 300, format: "png" },
    "https://us-west-2.graphassets.com/env2/resize=width:300/output=format:png/handle2",
  ],
]

test.each(rows)("hygraph %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("hygraph needs options.origin for a local src", () => {
  expect(() => url("/a", {}, {})).toThrow("image.providers.hygraph.options.origin is required")
})
