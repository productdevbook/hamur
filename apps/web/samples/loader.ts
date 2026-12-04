import type { Load } from "hamur/app"

export const load = (({ params }) => ({ title: `Post ${params.slug}` })) satisfies Load
