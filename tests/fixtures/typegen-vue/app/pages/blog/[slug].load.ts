import { loadBlogSlug } from "#server"
import type { Route } from "./+types/[slug]"

export const load = (({ params, query }) => loadBlogSlug({ params, query })) satisfies Route.Load
