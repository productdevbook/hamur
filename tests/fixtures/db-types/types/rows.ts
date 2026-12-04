import type { DatabaseName, Insert, Row } from "@hamur/db"
import { useDatabase } from "@hamur/db/server"

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
const same = <_ extends true>() => {}

same<Equal<Row<"todos">, { id: number; title: string; done: number | null; tag: string | null }>>()
same<Equal<Row<"notes">, { id: number; text_body: string | null; raw: Uint8Array | null; score: number | null }>>()
same<
  Equal<
    Row<"events", "analytics">,
    { id: string; kind: string; at: Date; payload: unknown; hits: number | null; total: string | null }
  >
>()
same<Equal<Row<"orders", "shop">, { id: number | string; qty: number; note: string | null; paid_at: Date | null }>>()
same<Equal<Insert<"todos">, { id?: number; title: string; done?: number | null; tag?: string | null }>>()
same<
  Equal<Insert<"notes">, { id?: number; text_body?: string | null; raw?: Uint8Array | null; score?: number | null }>
>()
same<
  Equal<
    Insert<"events", "analytics">,
    { id?: string; kind: string; at: Date; payload?: unknown; hits?: number | null; total?: string | null }
  >
>()
same<
  Equal<Insert<"orders", "shop">, { id?: number | string; qty: number; note?: string | null; paid_at?: Date | null }>
>()
same<Equal<DatabaseName, "default" | "analytics" | "shop">>()

// @ts-expect-error scratch was dropped
type Dropped = Row<"scratch">
// @ts-expect-error events lives in analytics
type Wrong = Row<"events">
// @ts-expect-error no such connection
type Missing = Row<"todos", "anlytics">

// @ts-expect-error Insert of a dropped table
type DroppedInsert = Insert<"scratch">
// @ts-expect-error events lives in analytics
type WrongInsert = Insert<"events">

const todo: Insert<"todos"> = { title: "milk" }
// @ts-expect-error title has no default
const untitled: Insert<"todos"> = { done: 0 }
// @ts-expect-error qty has no default
const noQty: Insert<"orders", "shop"> = { note: null }

useDatabase()
useDatabase("analytics")
declare const tenant: string
useDatabase(tenant)

declare const db: ReturnType<typeof useDatabase>
const todos = db.sql<Row<"todos">>`select * from todos`
todos satisfies PromiseLike<Row<"todos">[]>
