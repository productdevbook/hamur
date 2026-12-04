import { defineHandler } from "hamur/server"
import { Money } from "../../shared/money.ts"

const twice = (money: Money) => (money instanceof Money ? new Money(money.cents * 2, money.currency) : "not a Money")

export const double = defineHandler({ handler: (money: Money) => twice(money) })

export const doubleAll = defineHandler({ batch: true, handler: (inputs: Money[]) => inputs.map(twice) })

export const countUp = defineHandler({
  handler: async function* (money: Money) {
    for (let i = 1; i <= 2; i++) yield new Money(money.cents * i, money.currency)
  },
})
