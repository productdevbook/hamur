import { afterAll, expect, test } from "bun:test"
import { createServer } from "node:http"
import { fetchS3 } from "./s3-fetch.ts"

const silence = 500
const peer = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  idleTimeout: 0,
  async fetch(request) {
    const path = new URL(request.url).pathname
    if (path.endsWith("/echo")) {
      return new Response(request.headers.get("content-length") + ":" + (await request.text()))
    }
    await request.arrayBuffer()
    if (path.endsWith("/silent")) {
      if (!request.signal.aborted)
        await new Promise<void>((done) => request.signal.addEventListener("abort", () => done(), { once: true }))
      return new Response(null)
    }
    const stalled = path.endsWith("/stalled")
    let count = 0
    return new Response(
      new ReadableStream<Uint8Array>({
        async pull(controller) {
          if (count && stalled) return new Promise<void>(() => {})
          if (count) await Bun.sleep(125)
          controller.enqueue(Uint8Array.of(++count))
          if (count === 12) controller.close()
        },
      }),
    )
  },
})
afterAll(() => peer.stop(true))

const credentials = { endpoint: peer.url.origin, bucket: "test", accessKeyId: "k", secretAccessKey: "s" }

test("Bun can replay a buffered S3 PUT when a pooled socket closes on reuse", async () => {
  const ports = new Set<number>()
  const stored: string[] = []
  let dropped = 0
  const server = createServer(async (request, response) => {
    const port = request.socket.remotePort!
    if (ports.has(port)) {
      dropped++
      request.socket.destroy()
      return
    }
    ports.add(port)
    let body = ""
    for await (const chunk of request) body += chunk
    stored.push(body)
    response.writeHead(200, { "content-length": "0" })
    response.end()
  })
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready))
  try {
    const address = server.address()
    if (!address || typeof address === "string") throw new Error("Missing test server address")
    const endpoint = `http://127.0.0.1:${address.port}`
    const options = { ...credentials, endpoint }
    const warm = await fetchS3(options, { method: "GET", key: "warm" })
    await warm.text()
    const body = new TextEncoder().encode("value")
    const response = await fetchS3(options, { method: "PUT", key: "key", body })
    await response.body?.cancel()
    expect(dropped).toBe(1)
    expect(stored).toEqual(["", "value"])
  } finally {
    server.closeAllConnections()
    server.close()
  }
})

test("S3 reports an interrupted write as unconfirmed", async () => {
  const dropped = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request, server) {
      await request.arrayBuffer()
      void server.stop(true)
      return new Response(null)
    },
  })
  try {
    await expect(
      fetchS3({ ...credentials, endpoint: dropped.url.origin }, { method: "PUT", key: "key", body: "data" }, silence),
    ).rejects.toThrow("may have been stored")
  } finally {
    await dropped.stop(true)
  }
})

test("S3 stops waiting for headers and reports an unconfirmed write", async () => {
  await expect(fetchS3(credentials, { method: "PUT", key: "silent", body: "data" }, silence)).rejects.toMatchObject({
    name: "TimeoutError",
    message: expect.stringContaining("may have been stored"),
  })
})

test("S3 times out a pending read when a download stops after the first byte", async () => {
  const response = await fetchS3(credentials, { method: "GET", key: "stalled" }, silence)
  const reader = response.body!.getReader()
  expect((await reader.read()).value).toEqual(Uint8Array.of(1))
  await expect(reader.read()).rejects.toMatchObject({ name: "TimeoutError" })
})

test("S3 allows a download longer than the silence limit and waits for downstream demand", async () => {
  const response = await fetchS3(credentials, { method: "GET", key: "slow" }, silence)
  await Bun.sleep(silence + 50)
  expect(new Uint8Array(await response.arrayBuffer())).toEqual(Uint8Array.of(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12))
})

test("S3 starts waiting for an answer only once fetch has consumed the upload", async () => {
  let count = 0
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      await Bun.sleep(125)
      controller.enqueue(Uint8Array.of(97 + count++))
      if (count === 8) controller.close()
    },
  })
  const response = await fetchS3(
    credentials,
    { method: "PUT", key: "echo", headers: { "content-length": "8" }, body },
    silence,
  )
  expect(await response.text()).toBe("8:abcdefgh")
})

test("Node repeats the signed PUT bytes once after losing the answer, never multipart POSTs", async () => {
  const requests: string[] = []
  const server = createServer(async (request, response) => {
    let body = ""
    for await (const chunk of request) body += chunk
    requests.push(`${request.method} ${request.url} ${body}`)
    if (requests.length === 2) response.end()
    else request.socket.destroy()
  })
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready))
  try {
    const address = server.address()
    if (!address || typeof address === "string") throw new Error("Missing test server address")
    const options = { ...credentials, endpoint: `http://127.0.0.1:${address.port}` }
    const script = `
      import { fetchS3 } from ${JSON.stringify(new URL("./s3-fetch.ts", import.meta.url).href)}
      import assert from "node:assert/strict"
      const send = input => fetchS3(${JSON.stringify(options)}, { key: "key", ...input })
      const answer = await send({method:"PUT",body:new TextEncoder().encode("value")})
      await answer.text()
      await assert.rejects(send({method:"POST",query:{uploads:""}}), /may have been stored/)
      await assert.rejects(send({method:"POST",query:{uploadId:"u"},body:"xml"}), /may have been stored/)
    `
    const run = Bun.spawn(["node", "--input-type=module", "-e", script], { stderr: "pipe" })
    expect(await run.exited, await new Response(run.stderr).text()).toBe(0)
    expect(requests).toEqual([
      "PUT /test/key value",
      "PUT /test/key value",
      "POST /test/key?uploads= ",
      "POST /test/key?uploadId=u xml",
    ])
  } finally {
    server.closeAllConnections()
    server.close()
  }
})

test("S3 rejects invalid upload input before treating a write as unconfirmed", async () => {
  await expect(fetchS3(credentials, { method: "PUT", key: "key", body: new ReadableStream() })).rejects.toThrow(
    "content-length",
  )
})
