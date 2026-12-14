import { expect, test } from "bun:test"
import type { ImageModifiers } from "../types.ts"
import provider from "./awsAmplify.ts"

const url = (src: string, modifiers: ImageModifiers, options: Record<string, unknown> = {}, baseURL = "/") =>
  provider.getImage(src, { modifiers, options, baseURL })

// https://docs.aws.amazon.com/amplify/latest/userguide/integrate-image-optimization-framework.html (`/_amplify/image?url=&w=&q=`)
const rows: [src: string, modifiers: ImageModifiers, url: string][] = [
  ["/test.jpg", { width: 512 }, "/_amplify/image?url=%2Ftest.jpg&w=512&q=75"],
  [
    "/test.jpg",
    { width: 512, height: 512, fit: "cover", format: "webp", quality: 90 },
    "/_amplify/image?url=%2Ftest.jpg&w=512&q=90",
  ],
  ["https://example.com/a.jpg", { width: 300 }, "/_amplify/image?url=https%3A%2F%2Fexample.com%2Fa.jpg&w=300&q=75"],
  ["/test.jpg", {}, "/test.jpg"],
]

test.each(rows)("awsAmplify %s %j is %s", (src, modifiers, expected) => {
  expect(url(src, modifiers)).toBe(expected)
})

test("awsAmplify sends a local src below the app's base URL", () => {
  expect(url("/app/test.jpg", { width: 300 }, {}, "/app/")).toBe("/_amplify/image?url=%2Fapp%2Ftest.jpg&w=300&q=75")
})
