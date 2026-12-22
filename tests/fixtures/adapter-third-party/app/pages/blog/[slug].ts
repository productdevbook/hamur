import { loadBlogSlug } from "#server"
import { param, read } from "hamur/app"
import type { DomProps } from "../../../adapter/render.ts"

export const reads = { blogSlug: read(loadBlogSlug, { slug: param("slug") }) }

export default function Post({ data }: DomProps): string {
  const { blogSlug } = data as { blogSlug: { post: string } }
  return `<main><h1>Post: ${blogSlug.post}</h1></main>`
}
