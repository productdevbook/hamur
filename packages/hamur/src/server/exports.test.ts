import { expect, test } from "bun:test"
import type * as app from "../app/index.ts"
import type {
  AppFetch,
  CreateFetchOptions,
  EventPushOptions,
  EventStreamOptions,
  ForwardedCookies,
  GetOpenAPIDocumentOptions,
  ValidationIssue,
} from "./index.ts"

test("hamur/server names the option types of its functions", () => {
  const push: EventPushOptions = { event: "tick", id: "1" }
  const stream: EventStreamOptions = { heartbeat: false }
  const cookies: ForwardedCookies = { forward: () => {}, header: () => null }
  const answer: AppFetch = async () => new Response("ok")
  const options: CreateFetchOptions = { local: () => answer, cookies, baseURL: "/" }
  const openapi: GetOpenAPIDocumentOptions = { routes: [] }
  const issue: ValidationIssue = { in: "body", message: "required", path: ["name"] }
  expect([push, stream, options, openapi, issue].length).toBe(5)
})

test("hamur/app's createFetch takes AppFetchOptions, the base URL only; the server options are hamur/server's", () => {
  const options: app.AppFetchOptions = { baseURL: () => "/base/" }
  const local: "local" extends keyof app.AppFetchOptions ? false : true = true
  const taken: Parameters<typeof app.createFetch>[0] extends app.AppFetchOptions | undefined ? true : false = true
  expect([options.baseURL instanceof Function, local, taken]).toEqual([true, true, true])
})
