import { Link, transitionName, useRouter } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"

export const meta = { viewTransition: { types: ["card"] } } satisfies PageMeta

export default function Shop() {
  const router = useRouter()
  return (
    <ul>
      <li>
        <img src="/lamp.jpg" alt="Lamp" {...transitionName("product-lamp")} />
        <Link to="/shop/lamp" viewTransition>
          Lamp
        </Link>
        <Link to="/shop/lamp/specs" viewTransition={{ types: ["slide"] }}>
          Specs
        </Link>
        <Link to="/cart" viewTransition={false}>
          Cart
        </Link>
        <button type="button" onClick={() => router.navigate("/shop/lamp", { viewTransition: { types: ["card"] } })}>
          Open
        </button>
      </li>
    </ul>
  )
}
