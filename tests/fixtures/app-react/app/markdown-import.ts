import post, { ast, frontmatter, headings, html } from "./content/post.md"

export const title: string | undefined = post.title
export const tags: unknown = frontmatter.tags
export const first: string | undefined = headings[0]?.id
export const rendered: string = html
export const same: boolean = post.html === html && post.ast === ast
