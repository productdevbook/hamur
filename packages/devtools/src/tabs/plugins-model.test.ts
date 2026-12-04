import { expect, test } from "bun:test"
import { pluginRows, pluginTimes } from "./plugins-model.ts"

const measure = (name: string, startTime: number, duration: number) => ({ name, startTime, duration })

test("pluginTimes keeps the latest hamur:plugin measure of each name and ignores other marks", () => {
  const times = pluginTimes([
    measure("hamur:plugin:a", 10, 5),
    measure("hamur:hook:app:created", 12, 9),
    measure("hamur:plugin:a", 20, 7),
    measure("hamur:plugin:b", 1, 2),
  ])
  expect([...times]).toEqual([
    ["b", 2],
    ["a", 7],
  ])
})

test("pluginRows puts app plugins before server plugins; a server-mode plugin and a plugin not run yet have no time", () => {
  const rows = pluginRows(
    {
      app: [
        { name: "a", file: "app/plugins/a.ts", mode: "all", order: 0 },
        { name: "b", file: "app/plugins/b.server.ts", mode: "server", order: 1 },
        { name: "c", file: "app/plugins/c.ts", mode: "all", order: 2 },
      ],
      server: [{ file: "server/p.ts", module: "db" }],
    },
    [measure("hamur:plugin:a", 1, 50), measure("hamur:plugin:b", 2, 3)],
  )
  expect(rows.map(({ kind, name, order, ms }) => [kind, name, order, ms])).toEqual([
    ["app", "a", 0, 50],
    ["app", "b", 1, null],
    ["app", "c", 2, null],
    ["server", "server/p.ts (db)", 0, null],
  ])
})
