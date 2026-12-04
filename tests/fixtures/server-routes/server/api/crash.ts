import { defineHandler } from "hamur/server"

export const apiCrash = defineHandler({
  route: "/api/crash",
  method: "*",
  raw: true,
  handler() {
    throw new Error("database password is hunter2")
  },
})
