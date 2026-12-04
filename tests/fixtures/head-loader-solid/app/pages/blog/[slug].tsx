import { Link, useData, useServerSeoMeta } from "@hamur/adapter-solid"

export default function Post() {
  const data = useData<{ title: string }>()
  useServerSeoMeta(() => ({ ogTitle: `srv-og-${data().title}` }))
  return (
    <main>
      <h1>{data().title}</h1>
      <Link to="/blog/a">Post a</Link>
      <Link to="/blog/b">Post b</Link>
    </main>
  )
}
