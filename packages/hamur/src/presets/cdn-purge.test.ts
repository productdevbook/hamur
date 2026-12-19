import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { setEnvValues } from "../runtime/env.ts"
import { cdnPurgeState, setCdnPurge } from "../server/cache.ts"
import cloudflare, { cloudflarePurge } from "./cloudflare.ts"
import netlify, { netlifyPurge, netlifyPurgeReady } from "./netlify.ts"
import vercel, { vercelPurge } from "./vercel.ts"
import { setTenantResolver, type TenantResolver } from "../server/tenant-source.ts"

interface Call {
  url: string
  method: string
  authorization: string | null
  type: string | null
  body: unknown
}

const TOKEN = "purge-token-of-the-c624-test"
const realFetch = globalThis.fetch
let calls: Call[] = []
let answers: Array<number | Error> = []

beforeEach(() => {
  calls = []
  answers = []
  globalThis.fetch = Object.assign(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init)
      calls.push({
        url: request.url,
        method: request.method,
        authorization: request.headers.get("authorization"),
        type: request.headers.get("content-type"),
        body: await request.json(),
      })
      const answer = answers.shift() ?? 200
      if (answer instanceof Error) throw answer
      return new Response(answer === 200 ? '{"success":true}' : `{"error":"refused ${answer}"}`, { status: answer })
    },
    { preconnect: realFetch.preconnect },
  ) as typeof fetch
})

afterEach(() => {
  globalThis.fetch = realFetch
  setEnvValues({})
})

const tags = (count: number) => Array.from({ length: count }, (_, i) => `tag-${i}`)

function failures(): { fail: (error: unknown) => void; errors: string[] } {
  const errors: string[] = []
  return { fail: (error) => errors.push(String((error as Error).message)), errors }
}

describe("cloudflare", () => {
  test("posts { tags } to the zone's purge_cache with the bearer token, 30 tags per call", async () => {
    const { fail, errors } = failures()
    await cloudflarePurge({ zoneId: "zone-1", token: TOKEN })(tags(61), "expire", fail)
    expect(calls.map((call) => (call.body as { tags: string[] }).tags.length)).toEqual([30, 30, 1])
    expect(calls[0]).toEqual({
      url: "https://api.cloudflare.com/client/v4/zones/zone-1/purge_cache",
      method: "POST",
      authorization: `Bearer ${TOKEN}`,
      type: "application/json",
      body: { tags: tags(30) },
    })
    expect((calls[2]!.body as { tags: string[] }).tags).toEqual(["tag-60"])
    expect(errors).toEqual([])
  })

  test('"stale" purges as "expire" does', async () => {
    await cloudflarePurge({ zoneId: "zone-1", token: TOKEN })(["posts"], "stale", () => {})
    expect(calls.map((call) => [call.url, call.body])).toEqual([
      ["https://api.cloudflare.com/client/v4/zones/zone-1/purge_cache", { tags: ["posts"] }],
    ])
  })

  test('an env("NAME") token is read from the app/env.ts values at the call', async () => {
    setEnvValues({ CLOUDFLARE_PURGE_TOKEN: "token-from-env" })
    await cloudflarePurge({ zoneId: "zone-1", token: { "~env": "CLOUDFLARE_PURGE_TOKEN" } })(
      ["posts"],
      "expire",
      () => {},
    )
    expect(calls[0]!.authorization).toBe("Bearer token-from-env")
  })

  test("a failed call goes to fail with the status and the host's answer, never the token, and the next batch is still sent", async () => {
    const { fail, errors } = failures()
    answers = [429, new TypeError("fetch failed")]
    await cloudflarePurge({ zoneId: "zone-1", token: TOKEN })(tags(65), "expire", fail)
    expect(calls).toHaveLength(3)
    expect(errors).toEqual([
      'Cloudflare answered 429 to the purge of 30 cache tags (tag-0, tag-1, tag-2, …): {"error":"refused 429"}',
      "Cloudflare could not be reached for the purge of 30 cache tags (tag-30, tag-31, tag-32, …)",
    ])
    expect(errors.join("\n")).not.toContain(TOKEN)
  })
})

describe("netlify", () => {
  const saved = { SITE_ID: process.env.SITE_ID, NETLIFY_PURGE_API_TOKEN: process.env.NETLIFY_PURGE_API_TOKEN }
  afterEach(() => {
    for (const name of ["SITE_ID", "NETLIFY_PURGE_API_TOKEN"] as const) {
      if (saved[name] === undefined) delete process.env[name]
      else process.env[name] = saved[name]
    }
  })

  test("posts { site_id, cache_tags } to the purge API in one call", async () => {
    await netlifyPurge({ siteId: "site-1", token: TOKEN })(tags(40), "expire", () => {})
    expect(calls).toEqual([
      {
        url: "https://api.netlify.com/api/v1/purge",
        method: "POST",
        authorization: `Bearer ${TOKEN}`,
        type: "application/json",
        body: { site_id: "site-1", cache_tags: tags(40) },
      },
    ])
  })

  test("defaults to the function's SITE_ID and NETLIFY_PURGE_API_TOKEN, and sends nothing when either is missing", async () => {
    delete process.env.SITE_ID
    process.env.NETLIFY_PURGE_API_TOKEN = "token-from-netlify"
    expect(await netlifyPurge()(["posts"], "expire", () => {})).toBe(false)
    expect(calls).toEqual([])
    process.env.SITE_ID = "site-from-netlify"
    await netlifyPurge()(["posts"], "stale", () => {})
    expect(calls.map((call) => [call.authorization, call.body])).toEqual([
      ["Bearer token-from-netlify", { site_id: "site-from-netlify", cache_tags: ["posts"] }],
    ])
    calls = []
    await netlifyPurge({ siteId: "site-1" })(["posts"], "expire", () => {})
    expect(calls.map((call) => [call.authorization, call.body])).toEqual([
      ["Bearer token-from-netlify", { site_id: "site-1", cache_tags: ["posts"] }],
    ])
    expect(netlifyPurgeReady()).toBe(true)
    calls = []
    delete process.env.NETLIFY_PURGE_API_TOKEN
    expect([netlifyPurgeReady(), netlifyPurgeReady({ token: TOKEN })]).toEqual([false, true])
    await netlifyPurge({ siteId: "site-1" })(["posts"], "expire", () => {})
    expect(calls).toEqual([])
  })
})

describe("vercel", () => {
  test('"expire" deletes by tags and "stale" invalidates by tags, 16 tags per call, with the project and team in the query', async () => {
    const purge = vercelPurge({ projectId: "prj_1", teamId: "team_1", token: TOKEN })
    await purge(tags(17), "expire", () => {})
    await purge(["posts"], "stale", () => {})
    expect(calls.map((call) => [call.url, call.authorization, (call.body as { tags: string[] }).tags.length])).toEqual([
      [
        "https://api.vercel.com/v1/edge-cache/dangerously-delete-by-tags?projectIdOrName=prj_1&teamId=team_1",
        `Bearer ${TOKEN}`,
        16,
      ],
      [
        "https://api.vercel.com/v1/edge-cache/dangerously-delete-by-tags?projectIdOrName=prj_1&teamId=team_1",
        `Bearer ${TOKEN}`,
        1,
      ],
      [
        "https://api.vercel.com/v1/edge-cache/invalidate-by-tags?projectIdOrName=prj_1&teamId=team_1",
        `Bearer ${TOKEN}`,
        1,
      ],
    ])
    expect(calls[2]!.body).toEqual({ tags: ["posts"] })
  })

  test("without teamId the query names the project only", async () => {
    await vercelPurge({ projectId: "prj_1", token: TOKEN })(["posts"], "expire", () => {})
    expect(calls[0]!.url).toBe("https://api.vercel.com/v1/edge-cache/dangerously-delete-by-tags?projectIdOrName=prj_1")
  })

  test('an unset env("NAME") token rejects with the variable\'s name, never a value', async () => {
    setEnvValues({})
    await expect(
      vercelPurge({ projectId: "prj_1", token: { "~env": "VERCEL_TOKEN" } })(["posts"], "expire", () => {}),
    ).rejects.toThrow('server.cdnPurge.vercel.token reads env "VERCEL_TOKEN", which is not set')
    expect(calls).toEqual([])
  })
})

test("cdnPurgeState is none without a CDN that keeps answers, and tells whether the CDN of vercel and netlify can be purged", () => {
  const handler = { fetch: async () => new Response() }
  const saved = process.env.NETLIFY_PURGE_API_TOKEN
  delete process.env.NETLIFY_PURGE_API_TOKEN
  try {
    expect(cdnPurgeState()).toBe("none")
    vercel(handler)
    expect(cdnPurgeState()).toBe("no-credentials")
    vercel(handler, { cdnPurge: { projectId: "prj_1", token: TOKEN } })
    expect(cdnPurgeState()).toBe("ready")
    netlify(handler)
    expect(cdnPurgeState()).toBe("no-credentials")
    netlify(handler, { cdnPurge: { siteId: "site-1", token: TOKEN } })
    expect(cdnPurgeState()).toBe("ready")
    cloudflare(handler as unknown as Parameters<typeof cloudflare>[0], { cdnPurge: { zoneId: "zone-1", token: TOKEN } })
    expect(cdnPurgeState()).toBe("none")
  } finally {
    setCdnPurge(undefined)
    if (saved !== undefined) process.env.NETLIFY_PURGE_API_TOKEN = saved
  }
})

test("in an app with tenants cdnPurgeState is none on netlify without credentials, and still no-credentials on vercel", () => {
  const handler = { fetch: async () => new Response() }
  const saved = process.env.NETLIFY_PURGE_API_TOKEN
  delete process.env.NETLIFY_PURGE_API_TOKEN
  try {
    netlify(handler)
    setTenantResolver({ active: false } as TenantResolver)
    expect(cdnPurgeState()).toBe("no-credentials")
    setTenantResolver({ active: true } as TenantResolver)
    expect(cdnPurgeState()).toBe("none")
    netlify(handler, { cdnPurge: { siteId: "site-1", token: TOKEN } })
    expect(cdnPurgeState()).toBe("ready")
    vercel(handler)
    expect(cdnPurgeState()).toBe("no-credentials")
  } finally {
    setTenantResolver(undefined)
    setCdnPurge(undefined)
    if (saved !== undefined) process.env.NETLIFY_PURGE_API_TOKEN = saved
  }
})
