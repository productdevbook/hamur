import { createError } from "hamur/app"
import { defineHandler } from "hamur/server"

let fixed = false

export const loadK61Broken = defineHandler({
  method: "GET",
  handler() {
    if (!fixed) throw createError({ status: 500, message: "K61 load broke" })
    return { fixed }
  },
})

export const loadK61RenderBroken = defineHandler({
  method: "GET",
  handler() {
    return { broken: !fixed }
  },
})

export const loadK61Slow = defineHandler({
  method: "GET",
  async handler() {
    await new Promise<void>((resolve) => setTimeout(resolve, 2000))
    return { slow: true }
  },
})

export const postApiK61Fix = defineHandler({
  route: "/api/k61-fix",
  method: "POST",
  raw: true,
  handler() {
    fixed = true
    return { fixed }
  },
})

export const postApiK61Break = defineHandler({
  route: "/api/k61-break",
  method: "POST",
  raw: true,
  handler() {
    fixed = false
    return { fixed }
  },
})
