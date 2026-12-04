import { getFontData } from "@hamur/fonts/server"
import { defineHandler } from "hamur/server"

export const ogFont = defineHandler({
  route: "/api/og-font",
  method: "GET",
  raw: true,
  handler() {
    const [regular] = getFontData("Inter")
    return { src: regular?.src, weight: regular?.weight }
  },
})
