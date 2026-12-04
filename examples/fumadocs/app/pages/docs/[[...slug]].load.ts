import { getPage } from "#server"
import type { Route } from "./+types/[[...slug]]"

export const load = (({ params }) => getPage({ slug: params.slug ?? [] })) satisfies Route.Load
