import { describe, expect, test } from "bun:test"
import {
  createRouter,
  DuplicateRouteError,
  expandOptional,
  InvalidPatternError,
  MalformedPathError,
  parsePagePath,
  parsePattern,
} from "./index.ts"

function routerOf(...patterns: string[]) {
  const router = createRouter<string>()
  for (const pattern of patterns) router.insert(pattern, pattern)
  return router
}

test("path splitting keeps interior empty segments and removes one slash at each edge", () => {
  const router = routerOf("/**:rest")
  for (const path of ["x//y", "/x//y/", "x//y/"]) expect(router.match(path)?.params.rest).toEqual(["x", "", "y"])
  expect(router.match("//x///")?.params.rest).toEqual(["", "x", "", ""])
  expect(router.match("///")?.params.rest).toEqual(["", ""])
})

test("folding uses decoded segments to match and the original escapes for captures", () => {
  const router = createRouter<true>({ caseSensitive: false })
  router.insert("/posts/:id", true)
  expect(router.match("/Posts/A/")).toEqual({ data: true, params: { id: "A" }, canonical: "/posts/A/" })
  expect(router.match("/%50osts/a%2Fb/")).toEqual({ data: true, params: { id: "a/b" }, canonical: "/posts/a%2Fb/" })
  expect(() => router.match("/unmatched/%GG")).toThrow(MalformedPathError)
})

describe("ranking pairs", () => {
  const cases: [string, string, string, string][] = [
    ["static over mixed", "/shop/sale", "/shop/:category-:id", "/shop/sale"],
    ["mixed over param", "/shop/a-1", "/shop/:slug", "/shop/:category-:id"],
    ["param over optional", "/u/5", "/u/:id?", "/u/:id"],
    ["optional over catch-all", "/f/x", "/f/**:rest", "/f/:id?"],
    ["catch-all over optional catch-all", "/g/x/y", "/g/**:rest?", "/g/**:rest"],
    ["static over param", "/blog/new", "/blog/:slug", "/blog/new"],
    ["static over catch-all", "/a/b", "/a/**:rest", "/a/b"],
    ["param over catch-all", "/p/x", "/p/**:rest", "/p/:id"],
    ["mixed over optional catch-all", "/m/a-1", "/m/**:rest?", "/m/:a-:b"],
  ]
  for (const [name, path, lower, higher] of cases) {
    test(name, () => {
      expect(routerOf(lower, higher).match(path)?.data).toBe(higher)
      expect(routerOf(higher, lower).match(path)?.data).toBe(higher)
    })
  }

  test("ranking is segment by segment, earlier segments win", () => {
    const router = routerOf("/:a/static", "/static/:b")
    expect(router.match("/static/static")?.data).toBe("/static/:b")
  })

  test("falls back to a lower rank when the higher branch dead-ends", () => {
    const router = routerOf("/a/b/c", "/a/:x/d", "/**:rest")
    expect(router.match("/a/b/d")?.data).toBe("/a/:x/d")
    expect(router.match("/a/b/e")?.data).toBe("/**:rest")
  })

  test("the more specific mixed segment wins", () => {
    const router = routerOf("/s/:a-:b", "/s/item-:id")
    expect(router.match("/s/item-7")?.data).toBe("/s/item-:id")
    expect(router.match("/s/x-7")?.data).toBe("/s/:a-:b")
  })
})

describe("params", () => {
  test("required, several, and decoded", () => {
    const router = routerOf("/blog/:slug/comments/:cid")
    expect(router.match("/blog/hello%20world/comments/caf%C3%A9")?.params).toEqual({
      slug: "hello world",
      cid: "café",
    })
  })

  test("encoded text matches a static segment", () => {
    expect(routerOf("/café").match("/caf%C3%A9")?.data).toBe("/café")
  })

  test("an encoded slash stays inside one segment", () => {
    expect(routerOf("/a/:x").match("/a/b%2Fc")?.params).toEqual({ x: "b/c" })
  })

  test("optional param is omitted when absent", () => {
    const router = routerOf("/users/:id?")
    expect(router.match("/users")?.params).toEqual({})
    expect(router.match("/users/3")?.params).toEqual({ id: "3" })
    expect(router.match("/users/3/x")).toBeUndefined()
  })

  test("catch-all needs at least one segment and returns an array", () => {
    const router = routerOf("/docs/**:path")
    expect(router.match("/docs")).toBeUndefined()
    expect(router.match("/docs/a/b%20c")?.params).toEqual({ path: ["a", "b c"] })
  })

  test("optional catch-all allows none", () => {
    const router = routerOf("/files/**:path?")
    expect(router.match("/files")?.params).toEqual({ path: [] })
    expect(router.match("/files/a/b")?.params).toEqual({ path: ["a", "b"] })
  })

  test("root catch-all matches everything, including /", () => {
    const router = routerOf("/", "/**:slug")
    expect(router.match("/")?.data).toBe("/")
    expect(router.match("/x/y")?.params).toEqual({ slug: ["x", "y"] })
  })

  test("params before a catch-all", () => {
    expect(routerOf("/:lang/docs/**:path").match("/en/docs/a/b")?.params).toEqual({
      lang: "en",
      path: ["a", "b"],
    })
  })
})

describe("mixed segments", () => {
  test("splits on the literal text between params", () => {
    const router = routerOf("/shop/:category-:id")
    expect(router.match("/shop/shoes-42")?.params).toEqual({ category: "shoes", id: "42" })
  })

  test("the first literal occurrence ends the first param", () => {
    expect(routerOf("/shop/:category-:id").match("/shop/a-b-c")?.params).toEqual({
      category: "a",
      id: "b-c",
    })
  })

  test("prefix, suffix and regex characters in the literal", () => {
    const router = routerOf("/f/img-:name.png", "/g/:a.:b")
    expect(router.match("/f/img-cat.png")?.params).toEqual({ name: "cat" })
    expect(router.match("/f/img-cat.jpg")).toBeUndefined()
    expect(router.match("/g/x.y")?.params).toEqual({ a: "x", b: "y" })
  })

  test("a param cannot be empty", () => {
    expect(routerOf("/shop/:category-:id").match("/shop/-5")).toBeUndefined()
  })

  test("routes below a mixed segment", () => {
    const router = routerOf("/shop/:category-:id/reviews/:n")
    expect(router.match("/shop/a-1/reviews/2")?.params).toEqual({ category: "a", id: "1", n: "2" })
  })
})

describe("paths", () => {
  test("one trailing slash is ignored", () => {
    const router = routerOf("/about", "/")
    expect(router.match("/about/")?.data).toBe("/about")
    expect(router.match("/")?.data).toBe("/")
    expect(router.match("")?.data).toBe("/")
  })

  test("matching is case-sensitive", () => {
    expect(routerOf("/about").match("/About")).toBeUndefined()
  })

  test("a malformed escape throws a typed 400 error", () => {
    try {
      routerOf("/a/:x").match("/a/%E0%A4%A")
      throw new Error("did not throw")
    } catch (error) {
      expect(error).toBeInstanceOf(MalformedPathError)
      expect((error as MalformedPathError).status).toBe(400)
    }
  })

  test("no match returns undefined", () => {
    expect(routerOf("/a").match("/b")).toBeUndefined()
  })
})

describe("patterns", () => {
  test("duplicates are rejected", () => {
    expect(() => routerOf("/a/:x", "/a/:y")).toThrow(DuplicateRouteError)
    expect(() => routerOf("/a/:x-:y", "/a/:p-:q")).toThrow(DuplicateRouteError)
    expect(() => routerOf("/a/**:p", "/a/**:q")).toThrow(DuplicateRouteError)
  })

  test("the same shape in different slots is not a duplicate", () => {
    expect(() => routerOf("/a/:x", "/a/:x?", "/a/**:r", "/a/**:r?", "/a")).not.toThrow()
  })

  test("invalid patterns", () => {
    for (const bad of [
      "a",
      "/a//b",
      "/:",
      "/:1a",
      "/:a:b",
      "/:a/:a",
      "/:a?/b",
      "/**:r/b",
      "/**:",
      "/:a?-:b",
      "/:a-:b?",
      "/a?b-:c",
      "/a\\",
      "/\\:a/:a?-:b?",
    ]) {
      expect(() => parsePattern(bad)).toThrow(InvalidPatternError)
    }
  })

  test("a trailing slash in a pattern is ignored", () => {
    expect(routerOf("/about/").match("/about")?.data).toBe("/about/")
  })
})

describe("escapes and optional groups", () => {
  test("a backslash makes the next character literal", () => {
    const router = routerOf("/smileys/\\:-)")
    expect(router.match("/smileys/:-)")?.data).toBe("/smileys/\\:-)")
    expect(router.match("/smileys/%3A-)")?.params).toEqual({})
    expect(router.match("/smileys/x-)")).toBeUndefined()
  })

  test("an escaped colon beside a param stays text", () => {
    const router = routerOf("/t/\\::name\\?")
    expect(router.match("/t/:ada?")?.params).toEqual({ name: "ada" })
    expect(parsePattern("/t/\\::name\\?")[1]).toEqual({ kind: "mixed", parts: [":", { param: "name" }, "?"] })
  })

  test("an escaped backslash and a literal that is decoded from the URL", () => {
    const router = routerOf("/a\\\\b", "/\\?x")
    expect(router.match("/a%5Cb")?.data).toBe("/a\\\\b")
    expect(router.match("/%3Fx")?.data).toBe("/\\?x")
  })

  test("a trailing backslash is an invalid pattern", () => {
    expect(() => parsePattern("/a\\")).toThrow('trailing "\\"')
  })

  test("an optional param with literal text before it: /:lang?-docs", () => {
    const router = routerOf("/:lang?-docs")
    expect(router.match("/docs")?.params).toEqual({})
    expect(router.match("/en-docs")?.params).toEqual({ lang: "en" })
    expect(router.match("/en-gb-docs")?.params).toEqual({ lang: "en-gb" })
    expect(router.match("/-docs")).toBeUndefined()
    expect(router.match("/en-doc")).toBeUndefined()
  })

  test("an optional param after literal text, with or without a separator run", () => {
    const after = routerOf("/docs-:lang?")
    expect(after.match("/docs")?.params).toEqual({})
    expect(after.match("/docs-en")?.params).toEqual({ lang: "en" })
    expect(after.match("/docs-")).toBeUndefined()
    const glued = routerOf("/v:n?")
    expect(glued.match("/v")?.params).toEqual({})
    expect(glued.match("/v2")?.params).toEqual({ n: "2" })
  })

  test("an optional group may sit before other segments and keeps later params aligned", () => {
    const router = routerOf("/:lang?-docs/:page")
    expect(router.match("/docs/intro")?.params).toEqual({ page: "intro" })
    expect(router.match("/en-docs/intro")?.params).toEqual({ lang: "en", page: "intro" })
  })

  test("a static segment and a mixed one with a required param win over the optional group", () => {
    const router = routerOf("/:lang?-docs", "/docs", "/:a-docs", "/:slug")
    expect(router.match("/docs")?.data).toBe("/docs")
    expect(router.match("/en-docs")?.data).toBe("/:a-docs")
    expect(routerOf("/:lang?-docs", "/:slug").match("/en-docs")?.data).toBe("/:lang?-docs")
    expect(routerOf("/:slug", "/:lang?-docs").match("/docs")?.data).toBe("/:lang?-docs")
    expect(router.match("/other")?.data).toBe("/:slug")
  })

  test("a matcher on the optional param runs only when the param is present", () => {
    const router = createRouter<string>()
    router.insert("/:lang?-docs", "p", { matchers: { lang: (value) => value.length === 2 } })
    expect(router.match("/docs")?.data).toBe("p")
    expect(router.match("/en-docs")?.params).toEqual({ lang: "en" })
    expect(router.match("/english-docs")).toBeUndefined()
  })

  test("two optional params in a segment are invalid", () => {
    expect(() => parsePattern("/:a?-:b?")).toThrow(InvalidPatternError)
  })

  test("an optional group that takes all the text of its segment matches with its param", () => {
    expect(routerOf("/:a?-").match("/x-")?.params).toEqual({ a: "x" })
    expect(routerOf("/:a?.").match("/x.")?.params).toEqual({ a: "x" })
    expect(routerOf("/~:a?").match("/~x")?.params).toEqual({ a: "x" })
    expect(routerOf("/~:a?/b").match("/~x/b")?.params).toEqual({ a: "x" })
  })

  test("caseSensitive: false compares a mixed literal code unit by code unit, so İ, which lower-cases to two, matches", () => {
    const router = createRouter<string>({ caseSensitive: false })
    router.insert("/:a-İ", "dotted")
    router.insert("/v:n?.İ", "optional")
    expect(router.match("/x-%C4%B0")?.params).toEqual({ a: "x" })
    expect(router.match("/Vx.%C4%B0")?.params).toEqual({ n: "x" })
  })

  test("a param of a mixed segment takes any decoded character, a line break too", () => {
    expect(routerOf("/:a-:b").match("/x%0A-y%0D%E2%80%A8")?.params).toEqual({ a: "x\n", b: "y\r\u2028" })
    expect(routerOf("/v:n?").match("/v%0A")?.params).toEqual({ n: "\n" })
  })
})

describe("server route syntax, escapes: false", () => {
  test("a backslash is text and an optional group is invalid", () => {
    expect(parsePattern("/a\\b", { escapes: false })).toEqual([{ kind: "static", text: "a\\b" }])
    expect(parsePattern("/x\\:id", { escapes: false })[0]).toEqual({ kind: "mixed", parts: ["x\\", { param: "id" }] })
    expect(parsePattern("/a\\", { escapes: false })).toEqual([{ kind: "static", text: "a\\" }])
    expect(() => parsePattern("/a-:b?", { escapes: false })).toThrow('unexpected "?"')
    expect(() => parsePattern("/:a?-docs", { escapes: false })).toThrow(InvalidPatternError)
    expect(parsePattern("/u/:id?", { escapes: false })[1]).toEqual({ kind: "optional", name: "id" })
  })

  test("a router with escapes: false matches a backslash literally", () => {
    const router = createRouter<string>({ escapes: false })
    router.insert("/a\\b", "x")
    expect(router.match("/a%5Cb")?.data).toBe("x")
    expect(() => router.insert("/a-:b?", "y")).toThrow(InvalidPatternError)
  })
})

describe("performance", () => {
  test("10 000 matches over 500 routes", () => {
    const router = createRouter<number>()
    const paths: string[] = []
    for (let i = 0; i < 100; i++) {
      router.insert(`/section${i}`, i)
      router.insert(`/section${i}/:id`, i)
      router.insert(`/section${i}/item-:a-:b`, i)
      router.insert(`/section${i}/files/**:path`, i)
      router.insert(`/section${i}/opt/:x?`, i)
      paths.push(
        `/section${i}`,
        `/section${i}/42`,
        `/section${i}/item-x-9`,
        `/section${i}/files/a/b/c`,
        `/section${i}/opt`,
      )
    }
    // The best of five runs measures the router, not a loaded neighbour.
    let best = Infinity
    for (let run = 0; run < 5; run++) {
      let hits = 0
      const start = performance.now()
      for (let i = 0; i < 10_000; i++) {
        if (router.match(paths[i % paths.length]!)) hits++
      }
      best = Math.min(best, performance.now() - start)
      expect(hits).toBe(10_000)
    }
    console.log(`router: 10000 matches over 500 routes took ${best.toFixed(2)} ms (best of 5)`)
    // real clock: the speed of match over 500 routes is the behaviour under test; the bound is over ten times the best run
    expect(best).toBeLessThan(50)
  })

  test("a mixed segment of three params takes time linear in a long segment that does not match", () => {
    const router = routerOf("/:a-:b-:c.html", "/:a-:b-:c")
    const segment = "a-".repeat(10_000)
    const start = performance.now()
    expect(router.match(`/${segment}x.htm`)?.data).toBe("/:a-:b-:c")
    expect(router.match(`/${segment}x.html`)?.params).toEqual({ a: "a", b: "a", c: `${"a-".repeat(9_998)}x` })
    expect(router.match(`/${segment}%0A`)?.params).toEqual({ a: "a", b: "a", c: `${"a-".repeat(9_998)}\n` })
    // real clock: linear time over a long segment is the behaviour under test; a backtracking match would not finish in the bound
    expect(performance.now() - start).toBeLessThan(500)
  })
})

describe("param matchers", () => {
  const integer = (value: string) => /^\d+$/.test(value)
  const letters = (value: string) => /^[a-z]+$/.test(value)

  test("a false matcher falls through to the next ranked route", () => {
    const router = createRouter<string>()
    router.insert("/items/:slug", "items/[slug]")
    router.insert("/items/:id", "items/[id=integer]", { matchers: { id: integer } })
    expect(router.match("/items/12")).toEqual({ data: "items/[id=integer]", params: { id: "12" } })
    expect(router.match("/items/abc")).toEqual({ data: "items/[slug]", params: { slug: "abc" } })
  })

  test("a param with a matcher ranks before the plain one whatever the insert order", () => {
    const a = createRouter<string>()
    a.insert("/n/:id", "plain")
    a.insert("/n/:id", "matched", { matchers: { id: integer } })
    expect(a.match("/n/5")?.data).toBe("matched")
    const b = createRouter<string>()
    b.insert("/n/:id", "matched", { matchers: { id: integer } })
    b.insert("/n/:id", "plain")
    expect(b.match("/n/5")?.data).toBe("matched")
  })

  test("two matchers at one place are tried in insert order", () => {
    const router = createRouter<string>()
    router.insert("/x/:a", "letters", { matchers: { a: letters } })
    router.insert("/x/:b", "integer", { matchers: { b: integer } })
    expect(router.match("/x/7")?.data).toBe("integer")
    expect(router.match("/x/q")?.data).toBe("letters")
    expect(router.match("/x/Q7")).toBeUndefined()
  })

  test("backtracks past a matched param whose branch dead-ends", () => {
    const router = createRouter<string>()
    router.insert("/u/:id/posts", "posts", { matchers: { id: integer } })
    router.insert("/u/:name/about", "about")
    expect(router.match("/u/9/about")?.data).toBe("about")
    expect(router.match("/u/9/posts")?.data).toBe("posts")
    expect(router.match("/u/bob/posts")).toBeUndefined()
  })

  test("the matcher gets the decoded value", () => {
    const seen: string[] = []
    const router = createRouter<string>()
    router.insert("/d/:v", "d", {
      matchers: {
        v: (value) => {
          seen.push(value)
          return true
        },
      },
    })
    router.match("/d/caf%C3%A9")
    expect(seen).toEqual(["café"])
  })

  test("optional param: a value is checked, an absent one calls nothing", () => {
    const calls: string[] = []
    const router = createRouter<string>()
    router.insert("/o/:id?", "o", {
      matchers: {
        id: (value) => {
          calls.push(value)
          return integer(value)
        },
      },
    })
    expect(router.match("/o")?.params).toEqual({})
    expect(calls).toEqual([])
    expect(router.match("/o/4")?.params).toEqual({ id: "4" })
    expect(router.match("/o/x")).toBeUndefined()
  })

  test("catch-all: the matcher gets the segments joined by a slash", () => {
    const router = createRouter<string>()
    router.insert("/f/**:path", "files", { matchers: { path: (value) => value.endsWith(".png") } })
    router.insert("/f/**:path", "any")
    expect(router.match("/f/a/b.png")).toEqual({ data: "files", params: { path: ["a", "b.png"] } })
    expect(router.match("/f/a/b.txt")?.data).toBe("any")
  })

  test("optional catch-all: an empty rest calls nothing, a rest is checked", () => {
    const router = createRouter<string>()
    router.insert("/g/**:path?", "g", { matchers: { path: (value) => value.startsWith("a") } })
    expect(router.match("/g")?.params).toEqual({ path: [] })
    expect(router.match("/g/a/b")?.params).toEqual({ path: ["a", "b"] })
    expect(router.match("/g/b")).toBeUndefined()
  })

  test("a matcher inside a mixed segment", () => {
    const router = createRouter<string>()
    router.insert("/s/:a-:b", "plain")
    router.insert("/s/:a-:b", "matched", { matchers: { a: integer } })
    expect(router.match("/s/12-x")).toEqual({ data: "matched", params: { a: "12", b: "x" } })
    expect(router.match("/s/ab-x")?.data).toBe("plain")
  })

  test("the same matcher twice at one place is a duplicate, two different ones are not", () => {
    const router = createRouter<string>()
    router.insert("/d/:a", "one", { matchers: { a: integer } })
    expect(() => router.insert("/d/:b", "two", { matchers: { b: integer } })).toThrow(DuplicateRouteError)
    expect(() => router.insert("/d/:b", "three", { matchers: { b: letters } })).not.toThrow()
    router.insert("/d/**:p", "x", { matchers: { p: integer } })
    expect(() => router.insert("/d/**:q", "y", { matchers: { q: integer } })).toThrow(DuplicateRouteError)
  })

  test("a matcher that throws reaches the caller", () => {
    const router = createRouter<string>()
    router.insert("/t/:id", "t", {
      matchers: {
        id: () => {
          throw new TypeError("bad matcher")
        },
      },
    })
    expect(() => router.match("/t/1")).toThrow("bad matcher")
  })
})

describe("caseSensitive: false", () => {
  const folded = (...patterns: string[]) => {
    const router = createRouter<string>({ caseSensitive: false })
    for (const pattern of patterns) router.insert(pattern, pattern)
    return router
  }

  test("static and mixed text match in any case, params keep theirs, and the canonical path lower-cases only the static text", () => {
    const router = folded("/about", "/Blog/:slug", "/img-:name.png", "/:lang?-docs", "/files/**:rest")
    expect(router.match("/About")).toEqual({ data: "/about", params: {}, canonical: "/about" })
    expect(router.match("/about")).toEqual({ data: "/about", params: {} })
    expect(router.match("/BLOG/Hello-World")).toEqual({
      data: "/Blog/:slug",
      params: { slug: "Hello-World" },
      canonical: "/blog/Hello-World",
    })
    expect(router.match("/blog/Hello")).toEqual({ data: "/Blog/:slug", params: { slug: "Hello" } })
    expect(router.match("/IMG-Cat.PNG")).toEqual({
      data: "/img-:name.png",
      params: { name: "Cat" },
      canonical: "/img-Cat.png",
    })
    expect(router.match("/En-DOCS")).toEqual({ data: "/:lang?-docs", params: { lang: "En" }, canonical: "/En-docs" })
    expect(router.match("/Docs")).toEqual({ data: "/:lang?-docs", params: {}, canonical: "/docs" })
    expect(router.match("/Files/A/B")).toEqual({
      data: "/files/**:rest",
      params: { rest: ["A", "B"] },
      canonical: "/files/A/B",
    })
    expect(router.match("/About/")).toEqual({ data: "/about", params: {}, canonical: "/about/" })
  })

  test("a static segment that dead-ends leaves no folded text behind for the param that matches instead", () => {
    const router = folded("/a/b/c", "/a/:x/d")
    expect(router.match("/A/B/d")).toEqual({ data: "/a/:x/d", params: { x: "B" }, canonical: "/a/B/d" })
  })

  test("patterns that differ only in case are duplicates, and the default router stays case-sensitive", () => {
    expect(() => folded("/about", "/ABOUT")).toThrow(DuplicateRouteError)
    expect(routerOf("/about").match("/About")).toBeUndefined()
  })
})

test("list returns the routes in the order match tries them", () => {
  const router = createRouter<string>()
  for (const pattern of ["/**:rest", "/blog/:id", "/blog", "/about", "/"]) router.insert(pattern, pattern)
  expect(router.list().map((entry) => entry.pattern)).toEqual(["/", "/blog", "/blog/:id", "/about", "/**:rest"])
})

test("list puts a static route before the wildcard that match would not pick for it", () => {
  const router = createRouter<string>({ escapes: false })
  router.insert("/api/**:rest", "wild")
  router.insert("/api/ping", "ping")
  expect(router.match("/api/ping")?.data).toBe("ping")
  expect(router.list().map((entry) => entry.data)).toEqual(["ping", "wild"])
})

describe("an optional param before other segments of a page path", () => {
  test("expandOptional gives the pattern with the segment and the one without it, and any other path as it is", () => {
    expect(expandOptional("/:lang?/about")).toEqual(["/:lang/about", "/about"])
    expect(expandOptional("/shop/:lang?/:id?")).toEqual(["/shop/:lang/:id?", "/shop/:id?"])
    expect(expandOptional("/:lang?/**:path?")).toEqual(["/:lang/**:path?", "/**:path?"])
    for (const path of ["/", "/about", "/users/:id?", "/users/:id?/", "/:lang?-docs/intro", "/\\:lang?/x"])
      expect(expandOptional(path)).toEqual([path])
  })

  test("the two patterns match the URLs with and without the segment, and the param is absent without it", () => {
    const router = routerOf(...expandOptional("/:lang?/about"), "/shop/about")
    expect(router.match("/about")).toEqual({ data: "/about", params: {} })
    expect(router.match("/tr/about")).toEqual({ data: "/:lang/about", params: { lang: "tr" } })
    expect(router.match("/shop/about")).toEqual({ data: "/shop/about", params: {} })
    expect(router.match("/tr")).toBeUndefined()
  })

  test("parsePagePath keeps the param optional; parsePattern still refuses the path", () => {
    expect(parsePagePath("/:lang?/about")).toEqual([
      { kind: "optional", name: "lang" },
      { kind: "static", text: "about" },
    ])
    expect(parsePagePath("/blog/:slug")).toEqual(parsePattern("/blog/:slug"))
    expect(() => parsePattern("/:lang?/about")).toThrow(InvalidPatternError)
  })
})
