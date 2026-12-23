import { Link } from "@hamur/adapter-preact"

export const meta = { layout: false }

export default function Links() {
  return (
    <main>
      <h1>Links</h1>
      <Link to="/posts/late">Post</Link>
      <Link to="/archive/2026?page=2">Archive</Link>
    </main>
  )
}
