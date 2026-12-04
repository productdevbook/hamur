import type { Load } from "hamur/app"

export const load = (({ params }) => ({
  title: `Post ${params.slug}`,
  marker: "blog-loader-marker-530",
})) satisfies Load
