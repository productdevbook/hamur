import { describe, expect, test } from "bun:test"
import { createEvent } from "./event.ts"
import { getRequestGeo } from "./geo.ts"

const SAN_FRANCISCO = { country: "US", region: "CA", city: "San Francisco", latitude: 37.77, longitude: -122.42 }

function on(
  runtime: string,
  headers: Record<string, string> = {},
  options: { trustProxy?: boolean; cf?: Record<string, unknown> } = {},
) {
  const request = Object.assign(new Request("http://localhost/x", { headers }), options.cf ? { cf: options.cf } : {})
  return createEvent(request, { runtime: { name: runtime }, trustProxy: options.trustProxy })
}

const CLOUDFLARE = {
  country: "US",
  regionCode: "CA",
  region: "California",
  city: "San Francisco",
  latitude: "37.77",
  longitude: "-122.42",
}

const VERCEL = {
  "x-vercel-ip-country": "US",
  "x-vercel-ip-country-region": "CA",
  "x-vercel-ip-city": "San%20Francisco",
  "x-vercel-ip-latitude": "37.77",
  "x-vercel-ip-longitude": "-122.42",
}

const netlifyHeader = (value: unknown) => ({ "x-nf-geo": btoa(JSON.stringify(value)) })

const NETLIFY = netlifyHeader({
  city: "San Francisco",
  country: { code: "US", name: "United States" },
  subdivision: { code: "CA", name: "California" },
  latitude: 37.77,
  longitude: -122.42,
  timezone: "America/Los_Angeles",
})

describe("getRequestGeo maps each platform to the same object", () => {
  test("cloudflare reads request.cf", () => {
    expect(getRequestGeo(on("cloudflare", {}, { cf: CLOUDFLARE }))).toEqual(SAN_FRANCISCO)
  })

  test("vercel reads the x-vercel-ip headers and decodes the city", () => {
    expect(getRequestGeo(on("vercel", VERCEL))).toEqual(SAN_FRANCISCO)
  })

  test("netlify reads x-nf-geo, on the function and the edge", () => {
    expect(getRequestGeo(on("netlify", NETLIFY))).toEqual(SAN_FRANCISCO)
    expect(getRequestGeo(on("netlify-edge", NETLIFY))).toEqual(SAN_FRANCISCO)
  })
})

describe("getRequestGeo", () => {
  test("latitude and longitude are numbers", () => {
    const geo = getRequestGeo(on("vercel", VERCEL))
    expect([typeof geo.latitude, typeof geo.longitude]).toEqual(["number", "number"])
  })

  test("a part the platform does not tell is absent", () => {
    expect(
      getRequestGeo(on("vercel", { "x-vercel-ip-country": "DE", "x-vercel-ip-latitude": "not a number" })),
    ).toEqual({ country: "DE" })
    expect(getRequestGeo(on("cloudflare", {}, { cf: { country: "DE", city: "" } }))).toEqual({ country: "DE" })
  })

  test("a percent-encoded city is decoded and a malformed one is kept as sent", () => {
    expect(getRequestGeo(on("vercel", { "x-vercel-ip-city": "M%C3%BCnchen" })).city).toBe("München")
    expect(getRequestGeo(on("vercel", { "x-vercel-ip-city": "100%" })).city).toBe("100%")
  })

  test("netlify with text that is not base64 JSON, or no header, gives {}", () => {
    expect(getRequestGeo(on("netlify", { "x-nf-geo": "%%%" }))).toEqual({})
    expect(getRequestGeo(on("netlify", { "x-nf-geo": btoa("not json") }))).toEqual({})
    expect(getRequestGeo(on("netlify"))).toEqual({})
  })

  test("netlify accepts a country given as a plain code", () => {
    expect(getRequestGeo(on("netlify", netlifyHeader({ country: "FR", city: "Paris" })))).toEqual({
      country: "FR",
      city: "Paris",
    })
  })

  test("cloudflare without request.cf gives {}", () => {
    expect(getRequestGeo(on("cloudflare"))).toEqual({})
  })

  test.each(["bun", "node"])("%s gives {} unless server.trustProxy is set and cf-ipcountry is present", (runtime) => {
    expect(getRequestGeo(on(runtime, { "cf-ipcountry": "DE" }))).toEqual({})
    expect(getRequestGeo(on(runtime, {}, { trustProxy: true }))).toEqual({})
    expect(getRequestGeo(on(runtime, { "cf-ipcountry": "DE" }, { trustProxy: true }))).toEqual({ country: "DE" })
    expect(getRequestGeo(on(runtime, { "cf-ipcountry": "XX" }, { trustProxy: true }))).toEqual({})
  })

  test("a client's own geo headers are never read where the client can set them", () => {
    expect(getRequestGeo(on("bun", { ...VERCEL, ...NETLIFY }, { trustProxy: true }))).toEqual({})
    expect(getRequestGeo(on("node", { ...VERCEL, ...NETLIFY }))).toEqual({})
  })

  test("a platform that has its own source ignores cf-ipcountry, even under trustProxy", () => {
    expect(getRequestGeo(on("vercel", { "cf-ipcountry": "DE" }, { trustProxy: true }))).toEqual({})
    expect(getRequestGeo(on("netlify", { "cf-ipcountry": "DE" }, { trustProxy: true }))).toEqual({})
    expect(getRequestGeo(on("cloudflare", { "cf-ipcountry": "DE", ...VERCEL }, { trustProxy: true }))).toEqual({})
  })
})
