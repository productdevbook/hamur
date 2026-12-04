import type { Load, LoadHead } from "hamur/app"

export const load = (({ params }) => ({ title: `Post ${params.slug}` })) satisfies Load

export const head = (({ data }) => ({ title: data.title })) satisfies LoadHead<typeof load>
