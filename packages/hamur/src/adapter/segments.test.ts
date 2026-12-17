import { describe, expect, spyOn, test } from "bun:test"
import { layoutSegments } from "./segments.ts"
import { APP_ROOT_ID } from "./types.ts"

const match = (name: string, path: string) => ({ name, path, meta: {} })
const blog = { path: "/blog/hello", matched: [match("blog", "/blog"), match("blog-slug", "/blog/:slug")] }

describe("layoutSegments", () => {
  test("the app root, a layout and a template see the segments below them", () => {
    expect(layoutSegments(blog, APP_ROOT_ID)).toEqual(["blog", "hello"])
    expect(layoutSegments(blog, "layout:default")).toEqual(["blog", "hello"])
    expect(layoutSegments(blog, "template:/")).toEqual(["blog", "hello"])
    expect(layoutSegments(blog, "template:/blog")).toEqual(["hello"])
  })

  test("a page sees the segments below its own pattern", () => {
    expect(layoutSegments(blog, "blog")).toEqual(["hello"])
    expect(layoutSegments(blog, "blog-slug")).toEqual([])
  })

  test("an optional param before other segments counts only when the URL has it", () => {
    const matched = [
      match("lang", "/:lang?"),
      match("lang-shop", "/:lang?/shop"),
      match("lang-shop-id", "/:lang?/shop/:id"),
    ]
    const plain = { path: "/shop/7", params: { id: "7" }, matched }
    expect(["lang", "lang-shop", "template:/[[lang]]/shop"].map((id) => layoutSegments(plain, id))).toEqual([
      ["shop", "7"],
      ["7"],
      ["7"],
    ])
    const turkish = { path: "/tr/shop/7", params: { lang: "tr", id: "7" }, matched }
    expect(["lang", "lang-shop", "template:/[[lang=locale]]/shop"].map((id) => layoutSegments(turkish, id))).toEqual([
      ["shop", "7"],
      ["7"],
      ["7"],
    ])
  })

  test("an error entry belongs to the level of its route", () => {
    expect(layoutSegments(blog, "blog:error")).toEqual(["hello"])
    expect(layoutSegments(blog, "layout:default")).toEqual(["blog", "hello"])
  })

  test("with a slot the segments are those of the path the slot matched below its owner, whatever the page's path is now", () => {
    const route = {
      path: "/dash/settings",
      matched: [match("dash", "/dash"), match("dash-settings", "/dash/settings")],
    }
    const team = {
      match: {
        path: "/dash/members/7",
        params: { id: "7" },
        matched: [
          match("dash", "/dash"),
          match("dash@team-(list)", "/dash"),
          match("dash@team-members-id", "/dash/members/:id"),
        ],
      },
    }
    expect(layoutSegments(route, "dash", "team", { team })).toEqual(["(list)", "members", "7"])
    expect(layoutSegments(route, "dash", undefined, { team })).toEqual(["settings"])
  })

  test("with an intercepting slot they are the whole path of the intercepted page", () => {
    const route = { path: "/feed", matched: [match("feed", "/feed")] }
    const modal = { route: { path: "/photo/7", matched: [match("feed@modal-photo-id", "/photo/:id")] } }
    expect(layoutSegments(route, "feed", "modal", { modal })).toEqual(["photo", "7"])
  })

  test("a slot that shows its default has none, as a name without a slot has, which dev warns about once", () => {
    const warn = spyOn(console, "warn").mockImplementation(() => {})
    try {
      expect(layoutSegments(blog, "blog", "team", { team: {} }, true)).toEqual([])
      expect(warn).not.toHaveBeenCalled()
      for (const outlets of [undefined, null, {}]) {
        expect(layoutSegments(blog, "blog", "constructor", outlets, true)).toEqual([])
      }
      expect(warn.mock.calls).toEqual([['Outlet name "constructor" has no slot in blog']])
      expect(layoutSegments(blog, "blog", "other", {}, false)).toEqual([])
      expect(warn).toHaveBeenCalledTimes(1)
    } finally {
      warn.mockRestore()
    }
  })

  test("the root path has no segments and no entry has none", () => {
    expect(layoutSegments({ path: "/", matched: [] }, "layout:default")).toEqual([])
    expect(layoutSegments(blog, null)).toEqual([])
    expect(layoutSegments(blog, undefined)).toEqual([])
  })

  test("a pathless group below the level is reported as (group) where it sits", () => {
    const route = { path: "/users/7", matched: [match("admin-(tools)", "/"), match("users-id", "/users/:id")] }
    expect(layoutSegments(route, "layout:default")).toEqual(["(tools)", "users", "7"])
    expect(layoutSegments(route, "admin-(tools)")).toEqual(["users", "7"])
    expect(layoutSegments(route, "users-id")).toEqual([])
    const nested = {
      path: "/users/7",
      matched: [match("users", "/users"), match("users-(tools)", "/users"), match("users-id", "/users/:id")],
    }
    expect(layoutSegments(nested, "users")).toEqual(["(tools)", "7"])
  })
})
