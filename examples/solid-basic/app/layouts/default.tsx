import type { JSX } from "@solidjs/web"
import { Link, useHead } from "@hamur/adapter-solid"

export default function DefaultLayout(props: { children?: JSX.Element }) {
  useHead({ htmlAttrs: { lang: "en" } })
  return (
    <div>
      <header>
        <nav>
          <Link to="/">Home</Link> <Link to="/about">About</Link> <Link to="/blog/hello">Blog</Link>
        </nav>
      </header>
      {props.children}
    </div>
  )
}
