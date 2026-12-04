import { createError } from "hamur/app"
import { defineHandler } from "hamur/server"

let fixed = false

export const loadBroken = defineHandler({
  method: "GET",
  handler() {
    if (!fixed) throw createError({ status: 500, message: "load broke" })
    return { fixed }
  },
})

export const loadRenderBroken = defineHandler({
  method: "GET",
  handler() {
    return { broken: !fixed }
  },
})

export const postApiFix = defineHandler({
  route: "/api/fix",
  method: "POST",
  raw: true,
  handler() {
    fixed = true
    return { fixed }
  },
})

export const postApiBreak = defineHandler({
  route: "/api/break",
  method: "POST",
  raw: true,
  handler() {
    fixed = false
    return { fixed }
  },
})
