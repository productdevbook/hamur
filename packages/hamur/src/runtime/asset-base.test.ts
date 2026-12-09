import { AsyncLocalStorage } from "node:async_hooks"
import { afterEach, expect, test } from "bun:test"
import { resolveSite, siteBase, bindSite } from "../shared/site.ts"
import { sharedRequestContext, type RequestStore } from "../server/context.ts"
import { setServerRuntimeConfig } from "../server/config.ts"
import { createEvent } from "../server/event.ts"
import { markPrerender } from "../shared/prerender.ts"
import { __hamurAssetBase, __hamurAssetPick } from "./asset-base.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const context = sharedRequestContext(() => new AsyncLocalStorage<RequestStore>())!

afterEach(() => setServerRuntimeConfig(undefined))

function configure(url?: string): void {
  const config = { public: {} }
  bindSite(config, resolveSite(siteBase(url === undefined ? undefined : { url }, "production"), {}, ""))
  setServerRuntimeConfig(config)
}

test("on the server the base is the request URL while a request runs", () => {
  const event = createEvent(new Request("http://shop.test:8080/a?x=1"))
  configure("https://site.test")
  expect(context.run({ event }, () => __hamurAssetBase())).toBe("http://shop.test:8080/a?x=1")
})

test("a prerender request's placeholder origin gives way to site.url", () => {
  const event = createEvent(markPrerender(new Request("http://localhost/a")))
  configure("https://site.test")
  expect(context.run({ event }, () => __hamurAssetBase())).toBe("https://site.test/")
  configure()
  expect(context.run({ event }, () => __hamurAssetBase())).toBe("http://localhost/")
})

test("outside a request the base is site.url, else http://localhost/", () => {
  configure("https://site.test")
  expect(new URL("/_hamur/a-1.svg", __hamurAssetBase()).href).toBe("https://site.test/_hamur/a-1.svg")
  configure()
  expect(__hamurAssetBase()).toBe("http://localhost/")
  setServerRuntimeConfig(undefined)
  expect(__hamurAssetBase()).toBe("http://localhost/")
})

test("__hamurAssetPick returns the URL of a known key and throws for an unknown one", () => {
  const files = { "./img/a.png": "/_hamur/a-1.png", "./img/b.png": "/_hamur/b-2.png" }
  expect(__hamurAssetPick(files, "./img/b.png")).toBe("/_hamur/b-2.png")
  expect(() => __hamurAssetPick(files, "./img/zz.png")).toThrow(
    diagnostic("HAMUR_E2115", "Unknown asset for new URL(): ./img/zz.png"),
  )
  expect(() => __hamurAssetPick(files, "toString")).toThrow(
    diagnostic("HAMUR_E2115", "Unknown asset for new URL(): toString"),
  )
})
