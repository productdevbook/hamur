import { fonts, getFontData } from "@hamur/fonts/server"
import { defineHandler } from "hamur/server"

export const fontData = defineHandler({
  route: "/api/font-data",
  method: "GET",
  raw: true,
  handler() {
    return { inter: getFontData("Inter"), families: Object.keys(fonts) }
  },
})

export const missingFont = defineHandler({
  route: "/api/font-missing",
  method: "GET",
  raw: true,
  handler() {
    try {
      getFontData("Nope")
      return { message: "" }
    } catch (error) {
      return { message: (error as Error).message }
    }
  },
})
