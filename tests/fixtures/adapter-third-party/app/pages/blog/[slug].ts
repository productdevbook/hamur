import { loadBlogSlug } from "#server"
import { param, read, type DataOf } from "hamur/app"
import type { DomProps } from "../../../adapter/render.ts"

export const reads = { blog: read(loadBlogSlug, { slug: param("slug") }) }

export default function Post({ data }: DomProps): string {
  return `<main><h1>Post: ${(data as DataOf<typeof reads>).blog.post}</h1></main>`
}
