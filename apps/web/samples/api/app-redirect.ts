import { isRedirect, redirect } from "hamur/app"
import type { Load, HamurRedirect } from "hamur/app"

export const load = (({ params }) => {
  if (params.slug === "old") return redirect("/blog/new", 301)
  if (params.slug === "moved") return redirect({ name: "blog-slug", params: { slug: "new" } })
  if (params.slug === "docs") return redirect("https://docs.example.com/", { external: true })
  return { slug: params.slug }
}) satisfies Load

export const target = (value: unknown): HamurRedirect | undefined => (isRedirect(value) ? value : undefined)
