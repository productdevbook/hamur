import { expect, test } from "bun:test"
import { insertDoorLine } from "./door-line.ts"

const explicit = 'export { hello } from "./hello.ts"\n'
const add = (door: string | undefined, ...names: string[]) =>
  names.reduce((text, name) => insertDoorLine(text, `./${name}.ts`), door)

test("three handlers added in any order give one door", () => {
  const orders = [
    ["a", "b", "c"],
    ["c", "a", "b"],
    ["b", "c", "a"],
    ["c", "b", "a"],
  ]
  for (const order of orders)
    expect(add(explicit, ...order)).toBe(
      `${explicit}export * from "./a.ts"\nexport * from "./b.ts"\nexport * from "./c.ts"\n`,
    )
})

test("explicit lines stay in place and the new line follows them", () => {
  const door = 'export { z } from "./z.ts"\nexport { a } from "./a.ts"\n'
  expect(insertDoorLine(door, "./m.ts")).toBe(`${door}export * from "./m.ts"\n`)
})

test("a star line sorts among star lines only, around explicit ones", () => {
  const door = 'export * from "./b.ts"\nexport { z } from "./z.ts"\nexport * from "./d.ts"\n'
  expect(insertDoorLine(door, "./c.ts")).toBe(
    'export * from "./b.ts"\nexport { z } from "./z.ts"\nexport * from "./c.ts"\nexport * from "./d.ts"\n',
  )
  expect(insertDoorLine(door, "./a.ts")).toBe(
    'export * from "./a.ts"\nexport * from "./b.ts"\nexport { z } from "./z.ts"\nexport * from "./d.ts"\n',
  )
})

test("a door with no export-from line gets the line at the end", () => {
  expect(insertDoorLine("// handlers\n", "./a.ts")).toBe('// handlers\nexport * from "./a.ts"\n')
  expect(insertDoorLine("// handlers", "./a.ts")).toBe('// handlers\nexport * from "./a.ts"\n')
})

test("a missing or empty door becomes the line", () => {
  expect(insertDoorLine(undefined, "./a.ts")).toBe('export * from "./a.ts"\n')
  expect(insertDoorLine("", "./a.ts")).toBe('export * from "./a.ts"\n')
})

test("the semicolon follows the door's last statement", () => {
  expect(insertDoorLine('export { a } from "./a.ts";\n', "./b.ts")).toBe(
    'export { a } from "./a.ts";\nexport * from "./b.ts";\n',
  )
})

test("a multi-line explicit export is not split", () => {
  const door = 'export {\n  a,\n  b,\n} from "./ab.ts"\n'
  expect(insertDoorLine(door, "./c.ts")).toBe(`${door}export * from "./c.ts"\n`)
})
