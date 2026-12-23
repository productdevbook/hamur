import { defineModule, useDevChannel } from "hamur/kit"
import type {} from "../shared/dev-events.d.ts"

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
