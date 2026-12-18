import { describe, expect, test } from "bun:test"
import { cacheTagProblem, cdnTagValue, implicitTags } from "./cache-tag.ts"

test("a tenant's CDN tag is reserved: a cache cannot set it and revalidateTag takes it", () => {
  expect(cacheTagProblem("hamur:tenant:a", false)).toContain(
    'cache tag "hamur:tenant:a" uses the reserved prefix "hamur:tenant:"; revalidateTag("hamur:tenant:a") reaches it',
  )
  expect(cacheTagProblem("hamur:tenant:a", true)).toBeUndefined()
})

describe("cdnTagValue", () => {
  test("explicit tags come first, then path:, route: and the layout: tags from the deepest, comma-separated", () => {
    const tags = [...implicitTags("/blog/a", { route: "blog-slug", layouts: true }), "posts", "author-2"]
    expect(cdnTagValue(tags, "netlify")).toEqual({
      value: "posts,author-2,path:/blog/a,route:blog-slug,layout:/blog/a,layout:/blog,layout:/",
      cut: 0,
    })
  })

  test("a tag named twice is sent once, and no tags give an empty value", () => {
    expect(cdnTagValue(["posts", "posts"], "cloudflare").value).toBe("posts")
    expect(cdnTagValue([], "vercel")).toEqual({ value: "", cut: 0 })
  })

  test("vercel takes 128 tags and netlify 500; the rest is cut from the end", () => {
    const tags = Array.from({ length: 131 }, (_, i) => `t${i}`)
    const vercel = cdnTagValue([...tags, "path:/x"], "vercel")
    expect(vercel.value.split(",")).toEqual(tags.slice(0, 128))
    expect([vercel.cut, vercel.limit]).toEqual([4, "128"])
    const many = Array.from({ length: 502 }, (_, i) => `t${i}`)
    const netlify = cdnTagValue(many, "netlify")
    expect(netlify.value.split(",")).toHaveLength(500)
    expect([netlify.cut, netlify.limit]).toEqual([2, "500"])
  })

  test("a host without a limit gets every tag", () => {
    const tags = Array.from({ length: 600 }, (_, i) => `t${i}`)
    expect(cdnTagValue(tags, "bun")).toEqual({ value: tags.join(","), cut: 0 })
    expect(cdnTagValue(tags, "cloudflare")).toEqual({ value: tags.join(","), cut: 0 })
  })
})
