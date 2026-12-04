import type { Load, LoadHead } from "hamur/app"

export const load = (({ params }) => ({
  title: params.slug === "my-post" ? "My Post" : `Post ${params.slug}`,
})) satisfies Load

export const head = (({ data }) => ({ title: data.title })) satisfies LoadHead<typeof load>
