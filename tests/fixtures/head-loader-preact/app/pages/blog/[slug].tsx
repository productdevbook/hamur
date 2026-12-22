import { Link, param, read, useData, useHead, useServerSeoMeta } from "@hamur/adapter-preact"

function readPost({ slug }: { slug: string }) {
  return { title: `Post ${slug}` }
}

export const reads = { post: read(readPost, { slug: param("slug") }) }

export default function Post() {
  const { post } = useData(reads)
  useHead({ title: post.title })
  useServerSeoMeta({ ogTitle: `srv-og-${post.title}` })
  return (
    <main>
      <h1>{post.title}</h1>
      <Link to="/blog/a">Post a</Link>
      <Link to="/blog/b">Post b</Link>
    </main>
  )
}
