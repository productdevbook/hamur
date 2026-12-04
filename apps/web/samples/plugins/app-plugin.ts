import { definePlugin } from "hamur/app"

export default definePlugin((app) => {
  app.hooks.hook("page:finish", (route) => {
    console.log(`rendered ${route.path}`)
  })
  return { provide: { track: (event: string) => console.log(`track ${event}`) } }
})
