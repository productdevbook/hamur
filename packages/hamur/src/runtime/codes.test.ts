import { expect, test } from "bun:test"
import type { LazyRoute } from "../app/routes.ts"
import { stringify } from "../shared/serialize.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { createAppHandler } from "./handler.ts"

const page = (name: string, path: string, extra: Partial<LazyRoute> = {}): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
  ...extra,
})

test("a server function file that does not export a defineHandler value fails the call with its code", async () => {
  const lines: string[] = []
  const handler = createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    serverFunctions: new Map([
      ["abc", { name: "todo.abc", label: "todo.ts#abc", method: "POST", load: async () => () => 1 }],
    ]),
    writeLine: (_level, line) => void lines.push(line),
  })
  const response = await handler.fetch(
    new Request("http://localhost/_hamur/fn/abc", {
      method: "POST",
      body: stringify(null),
      headers: { "content-type": "application/json" },
    }),
  )
  expect(response.status).toBe(500)
  expect(
    lines.some((line) => line.includes(diagnostic("HAMUR_E2105", "todo.ts#abc is not defined with defineHandler"))),
  ).toBe(true)
})

test("an island page on an adapter without renderComponent fails with its code", async () => {
  const lines: string[] = []
  const handler = createAppHandler({
    routes: [page("home", "/", { islands: true })],
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    writeLine: (_level, line) => void lines.push(line),
  })
  const response = await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
  expect(response.status).toBe(500)
  expect(
    lines.some((line) =>
      line.includes(
        diagnostic(
          "HAMUR_E2106",
          "The app's adapter exports no renderComponent from its server entry, which island pages need",
        ),
      ),
    ),
  ).toBe(true)
})

test("a log sink that is not a function fails the start with its code", () => {
  expect(() =>
    createAppHandler({
      routes: [],
      adapter: { render: async () => ({ body: "" }) },
      rootId: "r",
      logSink: { factory: "no" as never, src: "logs/bad.ts" },
    }),
  ).toThrow(diagnostic("HAMUR_E1297", "logs/bad.ts cannot be the log sink: it must default-export defineLogSink(…)"))
})
