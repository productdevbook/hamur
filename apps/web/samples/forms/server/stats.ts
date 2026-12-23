import { defineHandler } from "hamur/server"

export const getVisits = defineHandler({
  method: "GET",
  async handler() {
    await new Promise((resolve) => setTimeout(resolve, 300))
    return { visits: 1024 }
  },
})

export const listTotals = defineHandler({
  method: "GET",
  handler: () => [
    { id: 1, label: "Visits" },
    { id: 2, label: "Signups" },
  ],
})
