import { expect, test } from "bun:test"
import { fromResponse as lambda } from "./aws-lambda.ts"
import { fromResponse as edge } from "./lambda-edge.ts"
import stormkit from "./stormkit.ts"

for (const [name, bytes, body, binary] of [
  ["a lone byte order mark", [239, 187, 191], "\uFEFF", false],
  ["a leading byte order mark", [239, 187, 191, 97], "\uFEFFa", false],
  ["invalid UTF-8", [255], "/w==", true],
] as const) {
  test(`buffered text preserves ${name}`, async () => {
    const response = () => new Response(new Uint8Array(bytes), { headers: { "content-type": "text/plain" } })
    expect(await lambda(response(), "2.0")).toMatchObject({ body, isBase64Encoded: binary })
    expect(await edge(response())).toMatchObject({ body, bodyEncoding: binary ? "base64" : "text" })
    const answer = await stormkit({ fetch: async () => response() }).handler({})
    expect(answer.body).toBe(binary ? undefined : body)
    expect(answer.buffer).toBe(binary ? body : undefined)
  })
}
