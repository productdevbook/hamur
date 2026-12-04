import { defineHandler } from "hamur/server"

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export const loadSlow = defineHandler({
  method: "GET",
  async handler() {
    await wait(2000)
    return { slow: true }
  },
})

export const loadBrisk = defineHandler({
  method: "GET",
  async handler() {
    await wait(500)
    return { brisk: true }
  },
})
