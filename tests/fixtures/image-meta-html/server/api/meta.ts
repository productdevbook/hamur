import { defineHandler } from "hamur/server"
import hero from "../../app/hero.png?meta"

export const apiMeta = defineHandler({
  route: "/api/meta",
  method: "*",
  raw: true,
  handler() {
    return hero
  },
})
