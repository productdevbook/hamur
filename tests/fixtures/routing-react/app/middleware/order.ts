import { defineRouteMiddleware } from "hamur/app"

export const trail: string[] = []

export const c = defineRouteMiddleware(() => {
  trail.length = 0
  trail.push("c")
})
export const a = defineRouteMiddleware(() => {
  trail.push("a")
})
export const b = defineRouteMiddleware(() => {
  trail.push("b")
})
