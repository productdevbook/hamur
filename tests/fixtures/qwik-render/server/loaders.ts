import { createError } from "hamur/app"
import { defineHandler } from "hamur/server"
import { Money } from "../shared/money.ts"

export const loadBroken = defineHandler({
  method: "GET",
  handler() {
    throw createError({ status: 500, message: "broken load" })
  },
})

export const loadCrash = defineHandler({
  method: "GET",
  handler() {
    throw createError({ status: 500, message: "crash load" })
  },
})

export const loadMoney = defineHandler({
  method: "GET",
  handler() {
    return { price: new Money(1250, "EUR") }
  },
})
