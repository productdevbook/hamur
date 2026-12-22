import { expect, test } from "bun:test"
import { publicFileHeaders } from "./public-guard.ts"

test("a public file gets the CORS headers and the headers of its rule, one under no rule gets none", () => {
  const origin = "https://app.test"
  const dress = publicFileHeaders(
    { "/fonts/**": { cors: { origin: [origin] }, headers: { vary: "X-Theme", "x-rule": "1" } } },
    "/",
    true,
  )
  const answer = (path: string) =>
    dress(
      new Request(`http://localhost${path}`, { headers: { origin } }),
      new Response("file", { headers: { vary: "Accept-Encoding" } }),
    ).headers
  const font = answer("/fonts/a.woff")
  expect(["access-control-allow-origin", "vary", "x-rule"].map((name) => font.get(name))).toEqual([
    origin,
    "X-Theme, Origin, Accept-Encoding",
    "1",
  ])
  const open = answer("/open.txt")
  expect([open.get("access-control-allow-origin"), open.get("vary")]).toEqual([null, "Accept-Encoding"])
})
