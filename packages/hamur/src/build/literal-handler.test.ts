import { expect, test } from "bun:test"
import { literalHandler } from "./literal-handler.ts"

const moduleFor = (handler: string, extra = "") => `import { defineHandler } from "hamur/server"
export const hello = defineHandler({method: "GET",route: "/hello", handler: ${handler}${extra}});`

test("a complete module may return nested JSON with comments and trailing commas", () => {
  expect(literalHandler(moduleFor("() => ({ /* comment */ a: [true, false, null, -2.5, 'text',], })"))).toBe("hello")
  expect(literalHandler(moduleFor('()=>["a, b", {key:42}]'))).toBe("hello")
})
test("dynamic syntax, additional options, wrappers and incomplete modules stay on the request pipeline", () => {
  for (const source of [
    "()=>all",
    "()=>[x]",
    "()=>({x})",
    "()=>({x: Date.now()})",
    "()=>({[name]: true})",
    "()=>({get now(){return 1}})",
    "()=>({...row})",
    "(x)=>[x]",
    "()=>[1,,2]",
    "()=>[1n]",
    "()=>[`hello ${x}`]",
    "()=>({__proto__:null})",
    "()=>{return [1]}",
  ]) {
    expect(literalHandler(moduleFor(source))).toBeUndefined()
  }
  const code = moduleFor("()=>[true]")
  expect(literalHandler(code.replace("hamur/server", "./wrapper"))).toBeUndefined()
  expect(literalHandler(code + "run()")).toBeUndefined()
  expect(literalHandler(moduleFor("()=>[true]", ", authorize: {}"))).toBeUndefined()
  expect(literalHandler(moduleFor("()=>[true]", ", handler: () => [user]"))).toBeUndefined()
})
