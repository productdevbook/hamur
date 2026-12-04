import type { Route } from "./+types/[slug]"

export const load = (({ params }) => ({
  title: `Post ${params.slug}`,
  loadedAt: new Date().toISOString(),
})) satisfies Route.Load
