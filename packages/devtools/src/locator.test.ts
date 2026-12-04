import { expect, test } from "bun:test"
import { describeIsland, nearestLocation, parseLocation } from "./locator.ts"

interface Fake {
  getAttribute(name: string): string | null
  closest(selector: string): Fake | null
  parentElement: Fake | null
}

const fake = (attribute: string | undefined, parentElement: Fake | null = null): Fake => {
  const self: Fake = {
    getAttribute: (name) => (name === "data-hamur-src" && attribute !== undefined ? attribute : null),
    closest: () => (attribute !== undefined ? self : (parentElement?.closest("[data-hamur-src]") ?? null)),
    parentElement,
  }
  return self
}

test("parseLocation reads <file>:<line>:<column> and keeps colons in the file", () => {
  expect(parseLocation("app/pages/index.tsx:12:5")).toEqual({ file: "app/pages/index.tsx", line: 12, column: 5 })
  expect(parseLocation("C:/app/pages/index.tsx:3:9")).toEqual({ file: "C:/app/pages/index.tsx", line: 3, column: 9 })
  for (const value of ["", "app/pages/index.tsx", "app/pages/index.tsx:12", "app/pages/index.tsx:a:b", null, undefined])
    expect(parseLocation(value)).toBeUndefined()
})

test("nearestLocation takes the element's own locator, else the nearest ancestor's, and skips a value it cannot read", () => {
  const page = fake("app/pages/index.tsx:3:5")
  const bare = fake(undefined, page)
  const broken = fake("nonsense", page)
  expect(nearestLocation(bare as unknown as Element)).toEqual({
    element: page as unknown as Element,
    location: { file: "app/pages/index.tsx", line: 3, column: 5 },
  })
  expect(nearestLocation(page as unknown as Element)?.element).toBe(page as unknown as Element)
  expect(nearestLocation(broken as unknown as Element)?.element).toBe(page as unknown as Element)
  expect(nearestLocation(fake(undefined) as unknown as Element)).toBeUndefined()
  expect(nearestLocation(null)).toBeUndefined()
})

test("describeIsland names the component by the last segment of its chunk key and defaults the directive to load", () => {
  expect(describeIsland("#hamur-chunk/islands/Counter", "visible")).toEqual({ name: "Counter", directive: "visible" })
  expect(describeIsland("#hamur-chunk/islands/Player", "media:(min-width: 600px)")).toEqual({
    name: "Player",
    directive: "media:(min-width: 600px)",
  })
  expect(describeIsland("#hamur-chunk/islands/Eager", null)).toEqual({ name: "Eager", directive: "load" })
  expect(describeIsland(null, null)).toEqual({ name: "unknown", directive: "load" })
})
