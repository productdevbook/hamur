import { useDatabase } from "@hamur/db/server"
import { fakePolar } from "@hamur/polar/test"
import { afterAll, expect, test } from "bun:test"

afterAll(() => fakePolar.reset())

test("a paid handbook is one parcel, and a plan is none", async () => {
  await fakePolar.reset()
  await useDatabase().run`delete from parcels`
  await fakePolar.pay("ada", "pro-monthly")
  await fakePolar.pay("ada", "handbook")
  const parcels = () => useDatabase().sql<{ customer: string }>`select customer from parcels`
  for (let left = 60; left > 0 && !(await parcels()).length; left--) await Bun.sleep(50)
  expect(await parcels()).toEqual([{ customer: "ada" }])
})
