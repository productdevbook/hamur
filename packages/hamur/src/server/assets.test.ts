import { expect, test } from "bun:test"
import { readAsset } from "./assets.ts"

test("readAsset decodes a data: URI, base64 or percent-encoded", async () => {
  const base64 = await readAsset("data:image/svg+xml;base64,PHN2Zy8+")
  expect(base64.headers.get("content-type")).toBe("image/svg+xml")
  expect(await base64.text()).toBe("<svg/>")
  const text = await readAsset("data:,a%20b")
  expect(text.headers.get("content-type")).toBe("text/plain;charset=US-ASCII")
  expect(await text.text()).toBe("a b")
})

test("readAsset takes a path or a data: URI, and a path outside a request needs the request's event", async () => {
  await expect(readAsset("https://example.com/a.png")).rejects.toThrow(
    'readAsset(url): "https://example.com/a.png" is not an asset URL',
  )
  await expect(readAsset("/_hamur/a.png")).rejects.toThrow("useEvent() was called outside a request")
})
