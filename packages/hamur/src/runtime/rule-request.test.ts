import { expect, test } from "bun:test"
import { ruleRequest } from "./rule-request.ts"

test("a rule request reads the method and headers, and the query, the cookies and the host when asked, the host once", () => {
  const request = new Request("http://example.test/a?b=1", { method: "POST", headers: { cookie: "theme=dark; id=7" } })
  let hosts = 0
  const asked = ruleRequest(request, new URL(request.url), () => (hosts++, "example.test"))
  expect(asked.method).toBe("POST")
  expect(asked.headers).toBe(request.headers)
  expect(hosts).toBe(0)
  expect(asked.query?.get("b")).toBe("1")
  expect(asked.cookies).toEqual({ theme: "dark", id: "7" })
  expect(asked.cookies).toBe(asked.cookies)
  expect(asked.host).toBe("example.test")
  expect(asked.host).toBe("example.test")
  expect(hosts).toBe(1)
})
