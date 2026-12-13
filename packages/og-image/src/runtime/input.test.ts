import { expect, test } from "bun:test"
import { resolveCall, type CallDefaults } from "./input.ts"

const DEFAULTS: CallDefaults = { template: "Default", width: 1200, height: 630, names: ["Default", "Post"] }

test("a call with no input takes the module's template and size", () => {
  expect(resolveCall({}, DEFAULTS)).toEqual({ template: "Default", props: {}, width: 1200, height: 630 })
})

test("a call keeps its template, props, alt and size, dropping undefined properties as JSON does", () => {
  expect(
    resolveCall(
      {
        template: "Post",
        props: { title: "A", author: undefined, tags: ["x"], n: 1, on: true, none: null },
        alt: "Alt",
        width: 800,
        height: 400,
      },
      DEFAULTS,
    ),
  ).toEqual({
    template: "Post",
    props: { title: "A", tags: ["x"], n: 1, on: true, none: null },
    alt: "Alt",
    width: 800,
    height: 400,
  })
})

test("an unknown template name fails at the call, naming the templates there are", () => {
  expect(() => resolveCall({ template: "X" }, DEFAULTS)).toThrow(
    'og-image: no template "X" in app/og/ (have: Default, Post)',
  )
  expect(() => resolveCall({ template: "X" }, DEFAULTS)).toThrow(expect.objectContaining({ code: "HAMUR_E6112" }))
})

test("props that JSON cannot carry fail at the call with the path of the first one", () => {
  expect(() => resolveCall({ template: "Post", props: { render: () => "" } }, DEFAULTS)).toThrow(
    'og-image: props of "Post" must be JSON values (got a function at props.render)',
  )
  expect(() => resolveCall({ template: "Post", props: { list: [1, new Date(0)] } }, DEFAULTS)).toThrow(
    'og-image: props of "Post" must be JSON values (got a Date at props.list[1])',
  )
  expect(() => resolveCall({ template: "Post", props: { "a-b": { n: Number.NaN } } }, DEFAULTS)).toThrow(
    'og-image: props of "Post" must be JSON values (got the number NaN at props["a-b"].n)',
  )
  expect(() => resolveCall({ template: "Post", props: { list: [undefined] } }, DEFAULTS)).toThrow(
    'og-image: props of "Post" must be JSON values (got undefined at props.list[0])',
  )
  expect(() => resolveCall({ template: "Post", props: { big: 1n } }, DEFAULTS)).toThrow(
    'og-image: props of "Post" must be JSON values (got a bigint at props.big)',
  )
  expect(() => resolveCall({ template: "Post", props: { big: 1n } }, DEFAULTS)).toThrow(
    expect.objectContaining({ code: "HAMUR_E6114" }),
  )
  expect(() => resolveCall({ template: "Post", props: [] as never }, DEFAULTS)).toThrow(
    expect.objectContaining({ code: "HAMUR_E6113" }),
  )
  expect(() => resolveCall({ alt: 1 as never }, DEFAULTS)).toThrow(expect.objectContaining({ code: "HAMUR_E6116" }))
})

test("a width or height that is no integer from 1 to 16384 fails at the call", () => {
  expect(() => resolveCall({ width: 0 }, DEFAULTS)).toThrow(
    "og-image: width must be an integer from 1 to 16384 (got 0)",
  )
  expect(() => resolveCall({ height: 16385 }, DEFAULTS)).toThrow(
    "og-image: height must be an integer from 1 to 16384 (got 16385)",
  )
  expect(() => resolveCall({ width: 1.5 }, DEFAULTS)).toThrow(
    "og-image: width must be an integer from 1 to 16384 (got 1.5)",
  )
  expect(() => resolveCall({ width: 1.5 }, DEFAULTS)).toThrow(expect.objectContaining({ code: "HAMUR_E6115" }))
})
