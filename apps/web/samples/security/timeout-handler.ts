import { defineHandler } from "hamur/server"

export const report = defineHandler({
  method: "POST",
  timeout: 15,
  async handler(_, { signal }) {
    const response = await fetch("https://reports.example/build", { signal })
    return response.json()
  },
})
