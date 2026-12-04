import { defineHandler, type StandardSchemaV1 } from "hamur/server"

const schema = <T>(): StandardSchemaV1<unknown, T> => ({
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
