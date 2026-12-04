import { sentNotifications } from "@hamur/notifications/test"
import { expect, test } from "bun:test"
import { announceOverdue, announcePaid } from "../server/invoices.ts"

const channelsTo = async (name: "invoice-paid" | "invoice-overdue", id: string) =>
  (await sentNotifications({ name }))
    .filter(({ recipient }) => recipient.id === id)
    .map(({ channel }) => channel)
    .sort()

test("a paid invoice is told by mail", async () => {
  await announcePaid("2026-14")
  expect(await channelsTo("invoice-paid", "c1")).toEqual(["mail"])
})

test("an overdue invoice is told by mail and by webhook", async () => {
  await announceOverdue("2026-14", 3)
  expect(await channelsTo("invoice-overdue", "c1")).toEqual(["mail", "webhook"])
})

test("a customer who turned mail off gets the webhook only", async () => {
  await announceOverdue("2026-15", 3)
  expect(await channelsTo("invoice-overdue", "c2")).toEqual(["webhook"])
})
