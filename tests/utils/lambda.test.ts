import { expect, test } from "bun:test"
import { httpApiEvent, httpApiResponse } from "./lambda.ts"

test("a request becomes an HTTP API v2 event with its cookies split out and its body in base64", async () => {
  const event = await httpApiEvent(
    new Request("http://localhost/a/b?x=1&y=2", { method: "POST", headers: { cookie: "a=1; b=2" }, body: "hi" }),
  )
  expect(event).toMatchObject({
    version: "2.0",
    rawPath: "/a/b",
    rawQueryString: "x=1&y=2",
    cookies: ["a=1", "b=2"],
    body: Buffer.from("hi").toString("base64"),
    isBase64Encoded: true,
    requestContext: { http: { method: "POST" } },
  })
  expect(event.headers).toMatchObject({ host: "localhost", "x-forwarded-proto": "http" })
  expect(event.headers).not.toHaveProperty("cookie")
})

test("a result becomes a Response with one set-cookie per cookie", async () => {
  const response = httpApiResponse({
    statusCode: 201,
    headers: { "content-type": "text/plain" },
    cookies: ["a=1", "b=2"],
    body: Buffer.from("ok").toString("base64"),
    isBase64Encoded: true,
  })
  expect(response.status).toBe(201)
  expect(response.headers.getSetCookie()).toEqual(["a=1", "b=2"])
  expect(await response.text()).toBe("ok")
})
