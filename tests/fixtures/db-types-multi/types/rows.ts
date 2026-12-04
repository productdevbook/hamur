import type { DatabaseName, Row } from "@hamur/db"

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
const same = <_ extends true>() => {}

same<Equal<DatabaseName, "analytics" | "shop">>()
same<Equal<Row<"orders">, { id: number | string; qty: number; note: string | null; paid_at: Date | null }>>()
same<
  Equal<
    Row<"events">,
    { id: string; kind: string; at: Date; payload: unknown; hits: number | null; total: string | null }
  >
>()
same<Equal<Row<"orders", "shop">, Row<"orders">>>()

declare const r: Row<"orders">
export const qty: number = r.qty

// @ts-expect-error no such table in any connection
type Missing = Row<"scratch">
