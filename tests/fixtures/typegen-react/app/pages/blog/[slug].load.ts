import type { LoadHead } from "hamur/app"
import { loadBlogSlug } from "#server"
import type { Route } from "./+types/[slug]"

export const load = (({ params, query }) => loadBlogSlug({ params, query })) satisfies Route.Load

export const head = (({ data, params }) => {
  const slug: string = params.slug
  // @ts-expect-error the load does not return `nope`
  data.nope
  return { title: `${data.slug} ${data.words} ${slug}` }
}) satisfies LoadHead<typeof load>
