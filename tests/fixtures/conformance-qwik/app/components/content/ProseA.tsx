import { Slot, component$ } from "@qwik.dev/core"
import { Link } from "@hamur/adapter-qwik"

export default component$((props: { href?: string }) => {
  const href = props.href ?? "#"
  return href.startsWith("/") ? (
    <Link to={href} data-prose-a="">
      <Slot />
    </Link>
  ) : (
    <a href={href} data-prose-a="">
      <Slot />
    </a>
  )
})
