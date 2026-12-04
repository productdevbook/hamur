import { expect, test } from "bun:test"
import type { VirtualRow } from "../dev/virtual.ts"
import { filterVirtual, inspectURL } from "./inspect.ts"

const rows: VirtualRow[] = [
  { id: "#hamur/routes", source: "" },
  { id: "#hamur/Client-Entry", source: "" },
  { id: ".hamur/types/routes.d.ts", source: "", file: ".hamur/types/routes.d.ts" },
]

test("the filter keeps the ids holding the text, ignoring case and spaces", () => {
  expect(filterVirtual(rows, " client ").map(({ id }) => id)).toEqual(["#hamur/Client-Entry"])
  expect(filterVirtual(rows, "").length).toBe(3)
  expect(filterVirtual(rows, "nothing")).toEqual([])
})

test("the frame points at the inspect route below the base URL and carries the panel theme", () => {
  expect(inspectURL("/", undefined)).toBe("/_hamur/inspect")
  expect(inspectURL("/docs/", "dark")).toBe("/docs/_hamur/inspect?theme=dark")
  expect(inspectURL("/docs/", "sepia")).toBe("/docs/_hamur/inspect")
})
