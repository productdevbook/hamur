import { afterEach, expect, test } from "bun:test"
import { createServer, type IncomingMessage, type RequestListener, type Server, type ServerResponse } from "node:http"
import { connect, type AddressInfo } from "node:net"
import { Writable } from "node:stream"
import awsLambda, { type LambdaEvent, type LambdaResult } from "./aws-lambda.ts"
import azure, { type AzureHttpRequest } from "./azure.ts"
import type { AppHandler } from "./bun.ts"
import edgeone from "./edgeone.ts"
import lambdaEdge from "./lambda-edge.ts"
import nodeMiddleware from "./node-middleware.ts"
import { nodeListener } from "./node.ts"
import stormkit from "./stormkit.ts"

const TYPE = "text/plain; charset=utf-8"
const app: AppHandler = {
  fetch() {
    throw new Error("the app got a refused method")
  },
}

let server: Server | undefined
afterEach(async () => {
  if (!server) return
  const stopped = new Promise((resolve) => server!.close(resolve))
  server.closeAllConnections()
  await stopped
  server = undefined
})

/** What `listener` writes to the socket for a `TRACE` that does not ask to close the connection. */
async function traced(listener: RequestListener): Promise<string> {
  server = createServer(listener)
  await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve))
  const { port } = server.address() as AddressInfo
  return new Promise((resolve, reject) => {
    const socket = connect(port, "127.0.0.1", () => socket.write("TRACE /any HTTP/1.1\r\nhost: localhost\r\n\r\n"))
    let text = ""
    socket.on("data", (chunk) => {
      text += chunk
      const body = text.indexOf("\r\n\r\n")
      if (body === -1 || !text.includes("Not Implemented", body)) return
      socket.destroy()
      resolve(text)
    })
    socket.on("error", reject)
  })
}

test("a node:http listener answers 501 and closes the connection", async () => {
  const answer = await traced(nodeListener(app, { maxRequestBodySize: 1 }))
  expect(answer).toStartWith("HTTP/1.1 501 Not Implemented\r\n")
  expect(answer.toLowerCase()).toContain(`\r\ncontent-type: ${TYPE}\r\n`)
  expect(answer.toLowerCase()).toContain("\r\nconnection: close\r\n")
})

test("node-middleware calls next() with or without fallthrough, and answers 501 where the host gives none", async () => {
  const { handler, middleware } = nodeMiddleware(app)
  const req = { method: "TRACE" } as IncomingMessage
  let passed = 0
  const next = () => void passed++
  for (const mounted of [handler, middleware(), middleware({ fallthrough: true })])
    await mounted(req, {} as ServerResponse, next)
  expect(passed).toBe(3)
  expect(await traced((request, response) => void handler(request, response))).toStartWith("HTTP/1.1 501 ")
})

test("edgeone-pages answers a 501 Response, ahead of the body limit", async () => {
  const { handler } = edgeone(app, { maxRequestBodySize: 1 })
  const response = await handler({ method: "TRACE", headers: { "content-length": "9" } } as unknown as IncomingMessage)
  expect([response.status, response.headers.get("content-type"), await response.text()]).toEqual([
    501,
    TYPE,
    "Not Implemented",
  ])
})

const RESULT: LambdaResult = {
  statusCode: 501,
  headers: { "content-type": TYPE },
  body: "Not Implemented",
  isBase64Encoded: false,
}
const LAMBDA_EVENTS: LambdaEvent[] = [
  { httpMethod: "TRACE", path: "/any" },
  { version: "2.0", rawPath: "/any", requestContext: { http: { method: "track" } } },
]

test("aws-lambda answers 501 in the shape of a v1 and of a v2 event", async () => {
  const handler = awsLambda(app).handler as (event: LambdaEvent) => Promise<LambdaResult>
  for (const event of LAMBDA_EVENTS) expect(await handler(event)).toEqual(RESULT)
})

test("aws-lambda streams the 501 after its metadata", async () => {
  const metadata: object[] = []
  const scope = globalThis as Record<string, unknown>
  scope.awslambda = {
    streamifyResponse: (run: unknown) => run,
    HttpResponseStream: { from: (stream: Writable, meta: object) => (metadata.push(meta), stream) },
  }
  try {
    const handler = awsLambda(app, { awsLambda: { streaming: true } }).handler as (
      event: LambdaEvent,
      stream: Writable,
    ) => Promise<void>
    for (const event of LAMBDA_EVENTS) {
      let body = ""
      await handler(event, new Writable({ write: (chunk, _encoding, done) => ((body += chunk), done()) }))
      expect(body).toBe("Not Implemented")
    }
  } finally {
    delete scope.awslambda
  }
  expect(metadata).toEqual(LAMBDA_EVENTS.map(() => ({ statusCode: 501, headers: { "content-type": TYPE } })))
})

test("lambda-edge answers 501 with its description, and no connection header", async () => {
  const event = { Records: [{ cf: { request: { method: "TRACE", uri: "/any" } } }] }
  expect(await lambdaEdge(app).handler(event)).toEqual({
    status: "501",
    statusDescription: "Not Implemented",
    headers: { "content-type": [{ key: "Content-Type", value: TYPE }] },
    body: "Not Implemented",
    bodyEncoding: "text",
  })
})

test("azure answers 501 as an HttpResponseInit", async () => {
  const request: AzureHttpRequest = {
    url: "http://localhost/any",
    method: "TRACE",
    headers: new Headers(),
    arrayBuffer: async () => new ArrayBuffer(0),
  }
  const answer = await azure(app).handler(request)
  expect({ ...answer, body: new TextDecoder().decode(answer.body) }).toEqual({
    status: 501,
    headers: { "content-type": TYPE },
    body: "Not Implemented",
  })
})

test("stormkit answers 501 to the caller and the callback", async () => {
  const result = { statusCode: 501, headers: { "content-type": TYPE }, body: "Not Implemented" }
  let given: unknown
  const event = { method: "TRACE", path: "/any", body: "too long" }
  expect(
    await stormkit(app, { maxRequestBodySize: 1 }).handler(event, {}, (_error, answer) => (given = answer)),
  ).toEqual(result)
  expect(given).toEqual(result)
})
