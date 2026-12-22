import { Link, param, read, useData, useHead, useServerSeoMeta } from "@hamur/adapter-html"

function readPost({ slug }: { slug: string }) {
  return { title: `Post ${slug}` }
}

export const reads = { post: read(readPost, { slug: param("slug") }) }

export default function Post(): string {
  const { post } = useData(reads)
  useHead({ title: post.title })
  useServerSeoMeta({ ogTitle: `srv-og-${post.title}` })
  return `<main><h1>${post.title}</h1>${Link({ to: "/blog/a", children: "Post a" })}${Link({ to: "/blog/b", children: "Post b" })}</main>`
}
