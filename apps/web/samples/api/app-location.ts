import { locationHref } from "hamur/adapter"
import type { RouteLocation } from "hamur/app"

const routes = [{ name: "blog-slug", path: "/blog/:slug", children: [] }]
const to: RouteLocation = { name: "blog-slug", params: { slug: "hello world" }, query: { ref: "home" }, hash: "top" }

export const href = locationHref(routes, to, "/shop/")
