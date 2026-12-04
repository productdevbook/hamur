import { describe, expect, test } from "bun:test"
import { AI_BOTS } from "./robots/ai-bots.ts"
import { NOINDEX_BODY, robotsBody, rulePath, type BodyInput } from "./robots/body.ts"
import { DEFAULT_GROUPS, resolveRobots, type ResolvedRobots } from "./robots/options.ts"

const defaults: ResolvedRobots = { groups: DEFAULT_GROUPS, blockAiBots: false, fromRules: true }
const body = (patch: Partial<BodyInput> = {}) =>
  robotsBody({ robots: defaults, noindex: [], baseURL: "/", prefixes: [], ...patch })

describe("robotsBody", () => {
  test("the default is one group that allows everything", () => {
    expect(body()).toBe("User-agent: *\nAllow: /\n")
  })

  test("a group writes every line kind in order, one blank line between groups", () => {
    const robots: ResolvedRobots = {
      ...defaults,
      groups: [
        { userAgent: ["Googlebot", "Bingbot"], allow: ["/public/"], disallow: ["/drafts/", "/*.pdf$"], crawlDelay: 10 },
        { userAgent: "*", disallow: ["/tmp/"] },
      ],
    }
    expect(body({ robots })).toBe(
      "User-agent: Googlebot\nUser-agent: Bingbot\nAllow: /public/\nDisallow: /drafts/\nDisallow: /*.pdf$\nCrawl-delay: 10\n\nUser-agent: *\nDisallow: /tmp/\n",
    )
  })

  test("noindex rules /admin/**, /admin and /blog/*/edit give the three line forms", () => {
    expect(body({ noindex: ["/admin/**", "/admin", "/blog/*/edit"] })).toBe(
      "User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /admin$\nDisallow: /blog/*/edit$\n",
    )
    expect(rulePath("/admin/*", "")).toBe("/admin/")
    expect(rulePath("/**", "")).toBe("/")
    expect(rulePath("/u/:id/settings", "")).toBe("/u/*/settings$")
  })

  test("a rule line is added to every configured group once, after the group's own", () => {
    const robots: ResolvedRobots = {
      ...defaults,
      groups: [{ userAgent: "a", disallow: ["/admin/"] }, { userAgent: "b" }],
    }
    expect(body({ robots, noindex: ["/admin/**"] })).toBe(
      "User-agent: a\nDisallow: /admin/\n\nUser-agent: b\nDisallow: /admin/\n",
    )
  })

  test("fromRules false adds no rule line", () => {
    expect(body({ robots: { ...defaults, fromRules: false }, noindex: ["/admin/**"] })).toBe(
      "User-agent: *\nAllow: /\n",
    )
  })

  test("app.baseURL prefixes the rule lines", () => {
    expect(body({ baseURL: "/docs/", noindex: ["/admin/**"] })).toBe(
      "User-agent: *\nAllow: /\nDisallow: /docs/admin/\n",
    )
  })

  test("the locale-prefixed copies of each pattern follow it", () => {
    expect(body({ noindex: ["/admin/**", "/"], prefixes: ["fr", "ar"] })).toBe(
      "User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /fr/admin/\nDisallow: /ar/admin/\nDisallow: /$\nDisallow: /fr$\nDisallow: /ar$\n",
    )
  })

  test("blockAiBots adds one Disallow: / group per name of the list", () => {
    const text = body({ robots: { ...defaults, blockAiBots: true } })
    expect(AI_BOTS).toContain("GPTBot")
    expect(AI_BOTS).toContain("ClaudeBot")
    expect(AI_BOTS).toContain("CCBot")
    expect(AI_BOTS).toContain("Google-Extended")
    expect(text.startsWith("User-agent: *\nAllow: /\n\n")).toBe(true)
    for (const bot of AI_BOTS) expect(text).toContain(`\n\nUser-agent: ${bot}\nDisallow: /`)
    expect(text.match(/Disallow: \/$/gm)).toHaveLength(AI_BOTS.length)
  })

  test("a rule line is not added to an AI crawler's group", () => {
    const text = body({ robots: { ...defaults, blockAiBots: true }, noindex: ["/admin/**"] })
    expect(text).not.toContain("User-agent: GPTBot\nDisallow: /\nDisallow: /admin/")
  })

  test("the non-indexable answer is User-agent: * and Disallow: /", () => {
    expect(NOINDEX_BODY).toBe("User-agent: *\nDisallow: /\n")
  })
})

describe("resolveRobots", () => {
  test("undefined and true give the defaults, false gives none", () => {
    expect(resolveRobots(undefined)).toEqual(defaults)
    expect(resolveRobots(true)).toEqual(defaults)
    expect(resolveRobots({})).toEqual(defaults)
    expect(resolveRobots(false)).toBeUndefined()
  })

  test("groups replace the default group and the flags are read", () => {
    const groups = [{ userAgent: "*", disallow: ["/x/"] }]
    expect(resolveRobots({ groups, blockAiBots: true, fromRules: false })).toEqual({
      groups,
      blockAiBots: true,
      fromRules: false,
    })
  })

  const fails = (input: unknown, message: string) => expect(() => resolveRobots(input)).toThrow(message)

  test("each load error", () => {
    fails("yes", 'seo.robots must be a boolean or an object (got "yes")')
    fails({ sitemap: true }, "seo.robots.sitemap is not an option")
    fails({ blockAiBots: "yes" }, 'seo.robots.blockAiBots must be a boolean (got "yes")')
    fails(
      { groups: [{ userAgent: "" }] },
      'seo.robots.groups[0].userAgent must be a non-empty string or an array of them (got "")',
    )
    fails(
      { groups: [{ userAgent: "*", disallow: ["/a/", "admin"] }] },
      'seo.robots.groups[0].disallow[1] "admin" must be a path starting with "/" or "*"',
    )
    fails(
      { groups: [{ userAgent: "*", allow: ["/a\nDisallow: /"] }] },
      "seo.robots.groups[0].allow[0] cannot contain a line break",
    )
    fails(
      { groups: [{ userAgent: "*", crawlDelay: 0 }] },
      "seo.robots.groups[0].crawlDelay must be a positive number (got 0)",
    )
    fails({ groups: [{ userAgent: "*", nope: 1 }] }, "seo.robots.groups[0].nope is not an option")
    fails(
      { groups: [{ userAgent: "*", disallow: "/a/" }] },
      'seo.robots.groups[0].disallow must be an array of paths (got "/a/")',
    )
  })
})
