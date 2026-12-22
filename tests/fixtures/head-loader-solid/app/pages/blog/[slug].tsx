import { Link, param, read, useData, useHead, useServerSeoMeta } from "@hamur/adapter-solid"

function readPost({ slug }: { slug: string }) {
  return { title: `Post ${slug}` }
}

export const reads = { post: read(readPost, { slug: param("slug") }) }

export default function Post() {
  const data = useData(reads)
  useHead(() => ({ title: data().post.title }))
  useServerSeoMeta(() => ({ ogTitle: `srv-og-${data().post.title}` }))
  return (
    <main>
      <h1>{data().post.title}</h1>
      <Link to="/blog/a">Post a</Link>
      <Link to="/blog/b">Post b</Link>
    </main>
  )
}
