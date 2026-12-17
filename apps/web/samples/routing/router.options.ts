import { defineRouterOptions } from "hamur/app"

export default defineRouterOptions({
  scrollBehavior(to, from, saved) {
    if (saved) return { type: "position", x: saved.x, y: saved.y }
    if (to.hash) return { type: "hash", id: to.hash.slice(1) }
    return to.path === from.path ? { type: "none" } : { type: "top", behavior: "smooth" }
  },
})
