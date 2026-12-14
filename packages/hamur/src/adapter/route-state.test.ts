import { expect, test } from "bun:test"
import { createError } from "../app/error.ts"
import { routeStateOf } from "./index.ts"

test("status is 200 without an error or a payload status, the payload's status when it has one, and the error page's status over both", () => {
  expect(routeStateOf({ app: {}, payload: {} }).status).toBe(200)
  expect(routeStateOf({ app: {}, payload: { status: 203 } }).status).toBe(203)
  expect(
    routeStateOf({ app: {}, payload: { status: 203 }, tree: { error: createError({ status: 404 }) } }).status,
  ).toBe(404)
  expect(routeStateOf({}).status).toBe(200)
})

test("error is the error page's useError() value", () => {
  const error = createError({ status: 418, message: "teapot", data: { a: 1 } })
  expect(routeStateOf({ app: {}, payload: {}, tree: { error } }).error).toEqual({
    status: 418,
    message: "teapot",
    url: "",
    data: { a: 1 },
  })
  expect(routeStateOf({ app: {}, payload: {}, tree: {} }).error).toBeUndefined()
})

test("renderMode is prerendered for a marked payload, spa for a shell that was not server rendered and ssr otherwise", () => {
  expect(routeStateOf({ app: {}, payload: { serverRendered: true } }).renderMode).toBe("ssr")
  expect(routeStateOf({ app: {}, payload: {} }).renderMode).toBe("ssr")
  expect(routeStateOf({ app: {}, payload: { serverRendered: false } }).renderMode).toBe("spa")
  expect(routeStateOf({ app: {}, payload: { serverRendered: true, prerendered: true } }).renderMode).toBe("prerendered")
})

test("a client navigation keeps the page load's mode, except that a payload file or a prerendered load says prerendered for that render only", () => {
  const spa = {}
  expect(routeStateOf({ app: spa, payload: { serverRendered: false } }).renderMode).toBe("spa")
  expect(routeStateOf({ app: spa, payload: { serverRendered: false, route: "next" } }).renderMode).toBe("spa")
  const live = {}
  expect(routeStateOf({ app: live, payload: { serverRendered: true } }).renderMode).toBe("ssr")
  expect(routeStateOf({ app: live, payload: { serverRendered: false, route: "next" } }).renderMode).toBe("ssr")
  expect(routeStateOf({ app: live, payload: { serverRendered: false, prerendered: true } }).renderMode).toBe(
    "prerendered",
  )
  expect(routeStateOf({ app: live, payload: { serverRendered: false } }).renderMode).toBe("ssr")
})

test("an error without toJSON and without a numeric status still gives a 500 value", () => {
  const state = routeStateOf({ app: {}, payload: {}, tree: { error: new Error("plain") as never } })
  expect(state.status).toBe(500)
  expect(state.error).toEqual({ status: 500, message: "plain", url: "" })
})

test("error is what useError() gives: the app's error store when it holds a value, else the error's JSON", () => {
  const error = createError({ status: 500, message: "boom" })
  const held = { status: 500, message: "boom", url: "/", stack: "Error: boom\n    at x" }
  expect(routeStateOf({ app: { error: { get: () => held } }, payload: {}, tree: { error } }).error).toBe(held)
  expect(routeStateOf({ app: { error: { get: () => undefined } }, payload: {}, tree: { error } }).error).toEqual({
    status: 500,
    message: "boom",
    url: "",
  })
})

test('state, key and navigationType come from the route; {}, "" and initial without them', () => {
  expect(routeStateOf({ route: { state: { a: 1 }, key: "k", navigationType: "pop" } })).toMatchObject({
    state: { a: 1 },
    key: "k",
    navigationType: "pop",
  })
  expect(routeStateOf({})).toMatchObject({ state: {}, key: "", navigationType: "initial" })
})

test("error is the caught entry's error while a route boundary or a not-found component renders, for every level above it too", () => {
  const caught = { status: 404, message: "Not Found", url: "/x" }
  const components = [
    { id: "layout:default" },
    { id: ":not-found", caught: "not-found" as const, props: { error: caught } },
  ]
  expect(routeStateOf({ app: {}, payload: {}, tree: { components } }).error).toBe(caught)
  expect(routeStateOf({ app: {}, payload: {}, tree: { components: [{ id: "page" }] } }).error).toBeUndefined()
})

test("error stays undefined above a route boundary that caught a render error, as the server rendered those levels", () => {
  const error = { status: 500, message: "broke", url: "/dash/broken" }
  const components = [{ id: "dash" }, { id: "dash-broken:error", caught: "error" as const, props: { error } }]
  const payload = { boundary: { id: "dash-broken:error", error, render: true } }
  expect(routeStateOf({ app: {}, payload, tree: { components } }).error).toBeUndefined()
  expect(
    routeStateOf({ app: {}, payload: { boundary: { id: "dash-broken:error", error } }, tree: { components } }).error,
  ).toBe(error)
})
