import { addRouteMiddleware, definePlugin } from "hamur/app"

export default definePlugin((app) => {
  const visited: string[] = []
  addRouteMiddleware(
    (to) => {
      visited.push(to.path)
    },
    { app },
  )
})
