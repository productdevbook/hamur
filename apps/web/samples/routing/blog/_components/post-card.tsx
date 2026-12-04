import { Link } from "@hamur/adapter-react"

export function PostCard({ slug, title }: { slug: string; title: string }) {
  return (
    <article>
      <h2>{title}</h2>
      <Link to={`/blog/${slug}`}>Read</Link>
    </article>
  )
}
