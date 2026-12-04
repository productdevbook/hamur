import { definePlugin } from "hamur/app"

const sent: string[] = []
const track = (event: string) => void sent.push(event)

export default definePlugin({
  name: "analytics",
  order: -10,
  parallel: true,
  dependsOn: ["consent"],
  hooks: { "page:finish": (route) => track(`view ${route.path}`) },
  async setup() {
    await fetch("/tracker.js")
    return { provide: { track } }
  },
})
