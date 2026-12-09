import { expect, test } from "bun:test"
import { slashPath } from "./slash-path.ts"

test("a Windows path from the root is written with /, a POSIX one as it is", () => {
  expect(slashPath("app\\pages\\posts\\[id].ts")).toBe("app/pages/posts/[id].ts")
  expect(slashPath("app/pages/about.ts")).toBe("app/pages/about.ts")
  expect(slashPath("..\\layers\\base\\app\\app.config.js")).toBe("../layers/base/app/app.config.js")
})
