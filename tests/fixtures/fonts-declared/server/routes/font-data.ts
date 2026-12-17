import { fonts, getFontData } from "@hamur/fonts/server"
import { defineHandler } from "hamur/server"

export const fontData = defineHandler({
  route: "/api/font-data",
  method: "GET",
  raw: true,
  handler() {
    let message = ""
    try {
      getFontData("Brand")
    } catch (error) {
      message = (error as Error).message
    }
    return { families: Object.keys(fonts), message }
  },
})
