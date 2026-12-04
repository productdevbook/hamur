import { defineHandler } from "hamur/server"
import { Money } from "../../shared/money.ts"

export const loadPrice = defineHandler({
  method: "GET",
  handler() {
    return { price: new Money(1250, "EUR") }
  },
})
