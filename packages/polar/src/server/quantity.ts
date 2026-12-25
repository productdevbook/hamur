import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E7201 } from "../diagnostics/HAMUR_E7201.ts"
import { HAMUR_E7236 } from "../diagnostics/HAMUR_E7236.ts"
import type { ProductName } from "../index.ts"
import { refused, unreadable } from "./request.ts"
import type { Shop } from "./shop.ts"
import { isObject } from "./state.ts"

export type QuantityProblem = { reason: "quantity"; least: number; most: number | null }

export function counted(shop: Shop, caller: string, product: ProductName, quantity: number) {
  if (!Number.isSafeInteger(quantity) || quantity < 1)
    throw new DiagnosticError(HAMUR_E7201, {
      subject: caller + ": quantity",
      expected: "a positive whole number",
      shown: String(quantity),
    })
  const per = shop.productOf(caller, product).per
  if (!per) throw new DiagnosticError(HAMUR_E7236, { product })
  return per === "seat" ? "seats" : "units"
}

export async function bounds(shop: Shop, product: ProductName, subscription?: string): Promise<QuantityProblem> {
  const price = (await shop.getProducts()).find((p) => p.name === product)
  let least = price?.least ?? 1
  if (subscription) {
    const path = "/v1/customer-seats"
    const result = await shop.call("GET", path, { query: { subscription_id: subscription } })
    if (!result.ok) throw refused("GET", path, result)
    if (!isObject(result.data) || !Array.isArray(result.data.seats))
      throw unreadable("answered without the assigned seats")
    least = Math.max(least, result.data.seats.filter((s) => isObject(s) && s.status !== "revoked").length)
  }
  return { reason: "quantity", least, most: price?.most ?? null }
}
