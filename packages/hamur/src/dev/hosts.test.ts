import { expect, test } from "bun:test"
import { throughPlatform } from "../runtime/handler/platform-steps.ts"
import {
  blockedHostHeader,
  blockedHostMessage,
  crossSiteResponse,
  isAllowedHost,
  isCrossSite,
  previewHostSteps,
  refuseHost,
} from "./hosts.ts"

const none = { allowedHosts: [] as string[] }

test("localhost, *.localhost and IP literals are always allowed", () => {
  for (const hostname of [
    "localhost",
    "LOCALHOST",
    "app.localhost",
    "127.0.0.1",
    "192.168.1.20",
    "[::1]",
    "::1",
    "[fe80::1]",
  ])
    expect(isAllowedHost(hostname, none)).toBe(true)
  for (const hostname of ["evil.example", "localhost.evil.example", "notlocalhost", "127.0.0.1.evil.example"])
    expect(isAllowedHost(hostname, none)).toBe(false)
})

test("the --host value is allowed unless it is a wildcard", () => {
  expect(isAllowedHost("my-box.lan", { ...none, host: "my-box.lan" })).toBe(true)
  expect(isAllowedHost("evil.example", { ...none, host: "0.0.0.0" })).toBe(false)
  expect(isAllowedHost("evil.example", { ...none, host: "::" })).toBe(false)
})

test("an entry matches its exact name; a leading dot matches the name and every subdomain", () => {
  const options = { allowedHosts: ["a.example.com", ".ngrok.app"] }
  for (const hostname of ["a.example.com", "A.Example.com", "ngrok.app", "a.ngrok.app", "b.a.ngrok.app"])
    expect(isAllowedHost(hostname, options)).toBe(true)
  for (const hostname of ["b.example.com", "example.com", "evilngrok.app", "ngrok.app.evil.example"])
    expect(isAllowedHost(hostname, options)).toBe(false)
  expect(isAllowedHost("evil.example", { allowedHosts: true })).toBe(true)
})

test("a refused request gets 403 with the message and no-store", async () => {
  const response = refuseHost(new Request("http://evil.example:3000/"), none)!
  expect(response.status).toBe(403)
  expect(response.headers.get("content-type")).toBe("text/plain; charset=utf-8")
  expect(response.headers.get("cache-control")).toBe("no-store")
  expect(await response.text()).toBe(blockedHostMessage("evil.example"))
  expect(blockedHostMessage("evil.example")).toBe(
    'Blocked request. This host ("evil.example") is not allowed. Add it to devServer.allowedHosts in hamur.config.ts',
  )
  expect(refuseHost(new Request("http://localhost:3000/"), none)).toBeUndefined()
})

test("previewHostSteps has a step only when HAMUR_PREVIEW_HOSTS is set, which checks the URL and the raw Host", async () => {
  expect(previewHostSteps({})).toEqual([])
  const steps = previewHostSteps({
    HAMUR_PREVIEW_HOSTS: JSON.stringify({ allowedHosts: [".ngrok.app"], host: "localhost" }),
  })
  const answer = throughPlatform({ open: steps }, () => new Response("app"))
  const status = async (url: string, host?: string) =>
    (await answer(new Request(url, host === undefined ? {} : { headers: { host } }))).status
  expect(await status("http://evil.example/")).toBe(403)
  expect(await status("http://localhost/", "a!b.evil.example")).toBe(403)
  expect(await status("http://localhost/", "localhost:3000")).toBe(200)
  expect(await status("http://a.ngrok.app/")).toBe(200)
})

test("a request is cross-site by Sec-Fetch-Site or by an Origin that is neither the server's nor an allowed host", async () => {
  const own = "http://localhost:3000"
  const options = { allowedHosts: [".ngrok.app"], host: "localhost" }
  const request = (headers: Record<string, string>) => new Request("http://localhost:3000/_hamur/logs", { headers })
  for (const headers of <Record<string, string>[]>[
    {},
    { origin: own },
    { origin: "http://127.0.0.1:3000" },
    { origin: "http://127.8.0.1" },
    { origin: "https://a.ngrok.app" },
    { origin: "http://app.localhost:5000" },
    { origin: "http://[::1]:4000" },
    { "sec-fetch-site": "same-origin" },
    { "sec-fetch-site": "none" },
  ]) {
    expect(isCrossSite(request(headers), own, options)).toBe(false)
  }
  for (const headers of <Record<string, string>[]>[
    { origin: "https://evil.example" },
    { origin: "http://203.0.113.5" },
    { origin: "https://[2001:db8::1]" },
    { origin: "http://192.168.1.20:3000" },
    { origin: "null" },
    { origin: "file://" },
    { origin: "chrome-extension://abc" },
    { "sec-fetch-site": "cross-site" },
    { origin: own, "sec-fetch-site": "cross-site" },
  ]) {
    expect(isCrossSite(request(headers), own, options)).toBe(true)
  }
  const response = crossSiteResponse("/_hamur/logs")
  expect(response.status).toBe(403)
  expect(response.headers.get("content-type")).toBe("text/plain; charset=utf-8")
  expect(await response.text()).toBe("Cross-site request to /_hamur/logs refused")
})

test("blockedHostHeader reads a raw Host, malformed ones included", () => {
  expect(blockedHostHeader("a_b.evil.example:3000", none)).toBe("a_b.evil.example")
  expect(blockedHostHeader("a!b.evil.example", none)).toBe("a!b.evil.example")
  expect(blockedHostHeader("localhost:3000", none)).toBeUndefined()
  expect(blockedHostHeader("[::1]:3000", none)).toBeUndefined()
  expect(blockedHostHeader(undefined, none)).toBeUndefined()
})
