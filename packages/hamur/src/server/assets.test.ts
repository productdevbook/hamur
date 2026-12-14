import { diagnostic } from "../shared/diagnostic-link.ts"
import { AsyncLocalStorage } from "node:async_hooks"
import { expect, test } from "bun:test"
import { readAsset } from "./assets.ts"
import { sharedRequestContext, withEvent, type RequestStore } from "./context.ts"
import { createEvent } from "./event.ts"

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
    diagnostic("HAMUR_E2424", 'readAsset(url): "https://example.com/a.png" is not an asset URL'),
  )
  await expect(readAsset("/_hamur/a.png")).rejects.toThrow(
    diagnostic("HAMUR_E2427", "useEvent() was called outside a request"),
  )
})

test("readAsset on vercel and netlify needs the address of the deployment", async () => {
  sharedRequestContext(() => new AsyncLocalStorage<RequestStore>())
  const saved = { VERCEL_URL: process.env.VERCEL_URL, DEPLOY_URL: process.env.DEPLOY_URL }
  delete process.env.VERCEL_URL
  delete process.env.DEPLOY_URL
  try {
    const on = (name: string) =>
      withEvent(createEvent(new Request("http://localhost/x"), { runtime: { name } }), () => readAsset("/a.png"))
    await expect(on("vercel")).rejects.toThrow(
      diagnostic("HAMUR_E2425", "readAsset needs VERCEL_URL, which Vercel sets for every deployment"),
    )
    await expect(on("netlify")).rejects.toThrow(
      diagnostic("HAMUR_E2425", "readAsset needs DEPLOY_URL, which Netlify sets for every deployment"),
    )
  } finally {
    for (const [name, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  }
})
