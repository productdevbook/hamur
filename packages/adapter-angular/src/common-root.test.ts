import { expect, test } from "bun:test"
import { posix, win32 } from "node:path"
import { commonRoot } from "./common-root.ts"

const catching = (run: () => unknown): Error => {
  try {
    run()
  } catch (error) {
    return error as Error
  }
  throw new Error("did not throw")
}

test("the root of folders on one drive is the nearest folder that holds them", () => {
  expect(commonRoot(["D:\\a\\hamur\\apps\\web", "D:\\a\\hamur\\packages\\adapter-angular"], win32)).toBe("D:\\a\\hamur")
  expect(commonRoot(["d:\\a\\app", "D:\\a\\lib"], win32)).toBe("d:\\a")
  expect(commonRoot(["/work/app", "/work/packages/ui", "/work/layers/x"], posix)).toBe("/work")
  expect(commonRoot(["/work/app"], posix)).toBe("/work/app")
})

test("folders on two drives fail with HAMUR_E4613 naming both drives", () => {
  const error = catching(() =>
    commonRoot(["C:\\Temp\\app", "D:\\a\\hamur\\packages\\adapter-angular"], win32),
  )
  expect(error.message).toStartWith("HAMUR_E4613 ")
  expect(error.message).toContain("C:\\")
  expect(error.message).toContain("D:\\")
})
