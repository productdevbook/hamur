import { expect, test } from "bun:test"
import { createAppHandler, type LazyRoute } from "../runtime/handler.ts"
import type { Middleware } from "./middleware.ts"
import { callSiteFile, claimName, createRouteContext, createRouteContextValues } from "./route-context.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

class User {
  constructor(
    readonly name: string,
    readonly token: string,
  ) {}
  greet = () => `hi ${this.name}`
}

const userContext = createRouteContext<User | null>("user", null)
const strictContext = createRouteContext<User>("strict")

test("a value set by one middleware of a page is read by the next in the same request; it never enters the document", async () => {
  let seen: string | undefined
  const auth: Middleware = (_to, _from, ctx) => void ctx.context.set(userContext, new User("ada", "secret-token-1234"))
  const greet: Middleware = (_to, _from, ctx) => void (seen = ctx.context.get(userContext)?.greet())
  const page: LazyRoute = {
    name: "me",
    path: "/me",
    children: [],
    component: async () => ({ default: "me", meta: { middleware: [auth, greet] } }),
  }
  const app = createAppHandler({
    routes: [page],
    adapter: { render: async () => ({ body: "<p>page</p>" }) },
    rootId: "r",
  })
  const response = await app.fetch(new Request("http://localhost/me"))
  expect(response.status).toBe(200)
  expect(seen).toBe("hi ada")
  expect(await response.text()).not.toContain("secret-token-1234")
})

test("a key without a value gives its default; one without a default throws No value for route context", () => {
  const values = createRouteContextValues()
  expect(values.get(userContext)).toBeNull()
  expect(() => values.get(strictContext)).toThrow(diagnostic("HAMUR_E3058", 'No value for route context "strict"'))
  const user = new User("lin", "t")
  values.set(strictContext, user)
  expect(values.get(strictContext)).toBe(user)
})

test("in dev a second key with one name from another file throws; the same file again (an HMR update, a moved line) does not", () => {
  const v8 = (file: string, line: number) =>
    `Error\n    at callSiteFile (/hamur/route-context.ts:1:1)\n    at createRouteContext (/hamur/route-context.ts:50:3)\n    at ${file}:${line}:14`
  const jsc = (file: string, line: number) =>
    `createRouteContext@http://localhost/_hamur/route-context.ts:50:3\nmodule code@${file}:${line}:30`
  const first = callSiteFile(v8("/app/context.ts", 2))
  expect(first).toBe("/app/context.ts")
  expect(callSiteFile(v8("/app/context.ts?v=3", 5))).toBe(first)
  expect(callSiteFile(jsc("http://localhost/app/context.ts?t=9", 7))).toBe("http://localhost/app/context.ts")
  expect(
    callSiteFile("Error\n    at createRouteContext (/hamur/route-context.ts:50:3)\n    at load (/app/other.ts:3:1)"),
  ).toBe("/app/other.ts")
  expect(callSiteFile("no stack")).toBeUndefined()
  claimName("dup", first, true)
  claimName("dup", callSiteFile(v8("/app/context.ts?v=4", 9)), true)
  claimName("dup", undefined, true)
  expect(() => claimName("dup", "/app/other.ts", true)).toThrow(
    diagnostic("HAMUR_E3057", 'Route context "dup" is created twice'),
  )
  expect(() => claimName("dup", "/app/other.ts", false)).not.toThrow()
})

test("values are kept by name, so a key made again reads the value set with the first", () => {
  const values = createRouteContextValues()
  values.set(userContext, new User("ada", "t"))
  expect(values.get(createRouteContext<User | null>("user", null))?.name).toBe("ada")
})
