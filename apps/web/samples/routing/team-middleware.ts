import { defineRouteMiddleware, refreshData } from "hamur/app"

export default defineRouteMiddleware(
  async (to, from, { state }) => {
    if (import.meta.server || to.params.team === state.get("team")) return
    await fetch(`/api/teams/${to.params.team}/enter`, { method: "POST" })
    state.set("team", to.params.team)
    void refreshData()
  },
  { readsWait: false },
)
