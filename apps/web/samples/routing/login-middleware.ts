import { defineRouteMiddleware, redirect } from "hamur/app"

export default defineRouteMiddleware(
  (to, from, { state }) => {
    if (!state.get("user")) return redirect(`/login?next=${encodeURIComponent(to.fullPath)}`)
  },
  { readsWait: false },
)
