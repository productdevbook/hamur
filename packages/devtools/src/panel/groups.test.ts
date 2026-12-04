import { expect, test } from "bun:test"
import { groupTabs } from "./groups.ts"

const tab = (name: string, module = "devtools") => ({ name, module })

test("built-in tabs sit in their groups, module tabs under Modules in registration order, order and hidden applied inside a group", () => {
  const tabs = [
    tab("overview"),
    tab("pages"),
    tab("server-routes"),
    tab("tasks"),
    tab("authz"),
    tab("timeline"),
    tab("terminals"),
    tab("database", "db"),
    tab("audit"),
    tab("seo"),
    tab("inspect"),
    tab("queues", "@acme/queues"),
    tab("payload"),
  ]
  const groups = groupTabs(tabs, { order: ["payload", "inspect"], hidden: ["timeline"] })
  expect(groups.map(({ group, tabs }) => [group, tabs.map((entry) => entry.name)])).toEqual([
    ["App", ["payload", "overview", "pages"]],
    ["Server", ["server-routes", "tasks", "authz"]],
    ["Debug", ["inspect", "terminals", "audit", "seo"]],
    ["Modules", ["database", "queues"]],
  ])
})

test("a module tab named like a built-in one is still under Modules", () => {
  expect(groupTabs([tab("pages", "@acme/pages")], { order: [], hidden: [] })).toEqual([
    { group: "Modules", tabs: [tab("pages", "@acme/pages")] },
  ])
})
