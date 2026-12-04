import { defineHandler, withSpan } from "hamur/server"

async function chargeCard(amount: number): Promise<string> {
  return `charge-${amount}`
}

export const charge = defineHandler({
  route: "/api/charge",
  method: "POST",
  raw: true,
  handler(_, { event }) {
    return withSpan(
      "charge card",
      async (span) => {
        span.setAttribute("shop.amount", 42)
        const id = await chargeCard(42)
        span.addEvent("charged", { id })
        return { id }
      },
      { event, attributes: { "shop.provider": "acme" } },
    )
  },
})
