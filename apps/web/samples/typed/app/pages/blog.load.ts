import type { Route } from "./+types/blog"

export const load = (() => ({ section: "Posts", updatedAt: new Date("2026-01-01") })) satisfies Route.Load
