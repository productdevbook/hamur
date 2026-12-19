import { expect, test } from "bun:test"
import { diagnostic } from "hamur/kit"
import { resolveOptions } from "./options.ts"

const fails = (input: unknown) => {
  try {
    resolveOptions(input as never)
  } catch (error) {
    return (error as Error).message
  }
  return ""
}

const text = (code: `HAMUR_E${string}`, message: string) => diagnostic({ code, message }, {})

test("defaults: one site, /admin on the same deployment, the free plan", () => {
  expect(resolveOptions(undefined)).toEqual({
    connection: "default",
    admin: { path: "/admin", deployment: "same" },
    tenancy: false,
    mixed: { maxRows: 5000 },
    search: { collections: [], maxBytes: 8388608 },
    plans: { free: {} },
    extensions: [],
    themes: [],
    retentionDays: 30,
  })
  expect(resolveOptions({})).toEqual(resolveOptions(undefined))
})

test("every key resolves", () => {
  expect(
    resolveOptions({
      connection: "cms",
      admin: { path: "/studio", deployment: "separate" },
      users: "server/cms-users.ts",
      rebuildHook: "https://ci.example.com/hook",
      tenancy: {
        baseDomain: "sites.example.com",
        isolation: "database",
        dataDir: "data/tenants",
        signup: false,
        graceDays: 7,
        dnsResolver: "https://dns.example.com/dns-query",
      },
      mixed: { maxRows: 100 },
      search: { collections: ["posts"], maxBytes: 1024 },
      plans: {
        free: { entries: 50 },
        pro: { mediaBytes: 1e9, users: 5, locales: 3, requests: 1000, isolation: "database" },
      },
      extensions: ["./server/cms/x.ts"],
      themes: ["paper"],
      retentionDays: 7,
    }),
  ).toEqual({
    connection: "cms",
    admin: { path: "/studio", deployment: "separate" },
    users: "server/cms-users.ts",
    rebuildHook: "https://ci.example.com/hook",
    tenancy: {
      baseDomain: "sites.example.com",
      isolation: "database",
      dataDir: "data/tenants",
      signup: false,
      graceDays: 7,
      dnsResolver: "https://dns.example.com/dns-query",
    },
    mixed: { maxRows: 100 },
    search: { collections: ["posts"], maxBytes: 1024 },
    plans: {
      free: { entries: 50 },
      pro: { mediaBytes: 1e9, users: 5, locales: 3, requests: 1000, isolation: "database" },
    },
    extensions: ["./server/cms/x.ts"],
    themes: ["paper"],
    retentionDays: 7,
  })
})

test("tenancy takes its defaults", () => {
  expect(resolveOptions({ tenancy: { baseDomain: "sites.example.com" } }).tenancy).toEqual({
    baseDomain: "sites.example.com",
    isolation: "rows",
    dataDir: ".data/tenants",
    signup: true,
    graceDays: 30,
  })
})

test("an env reference is a rebuildHook of the admin deployment", () => {
  const hook = { "~env": "REBUILD_HOOK" }
  expect(resolveOptions({ admin: { deployment: "separate" }, rebuildHook: hook as never }).rebuildHook).toEqual(hook)
})

test("a key that is not an option", () => {
  expect(fails({ tenants: {} })).toBe(text("HAMUR_E7101", "cms.tenants is not an option"))
  expect(fails({ admin: { mount: "/x" } })).toBe(text("HAMUR_E7101", "cms.admin.mount is not an option"))
  expect(fails({ tenancy: { baseDomain: "a.com", plan: "x" } })).toBe(
    text("HAMUR_E7101", "cms.tenancy.plan is not an option"),
  )
  expect(fails({ mixed: { max: 1 } })).toBe(text("HAMUR_E7101", "cms.mixed.max is not an option"))
  expect(fails({ search: { index: 1 } })).toBe(text("HAMUR_E7101", "cms.search.index is not an option"))
  expect(fails({ plans: { free: { seats: 1 } } })).toBe(text("HAMUR_E7101", "cms.plans.free.seats is not an option"))
})

test("admin.path starts with / and does not end with it", () => {
  const message = (shown: string) =>
    text("HAMUR_E7103", `cms.admin.path must start with "/" and not end with "/" (got ${shown})`)
  expect(fails({ admin: { path: "admin/" } })).toBe(message('"admin/"'))
  expect(fails({ admin: { path: "/admin/" } })).toBe(message('"/admin/"'))
  expect(fails({ admin: { path: "/" } })).toBe(message('"/"'))
  expect(fails({ admin: { path: 1 } })).toBe(message("1"))
  expect(fails({ admin: { path: "/a/b" } })).toBe("")
})

test("admin.deployment is same or separate", () => {
  expect(fails({ admin: { deployment: "x" } })).toBe(
    text("HAMUR_E7104", 'cms.admin.deployment must be "same" or "separate" (got "x")'),
  )
})

test("users is the path of a file", () => {
  const message = (shown: string) => text("HAMUR_E7112", `cms.users must be a path (got ${shown})`)
  expect(fails({ users: "" })).toBe(message('""'))
  expect(fails({ users: () => [] })).toBe(message("a function"))
})

test("rebuildHook is an https URL of the admin deployment", () => {
  const message = (shown: string) => text("HAMUR_E7105", `cms.rebuildHook must be an https URL (got ${shown})`)
  expect(fails({ admin: { deployment: "separate" }, rebuildHook: "x" })).toBe(message('"x"'))
  expect(fails({ admin: { deployment: "separate" }, rebuildHook: "http://a.com/hook" })).toBe(
    message('"http://a.com/hook"'),
  )
  expect(fails({ admin: { deployment: "separate" }, rebuildHook: 1 })).toBe(message("1"))
  expect(fails({ rebuildHook: "https://a.com/hook" })).toBe(
    text(
      "HAMUR_E7106",
      'cms.rebuildHook is set but cms.admin.deployment is "same"; the hook runs only from the admin deployment of a static site',
    ),
  )
})

test("tenancy.baseDomain is a host name in lower case, without a port or wildcard", () => {
  const message = (shown: string) =>
    text(
      "HAMUR_E7107",
      `cms.tenancy.baseDomain must be a host name in lower case, without a port or wildcard (got ${shown})`,
    )
  expect(fails({ tenancy: { baseDomain: "*.a.com" } })).toBe(message('"*.a.com"'))
  expect(fails({ tenancy: { baseDomain: "A.com" } })).toBe(message('"A.com"'))
  expect(fails({ tenancy: { baseDomain: "a.com:3000" } })).toBe(message('"a.com:3000"'))
  expect(fails({ tenancy: { baseDomain: "" } })).toBe(message('""'))
  expect(fails({ tenancy: {} })).toBe(message("undefined"))
  expect(fails({ tenancy: { baseDomain: "localhost" } })).toBe("")
})

test("tenancy is false or an object", () => {
  expect(fails({ tenancy: true })).toBe(
    text("HAMUR_E7112", "cms.tenancy must be false or an object with baseDomain (got true)"),
  )
  expect(resolveOptions({ tenancy: false }).tenancy).toBe(false)
})

test("isolation is rows or database, also in a plan", () => {
  expect(fails({ tenancy: { baseDomain: "a.com", isolation: "x" } })).toBe(
    text("HAMUR_E7108", 'cms.tenancy.isolation must be "rows" or "database" (got "x")'),
  )
  expect(fails({ plans: { pro: { isolation: "schema" } } })).toBe(
    text("HAMUR_E7108", 'cms.plans.pro.isolation must be "rows" or "database" (got "schema")'),
  )
})

test("every count is a positive integer", () => {
  const message = (subject: string, shown: string) =>
    text("HAMUR_E7109", `${subject} must be a positive integer (got ${shown})`)
  expect(fails({ mixed: { maxRows: 0 } })).toBe(message("cms.mixed.maxRows", "0"))
  expect(fails({ search: { maxBytes: 1.5 } })).toBe(message("cms.search.maxBytes", "1.5"))
  expect(fails({ tenancy: { baseDomain: "a.com", graceDays: -1 } })).toBe(message("cms.tenancy.graceDays", "-1"))
  expect(fails({ tenancy: { baseDomain: "a.com", graceDays: 3651 } })).toBe(
    text("HAMUR_E7112", "cms.tenancy.graceDays must be at most 3650 (got 3651)"),
  )
  expect(resolveOptions({ tenancy: { baseDomain: "a.com", graceDays: 3650 } }).tenancy).toMatchObject({
    graceDays: 3650,
  })
  expect(fails({ retentionDays: "7" })).toBe(message("cms.retentionDays", '"7"'))
  for (const limit of ["entries", "mediaBytes", "users", "locales", "requests"])
    expect(fails({ plans: { free: { [limit]: 0 } } })).toBe(message(`cms.plans.free.${limit}`, "0"))
})

test("plans name at least one plan", () => {
  expect(fails({ plans: {} })).toBe(text("HAMUR_E7111", "cms.plans must name at least one plan"))
  expect(fails({ plans: { free: 1 } })).toBe(text("HAMUR_E7112", "cms.plans.free must be an object of limits (got 1)"))
})

test("a value of the wrong type names its option", () => {
  expect(fails({ connection: 1 })).toBe(text("HAMUR_E7112", "cms.connection must be the name of a connection (got 1)"))
  expect(fails({ admin: "/admin" })).toBe(text("HAMUR_E7112", 'cms.admin must be an object (got "/admin")'))
  expect(fails({ search: { collections: "posts" } })).toBe(
    text("HAMUR_E7112", 'cms.search.collections must be an array of strings (got "posts")'),
  )
  expect(fails({ extensions: [1] })).toBe(
    text("HAMUR_E7112", "cms.extensions must be an array of strings (got an array)"),
  )
  expect(fails({ themes: "paper" })).toBe(text("HAMUR_E7112", 'cms.themes must be an array of strings (got "paper")'))
  expect(fails({ tenancy: { baseDomain: "a.com", signup: "yes" } })).toBe(
    text("HAMUR_E7112", 'cms.tenancy.signup must be a boolean (got "yes")'),
  )
  expect(fails({ tenancy: { baseDomain: "a.com", dnsResolver: "dns.example.com" } })).toBe(
    text("HAMUR_E7112", 'cms.tenancy.dnsResolver must be an https URL (got "dns.example.com")'),
  )
  expect(fails("x")).toBe(text("HAMUR_E7112", 'cms must be an object of options (got "x")'))
})
