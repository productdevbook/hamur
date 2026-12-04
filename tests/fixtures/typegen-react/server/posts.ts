import { defineHandler, type StandardSchemaV1 } from "hamur/server"

const schema = <T, In = T>(): StandardSchemaV1<In, T> => ({
  "~standard": { version: 1, vendor: "fixture", validate: (value) => ({ value: value as T }) },
})

export const getPost = defineHandler({
  method: "GET",
  route: "/v1/posts/:id",
  input: schema<{ id: string; include?: string }>(),
  output: schema<{ id: string; title: string }>(),
  handler: ({ id }) => ({ id, title: "hello" }),
})

export const renamePost = defineHandler({
  method: "PATCH",
  route: "/v1/posts/:id",
  input: schema<{ id: string; title: string }>(),
  handler: ({ id, title }) => ({ id, title, renamed: true }),
})

export const bulk = defineHandler({
  method: "POST",
  route: "/v1/bulk",
  input: schema<number[]>(),
  handler: (ids) => ({ count: ids.length }),
})

export const hook = defineHandler({
  method: "*",
  route: "/v1/hooks/:source",
  raw: true,
  input: schema<{ source: string; signature?: string }>(),
  handler: ({ source }) => new Map([[source, 1]]),
})

export const refused = defineHandler({
  method: "GET",
  route: "/v1/refused",
  handler: () => new Map<string, number>(),
})

export const createDraft = defineHandler({
  method: "POST",
  route: "/v1/drafts",
  input: schema<{ title: string; draft: boolean }, { title: string; draft?: boolean }>(),
  handler: ({ title, draft }) => ({ title, draft }),
})

export const proxy = defineHandler({
  method: "GET",
  route: "/proxy/**:path",
  handler: () => ({ proxied: true }),
})

export const latestPost = defineHandler({
  method: "GET",
  route: "/v1/posts/latest",
  handler: () => ({ latest: true }),
})

export const paged = defineHandler({
  method: "GET",
  route: "/v1/paged",
  input: schema<{ page: number }>(),
  handler: ({ page }) => ({ page }),
})

export const item = defineHandler({
  method: "GET",
  route: "/v1/items/:id",
  input: schema<{ id: string; q: string }>(),
  handler: ({ id, q }) => ({ id, q }),
})

export const pair = defineHandler({
  method: "GET",
  route: "/v1/u/:a/:b",
  input: schema<{ a: string; b: string; other?: string }>(),
  handler: ({ a, b }) => ({ pair: `${a}/${b}` }),
})

export const rest = defineHandler({
  method: "GET",
  route: "/v1/u/**:rest",
  input: schema<{ rest: string[]; need: string }>(),
  handler: ({ rest }) => ({ rest }),
})

export const untyped = defineHandler({
  method: "POST",
  route: "/v1/untyped",
  handler: () => ({ ok: true }),
})
