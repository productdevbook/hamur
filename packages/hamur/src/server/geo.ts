import { eventInternals, type HamurEvent } from "./event.ts"
import { assertStaticRead } from "./static-guard.ts"

/** Where the request came from, as the platform reports it; a part the platform does not tell is absent. */
export interface RequestGeo {
  /** ISO 3166-1 alpha-2 code. */
  country?: string
  /** ISO 3166-2 subdivision code, without the country. */
  region?: string
  city?: string
  latitude?: number
  longitude?: number
}

/** The runtimes whose edge sets the geolocation itself and drops a client's own copy of it. */
const PLATFORM_GEO = new Set(["cloudflare", "vercel", "netlify", "netlify-edge"])

const text = (value: unknown): string | undefined => (typeof value === "string" && value !== "" ? value : undefined)

function number(value: unknown): number | undefined {
  const parsed =
    typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : NaN
  return Number.isFinite(parsed) ? parsed : undefined
}

function build(parts: Record<keyof RequestGeo, unknown>): RequestGeo {
  const geo: RequestGeo = {}
  const country = text(parts.country)
  const region = text(parts.region)
  const city = text(parts.city)
  const latitude = number(parts.latitude)
  const longitude = number(parts.longitude)
  if (country) geo.country = country
  if (region) geo.region = region
  if (city) geo.city = city
  if (latitude !== undefined) geo.latitude = latitude
  if (longitude !== undefined) geo.longitude = longitude
  return geo
}

function decode(value: string | null): string | undefined {
  if (value === null) return undefined
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function netlify(header: string | null): RequestGeo {
  if (header === null) return {}
  try {
    const binary = atob(header.replace(/-/g, "+").replace(/_/g, "/"))
    const json = JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)))) as Record<
      string,
      unknown
    >
    const code = (value: unknown) =>
      typeof value === "object" && value !== null ? (value as { code?: unknown }).code : value
    return build({
      country: code(json.country),
      region: code(json.subdivision),
      city: json.city,
      latitude: json.latitude,
      longitude: json.longitude,
    })
  } catch {
    return {}
  }
}

/**
 * The request's country, region, city and coordinates from the platform: cloudflare `request.cf`, the vercel
 * `x-vercel-ip-*` headers, netlify `x-nf-geo`. Elsewhere `{}`, or `{ country }` from `cf-ipcountry` under `server.trustProxy`.
 */
export function getRequestGeo(event: HamurEvent): RequestGeo {
  assertStaticRead(event, "the request geolocation")
  const { headers } = event.request
  switch (event.runtime.name) {
    case "cloudflare": {
      const cf = (event.request as { cf?: Record<string, unknown> }).cf
      return cf
        ? build({
            country: cf.country,
            region: cf.regionCode,
            city: cf.city,
            latitude: cf.latitude,
            longitude: cf.longitude,
          })
        : {}
    }
    case "vercel":
      return build({
        country: headers.get("x-vercel-ip-country"),
        region: headers.get("x-vercel-ip-country-region"),
        city: decode(headers.get("x-vercel-ip-city")),
        latitude: headers.get("x-vercel-ip-latitude"),
        longitude: headers.get("x-vercel-ip-longitude"),
      })
    case "netlify":
    case "netlify-edge":
      return netlify(headers.get("x-nf-geo"))
    default: {
      const country = eventInternals(event).settings.trustProxy ? headers.get("cf-ipcountry") : null
      return country && !PLATFORM_GEO.has(event.runtime.name) && country !== "XX" && country !== "T1" ? { country } : {}
    }
  }
}
