export function perOf(prices: unknown): "seat" | "unit" | undefined {
  if (Array.isArray(prices))
    for (const price of prices) {
      if (!price || price.is_archived) continue
      if (price.amount_type === "seat_based") return "seat"
      if (price.amount_type === "unit_based") return "unit"
    }
}
