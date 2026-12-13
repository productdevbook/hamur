import { expect, test } from "bun:test"
import { mount } from "./mount.ts"
import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E6502 } from "hamur/diagnostics/test-utils/HAMUR_E6502"
import { HAMUR_E6504 } from "hamur/diagnostics/test-utils/HAMUR_E6504"

const COMPONENT = "app/components/Counter.vue"

test("mountSuspended takes a module path, never a component value", async () => {
  await expect(mount("vue", "/entry.ts", () => null)).rejects.toThrow(
    '@hamur/test-utils: mountSuspended needs a module path such as "app/components/Counter.vue"; a component value cannot be sent to the browser',
  )
  await expect(mount("vue", "/entry.ts", { name: "Counter" })).rejects.toThrow(
    "a component value cannot be sent to the browser",
  )
  await expect(mount("vue", "/entry.ts", () => null)).rejects.toMatchObject({ code: "HAMUR_E6503" })
})

test("mountSuspended props must be JSON values and name the first one that is not", async () => {
  const problem = (props: unknown) => mount("vue", "/entry.ts", COMPONENT, { props: props as Record<string, unknown> })
  await expect(problem({ onClick: () => {} })).rejects.toThrow(
    "@hamur/test-utils: mountSuspended props must be JSON values; props.onClick is a function",
  )
  await expect(problem({ items: [1, new Date(0)] })).rejects.toThrow(
    "@hamur/test-utils: mountSuspended props must be JSON values; props.items[1] is a Date",
  )
  await expect(problem({ "data-id": 1n })).rejects.toThrow(
    '@hamur/test-utils: mountSuspended props must be JSON values; props["data-id"] is a bigint',
  )
  await expect(problem({ ratio: Number.NaN })).rejects.toThrow(
    "@hamur/test-utils: mountSuspended props must be JSON values; props.ratio is NaN",
  )
  const loop: Record<string, unknown> = {}
  loop.self = loop
  await expect(problem({ loop })).rejects.toThrow(
    "@hamur/test-utils: mountSuspended props must be JSON values; props.loop.self is a circular reference",
  )
  await expect(problem([1])).rejects.toThrow(
    "@hamur/test-utils: mountSuspended props must be JSON values; props is not an object",
  )
  await expect(problem([1])).rejects.toMatchObject({ code: "HAMUR_E6501" })
})

test("the route stub and the mock factory refusals carry their codes", () => {
  const stub = new DiagnosticError(HAMUR_E6502, { value: '"Counter"' })
  expect(stub.code).toBe("HAMUR_E6502")
  expect(stub.text).toBe(
    '@hamur/test-utils: mountSuspended needs module paths in createRouteStub; "Counter" has a component value',
  )
  const factory = new DiagnosticError(HAMUR_E6504, { label: '"Counter"', file: "Counter.vue" })
  expect(factory.code).toBe("HAMUR_E6504")
  expect(factory.text).toContain('mockComponent("Counter", "test/mocks/Counter.vue")')
})
