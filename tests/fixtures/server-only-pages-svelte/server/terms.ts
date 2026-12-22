import { defineHandler } from "hamur/server"

export const getTerms = defineHandler({
  method: "GET",
  handler: () => ({ version: "HAMUR_READ_MARKER_595" }),
})
