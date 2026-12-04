import { Link, Outlet, onAfterNavigate, onBeforeNavigate, onNavigate } from "@hamur/adapter-preact"
import type { Navigation } from "@hamur/adapter-preact"

const log = (kind: string) => (navigation: Navigation) => {
  const target = window as { __navLog?: string[]; __navCancel?: boolean }
  ;(target.__navLog ??= []).push(`${kind}:${navigation.type}`)
  if (kind === "before" && target.__navCancel) navigation.cancel()
}

export default function NavHooks() {
  onBeforeNavigate(log("before"))
  onNavigate(log("navigate"))
  onAfterNavigate(log("after"))
  return (
    <section>
      <h1>Hooks</h1>
      <p>
        <Link to="/navhooks">Hooks home</Link>
      </p>
      <p>
        <Link to="/navhooks/b">Hooks B</Link>
      </p>
      <Outlet />
    </section>
  )
}
