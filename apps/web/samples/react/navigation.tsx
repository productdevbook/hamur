import { Link, useRouter } from "@hamur/adapter-react"

export default function Menu() {
  const router = useRouter()
  return (
    <nav>
      <Link to="/blog" prefetchOn="visibility">
        Blog
      </Link>
      <Link to="/pricing" prefetch={false}>
        Pricing
      </Link>
      <button type="button" onClick={() => router.navigate("/login", { replace: true })}>
        Sign in
      </button>
    </nav>
  )
}
