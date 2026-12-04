import { defineModule, useDevChannel } from "hamur/kit"

declare module "hamur" {
  interface HamurDevEvents {
    "notes:update": { file: string }
    "content:ping": { at: number }
    "content:pong": { at: number }
  }
}

export default defineModule({
  meta: { name: "content" },
  setup() {
    const channel = useDevChannel()
    channel.on("content:ping", (data, client) => client.send("content:pong", { at: data.at }))
  },
  hooks: {
    "dev:change": (change) => {
      if (change.relative.startsWith("content/")) useDevChannel().send("notes:update", { file: change.relative })
    },
  },
})
