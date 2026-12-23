import { Link, param, read, useData, useHead } from "@hamur/adapter-html"

function readPost({ slug }: { slug: string }) {
  return { title: slug === "my-post" ? "My Post" : `Post ${slug}` }
}

export const reads = { post: read(readPost, { slug: param("slug") }) }

export default function Post(): string {
  const { post } = useData(reads)
  useHead({ title: post.title })
  return `<main><h1>${post.title}</h1>${Link({ to: "/blog/other?utm=x", children: "Other" })}</main>`
}
