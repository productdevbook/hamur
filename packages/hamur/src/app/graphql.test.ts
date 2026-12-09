import { afterEach, expect, test } from "bun:test"
import { $graphql, FetchError, type TypedDocument } from "./index.ts"
import { setGraphQLEndpoint } from "./graphql.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const original = globalThis.fetch
const Posts: TypedDocument<{ posts: Array<{ title: string }> }, { first?: number | null }> = {
  documentId: "sha256:posts",
  operationName: "Posts",
  kind: "query",
}
const Rename: TypedDocument<{ rename: boolean }, { id: string }> = {
  documentId: "sha256:rename",
  operationName: "Rename",
  kind: "mutation",
}

interface Seen {
  url: string
  method: string
  headers: Headers
  body: string | null
}

function answer(response: () => Response): Seen[] {
  const seen: Seen[] = []
  globalThis.fetch = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    seen.push({
      url: String(input),
      method: init.method ?? "GET",
      headers: new Headers(init.headers),
      body: (init.body as string | null) ?? null,
    })
    return response()
  }) as typeof fetch
  return seen
}

afterEach(() => {
  globalThis.fetch = original
  setGraphQLEndpoint("/api/graphql")
})

test("POSTs the documentId and variables to the endpoint and asks for the GraphQL response type", async () => {
  const seen = answer(() => Response.json({ data: { posts: [{ title: "Hello" }] } }))
  const result = await $graphql(Posts, { first: 1 })
  expect(result).toEqual({ data: { posts: [{ title: "Hello" }] } })
  expect(seen[0]!.url).toBe("/api/graphql")
  expect(seen[0]!.method).toBe("POST")
  expect(seen[0]!.headers.get("accept")).toBe("application/graphql-response+json")
  expect(seen[0]!.headers.get("content-type")).toBe("application/json")
  expect(JSON.parse(seen[0]!.body!)).toEqual({ documentId: "sha256:posts", variables: { first: 1 } })
})

test("GET puts the documentId and the variables as JSON in the query string; without variables none are sent", async () => {
  setGraphQLEndpoint("/base/api/graphql")
  const seen = answer(() => Response.json({ data: { posts: [] } }))
  await $graphql(Posts, { first: 2 }, { method: "GET", headers: { "x-test": "1" } })
  await $graphql(Posts)
  const url = new URL(seen[0]!.url, "http://localhost")
  expect(url.pathname).toBe("/base/api/graphql")
  expect(url.searchParams.get("documentId")).toBe("sha256:posts")
  expect(url.searchParams.get("variables")).toBe('{"first":2}')
  expect(seen[0]!.headers.get("x-test")).toBe("1")
  expect(JSON.parse(seen[1]!.body!)).toEqual({ documentId: "sha256:posts" })
})

test("a mutation is refused over GET before anything is sent", async () => {
  const seen = answer(() => Response.json({}))
  await expect($graphql(Rename, { id: "1" }, { method: "GET" })).rejects.toThrow(
    diagnostic("HAMUR_E3025", "$graphql: the mutation Rename cannot be sent with GET"),
  )
  expect(seen).toEqual([])
})

test("a GraphQL error response is returned whatever its status", async () => {
  const body = {
    errors: [{ message: 'Unknown document ID "sha256:posts".', extensions: { code: "PERSISTED_DOCUMENT_NOT_FOUND" } }],
  }
  answer(() =>
    Response.json(body, {
      status: 400,
      headers: { "content-type": "application/graphql-response+json; charset=utf-8" },
    }),
  )
  expect(await $graphql(Posts)).toEqual(body)
})

test("a response that is not a GraphQL response throws a FetchError", async () => {
  answer(() => new Response("no", { status: 401 }))
  const denied = await $graphql(Posts).catch((error: unknown) => error)
  expect(denied).toBeInstanceOf(FetchError)
  expect((denied as FetchError).status).toBe(401)

  answer(() => Response.json({ hello: "world" }))
  const odd = await $graphql(Posts).catch((error: unknown) => error)
  expect(odd).toBeInstanceOf(FetchError)
  expect((odd as FetchError).data).toEqual({ hello: "world" })
})
