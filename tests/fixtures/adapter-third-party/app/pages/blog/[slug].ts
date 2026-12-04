import type { DomProps } from "../../../adapter/render.ts"

export default function Post({ data }: DomProps): string {
  return `<main><h1>Post: ${(data as { post: string }).post}</h1></main>`
}
