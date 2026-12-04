import { describe, expect, test } from "bun:test"
import type { IconifyJSON } from "../types.ts"
import { createIconEndpoint, type IconEndpointEnvironment } from "./endpoint.ts"

const MDI: IconifyJSON = {
  prefix: "mdi",
  width: 24,
  height: 24,
  icons: { home: { body: '<path d="M10 20"/>' }, menu: { body: '<path d="M3 6h18"/>', width: 20 } },
  aliases: { house: { parent: "home" }, "home-flip": { parent: "home", hFlip: true } },
}

const collections: Record<string, IconifyJSON> = { mdi: MDI }
const environment = (extra: Partial<IconEndpointEnvironment> = {}): IconEndpointEnvironment => ({
  dev: false,
  collection: (prefix) => collections[prefix],
  ...extra,
})
const ask = (path: string, init?: RequestInit, extra?: Partial<IconEndpointEnvironment>) =>
  createIconEndpoint(environment(extra))(new Request(`http://localhost${path}`, init))
const errorOf = async (response: Response) => ((await response.json()) as { error: string }).error

describe("the icon endpoint", () => {
  test("answers only the asked icons in the Iconify shape, with aliases resolved", async () => {
    const response = await ask("/_hamur/icons/mdi.json?icons=home,house")
    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toBe("application/json")
    expect(response.headers.get("cache-control")).toBe("public, max-age=604800")
    expect(response.headers.get("etag")).toMatch(/^"[0-9a-f]{16}"$/)
    expect(await response.json()).toEqual({
      prefix: "mdi",
      icons: {
        home: { body: '<path d="M10 20"/>', width: 24, height: 24 },
        house: { body: '<path d="M10 20"/>', width: 24, height: 24 },
      },
    })
  })

  test("a missing icon of a batch is in not_found and the status stays 200", async () => {
    const response = await ask("/_hamur/icons/mdi.json?icons=menu,nope")
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      prefix: "mdi",
      icons: { menu: { body: '<path d="M3 6h18"/>', width: 20, height: 24 } },
      not_found: ["nope"],
    })
  })

  test("404 icon mdi:nope not found when none exists, and the several-icons form", async () => {
    const one = await ask("/_hamur/icons/mdi.json?icons=nope")
    expect(one.status).toBe(404)
    expect(await one.json()).toEqual({ error: "icon mdi:nope not found" })
    const several = await ask("/_hamur/icons/mdi.json?icons=a,b")
    expect(several.status).toBe(404)
    expect(await errorOf(several)).toBe("icons mdi:a, mdi:b not found")
  })

  test("400 icons query is required", async () => {
    for (const path of ["/_hamur/icons/mdi.json", "/_hamur/icons/mdi.json?icons="]) {
      const response = await ask(path)
      expect(response.status).toBe(400)
      expect(await errorOf(response)).toBe("icons query is required")
    }
  })

  test("400 for more than 100 names, 100 is allowed", async () => {
    const names = (count: number) => Array.from({ length: count }, (_, i) => `n${i}`).join(",")
    const response = await ask(`/_hamur/icons/mdi.json?icons=${names(400)}`)
    expect(response.status).toBe(400)
    expect(await errorOf(response)).toBe("icons lists 400 names; at most 100")
    expect((await ask(`/_hamur/icons/mdi.json?icons=${names(100)}`)).status).toBe(404)
  })

  test("400 for a name that cannot be an icon", async () => {
    const response = await ask("/_hamur/icons/mdi.json?icons=home,Mdi%20Home")
    expect(response.status).toBe(400)
    expect(await errorOf(response)).toBe('icon name "Mdi Home" must match /^[a-z0-9]+(-[a-z0-9]+)*$/')
    for (const bad of ["a,,b", "../x", "a:b", "a%2Fb"])
      expect((await ask(`/_hamur/icons/mdi.json?icons=${bad}`)).status).toBe(400)
  })

  test("404 collection nope not found for a prefix in no bundle", async () => {
    const response = await ask("/_hamur/icons/nope.json?icons=home")
    expect(response.status).toBe(404)
    expect(await errorOf(response)).toBe("collection nope not found")
  })

  test("a path that is not <prefix>.json names no file", async () => {
    for (const path of [
      "/_hamur/icons/mdi",
      "/_hamur/icons/..%2Fpackage.json",
      "/_hamur/icons/a/b.json",
      "/_hamur/icons/Mdi.json",
      "/_hamur/icons/",
    ]) {
      const response = await ask(`${path}?icons=home`)
      expect(response.status).toBe(404)
      expect(await errorOf(response)).toMatch(/^collection .* not found$/)
    }
  })

  test("405 method not allowed for anything but GET and HEAD", async () => {
    const response = await ask("/_hamur/icons/mdi.json?icons=home", { method: "POST" })
    expect(response.status).toBe(405)
    expect(response.headers.get("allow")).toBe("GET, HEAD")
    expect(await errorOf(response)).toBe("method not allowed")
  })

  test("HEAD has the headers and no body; a matching if-none-match is 304", async () => {
    const get = await ask("/_hamur/icons/mdi.json?icons=home")
    const head = await ask("/_hamur/icons/mdi.json?icons=home", { method: "HEAD" })
    expect(head.status).toBe(200)
    expect(head.headers.get("etag")).toBe(get.headers.get("etag"))
    expect(await head.text()).toBe("")
    const again = await ask("/_hamur/icons/mdi.json?icons=home", {
      headers: { "if-none-match": get.headers.get("etag")! },
    })
    expect(again.status).toBe(304)
  })

  test("hamur dev answers no-cache", async () => {
    expect(
      (await ask("/_hamur/icons/mdi.json?icons=home", undefined, { dev: true })).headers.get("cache-control"),
    ).toBe("no-cache")
  })

  test("the path may sit below a base URL", async () => {
    expect((await ask("/docs/_hamur/icons/mdi.json?icons=home")).status).toBe(200)
  })
})

describe("fallbackToApi", () => {
  const fallback = (fetcher: typeof fetch, fetchTimeout = 1500) => ({
    fallback: { iconifyApiEndpoint: "https://api.example.test", fetchTimeout, fetch: fetcher },
  })
  const api = (body: unknown, status = 200): typeof fetch =>
    (async () =>
      new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json" },
      })) as unknown as typeof fetch

  test("asks only for the icons the bundle lacks, with the validated prefix and names in the URL", async () => {
    const urls: string[] = []
    const fetcher = (async (input: URL | string) => {
      urls.push(String(input))
      return Response.json({
        prefix: "mdi",
        width: 24,
        height: 24,
        icons: { cat: { body: "<g/>" } },
        not_found: ["nope"],
      })
    }) as unknown as typeof fetch
    const response = await ask("/_hamur/icons/mdi.json?icons=home,cat,nope", undefined, fallback(fetcher))
    expect(urls).toEqual(["https://api.example.test/mdi.json?icons=cat%2Cnope"])
    expect(await response.json()).toEqual({
      prefix: "mdi",
      icons: {
        home: { body: '<path d="M10 20"/>', width: 24, height: 24 },
        cat: { body: "<g/>", width: 24, height: 24 },
      },
      not_found: ["nope"],
    })
  })

  test("a collection the bundle lacks comes from the API; the API having none is collection not found", async () => {
    const found = await ask(
      "/_hamur/icons/lucide.json?icons=a",
      undefined,
      fallback(api({ prefix: "lucide", icons: { a: { body: "<g/>" } } })),
    )
    expect(found.status).toBe(200)
    const none = await ask("/_hamur/icons/lucide.json?icons=a", undefined, fallback(api("404", 404)))
    expect(none.status).toBe(404)
    expect(await errorOf(none)).toBe("collection lucide not found")
  })

  test("an icon the API lacks too is icon not found", async () => {
    const response = await ask(
      "/_hamur/icons/mdi.json?icons=nope",
      undefined,
      fallback(api({ prefix: "mdi", icons: {}, not_found: ["nope"] })),
    )
    expect(response.status).toBe(404)
    expect(await errorOf(response)).toBe("icon mdi:nope not found")
  })

  test("504 iconify api timed out after 1500 ms", async () => {
    const never = (() => new Promise<Response>(() => {})) as unknown as typeof fetch
    const response = await ask("/_hamur/icons/mdi.json?icons=nope", undefined, fallback(never, 20))
    expect(response.status).toBe(504)
    expect(await errorOf(response)).toBe("iconify api timed out after 20 ms")
  })

  test("a network error is not a timeout: the icon is not found", async () => {
    const warned: string[] = []
    const broken = (async () => {
      throw new TypeError("connection refused")
    }) as unknown as typeof fetch
    const response = await ask("/_hamur/icons/mdi.json?icons=nope", undefined, {
      fallback: {
        iconifyApiEndpoint: "https://api.example.test",
        fetchTimeout: 1500,
        fetch: broken,
        warn: (message) => warned.push(message),
      },
    })
    expect(response.status).toBe(404)
    expect(warned).toEqual(["[icon] the Iconify API did not answer for mdi: connection refused"])
  })

  test("off, the API is never asked", async () => {
    const response = await ask("/_hamur/icons/nope.json?icons=a")
    expect(response.status).toBe(404)
  })

  const once = (fetcher: typeof fetch, extra: Partial<NonNullable<IconEndpointEnvironment["fallback"]>> = {}) => {
    const answer = createIconEndpoint(
      environment({
        fallback: { iconifyApiEndpoint: "https://api.example.test", fetchTimeout: 1500, fetch: fetcher, ...extra },
      }),
    )
    return (path: string) => answer(new Request(`http://localhost${path}`))
  }
  const ICON = { prefix: "mdi", icons: { cat: { body: "<g/>" } } }

  test("a failed fallback answers no-store; a complete one keeps the week", async () => {
    const bad: Array<() => Response> = [
      () => new Response("oops", { status: 503 }),
      () => new Response("{", { headers: { "content-type": "application/json" } }),
      () => new Response(JSON.stringify(ICON), { headers: { "content-type": "text/html" } }),
    ]
    for (const make of bad) {
      const response = await once((async () => make()) as unknown as typeof fetch)(
        "/_hamur/icons/mdi.json?icons=home,cat",
      )
      expect(response.status).toBe(200)
      expect(response.headers.get("cache-control")).toBe("no-store")
      expect(((await response.json()) as { not_found: string[] }).not_found).toEqual(["cat"])
    }
    const good = await once(api(ICON))("/_hamur/icons/mdi.json?icons=home,cat,nope")
    expect(good.headers.get("cache-control")).toBe("public, max-age=604800")
    expect(((await good.json()) as { not_found: string[] }).not_found).toEqual(["nope"])
  })

  test("equal requests in flight share one upstream fetch", async () => {
    let calls = 0
    const slow = (async () => {
      calls++
      await Bun.sleep(20)
      return Response.json(ICON)
    }) as unknown as typeof fetch
    const ask = once(slow)
    const answers = await Promise.all([
      ask("/_hamur/icons/mdi.json?icons=cat,x"),
      ask("/_hamur/icons/mdi.json?icons=x,cat"),
    ])
    expect(calls).toBe(1)
    expect(answers.map((response) => response.status)).toEqual([200, 200])
  })

  test("upstream hits and misses are kept until the TTL, and the cache is bounded", async () => {
    let calls = 0
    let time = 0
    const counting = (async () => {
      calls++
      return Response.json(ICON)
    }) as unknown as typeof fetch
    const ask = once(counting, { now: () => time, cacheTtl: 1000, cacheSize: 2 })
    await ask("/_hamur/icons/mdi.json?icons=cat,x")
    await ask("/_hamur/icons/mdi.json?icons=cat,x")
    expect(calls).toBe(1)
    time = 1000
    await ask("/_hamur/icons/mdi.json?icons=cat,x")
    expect(calls).toBe(2)
    await ask("/_hamur/icons/mdi.json?icons=a,b,c")
    await ask("/_hamur/icons/mdi.json?icons=cat")
    expect(calls).toBe(4)
  })

  test("above the concurrency cap the bundle's icons are answered alone with no-store", async () => {
    let calls = 0
    const hang = (async () => {
      calls++
      await Bun.sleep(30)
      return Response.json(ICON)
    }) as unknown as typeof fetch
    const ask = once(hang, { maxConcurrent: 1 })
    const [first, second] = await Promise.all([
      ask("/_hamur/icons/mdi.json?icons=home,a"),
      ask("/_hamur/icons/mdi.json?icons=home,b"),
    ])
    expect(calls).toBe(1)
    expect(first.headers.get("cache-control")).toBe("public, max-age=604800")
    expect(second.status).toBe(200)
    expect(second.headers.get("cache-control")).toBe("no-store")
    expect(((await second.json()) as { not_found: string[] }).not_found).toEqual(["b"])
  })

  test("an upstream body over 1 MiB is a failed fallback, by content-length and by streamed bytes", async () => {
    const big = "x".repeat(1024 * 1024 + 1)
    const lengthy = (async () =>
      new Response("{}", {
        headers: { "content-type": "application/json", "content-length": String(big.length) },
      })) as unknown as typeof fetch
    const streamed = (async () =>
      new Response(JSON.stringify({ prefix: "mdi", icons: { cat: { body: big } } }), {
        headers: { "content-type": "application/json" },
      })) as unknown as typeof fetch
    for (const fetcher of [lengthy, streamed]) {
      const response = await once(fetcher)("/_hamur/icons/mdi.json?icons=home,cat")
      expect(response.headers.get("cache-control")).toBe("no-store")
      expect(((await response.json()) as { not_found: string[] }).not_found).toEqual(["cat"])
    }
  })

  test("remote data is cleaned: bad icons dropped, aliases need a known parent, unknown keys never pass", async () => {
    const remote = {
      prefix: "mdi",
      width: "wide",
      icons: {
        ok: { body: "<g/>", width: 20, evil: "x", __proto__: { polluted: true } },
        nan: { body: "<g/>", width: "20" },
        nobody: { width: 20 },
        huge: { body: "y".repeat(64 * 1024 + 1) },
      },
      aliases: { good: { parent: "ok", hFlip: true }, orphan: { parent: "ghost" }, chained: { parent: "good" } },
    }
    const response = await once(api(remote))("/_hamur/icons/mdi.json?icons=home,ok,nan,nobody,huge,good,orphan,chained")
    const body = (await response.json()) as { icons: Record<string, Record<string, unknown>>; not_found: string[] }
    expect(Object.keys(body.icons).sort()).toEqual(["chained", "good", "home", "ok"])
    expect(body.not_found).toEqual(["nan", "nobody", "huge", "orphan"])
    expect(Object.keys(body.icons.ok!).sort()).toEqual(["body", "height", "width"])
    expect(body.icons.ok!.width).toBe(20)
    expect(body.icons.ok!.height).toBe(16)
  })

  test("a trailing slash on iconifyApiEndpoint does not double the slash", async () => {
    const urls: string[] = []
    const fetcher = (async (input: URL | string) => {
      urls.push(String(input))
      return Response.json(ICON)
    }) as unknown as typeof fetch
    await once(fetcher, { iconifyApiEndpoint: "https://api.example.test//" })("/_hamur/icons/mdi.json?icons=cat")
    expect(urls).toEqual(["https://api.example.test/mdi.json?icons=cat"])
  })
})
