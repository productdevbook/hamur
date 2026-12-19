import { expect, test } from "bun:test"
import { dataModule } from "./data-module.ts"

test("the module exports the value as JSON holds it, whatever its text", async () => {
  const value = [
    { id: "a", body: "quotes \" ' ` ${x} \\ \n \u2028 \u2029 </script> çığ 🍞", n: 1.5, list: [null, true] },
    JSON.parse('{ "__proto__": "a key" }'),
  ]
  const source = dataModule(value)
  expect(source).toStartWith('export default JSON.parse("')
  const { default: read } = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`)
  expect(read).toEqual(value)
  expect(Object.hasOwn(read[1], "__proto__")).toBe(true)
})

test("a named value is an export beside the default one", async () => {
  const source = dataModule(["a"], { generated: [["title"]] })
  const read = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`)
  expect({ ...read }).toEqual({ default: ["a"], generated: [["title"]] })
})
