import { Link } from "@hamur/adapter-solid"

export const meta = { layout: false }

export default function Links() {
  return (
    <main>
      <h1>Links</h1>
      <Link to="/posts/late">Post</Link>
    </main>
  )
}
