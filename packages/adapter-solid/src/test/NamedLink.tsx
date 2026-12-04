import { Link } from "../index.ts"

export default function NamedLink() {
  return <Link to={{ name: "blog-slug", params: { slug: "x" } }}>Post</Link>
}
