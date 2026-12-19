import { useMedia } from "@hamur/cms/server"
import { queryCollection } from "@hamur/content/server"
import { defineHandler } from "hamur/server"

const idOf = (value: unknown) => (typeof value === "string" ? value : null)

export const covers = defineHandler({
  route: "/api/covers",
  method: "GET",
  handler: async (_, { event }) => {
    const events = await queryCollection(event, "events").limit(20).all()
    return Promise.all(events.map(async ({ id, cover }) => ({ id, cover: await useMedia(event, idOf(cover)) })))
  },
})
