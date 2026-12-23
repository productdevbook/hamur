import { isRedirect, redirect, type HamurRedirect } from "hamur/app"
import { defineHandler, std } from "hamur/server"

export const getEntry = defineHandler({
  method: "GET",
  input: std.object({ slug: std.string() }),
  handler({ slug }) {
    if (slug === "old") throw redirect("/blog/new", 301)
    if (slug === "moved") throw redirect({ name: "blog-slug", params: { slug: "new" } })
    if (slug === "docs") throw redirect("https://docs.example.com/", { external: true })
    return { slug }
  },
})

export const target = (value: unknown): HamurRedirect | undefined => (isRedirect(value) ? value : undefined)
