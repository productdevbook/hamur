import { browserDescribe, browserTest, eachPreview } from "./runner.ts"

browserDescribe("Preact draft selection", () => {
  eachPreview(
    (_, target) => {
      browserTest(
        "a layout effect sees the selected state, cookie, entry and action instance together",
        target,
        async (page) => {
          await page.goto("/draft")
          await page.waitForText("first first first first")
          await page.click("Next draft")
          await page.waitForLines(["second second second second"])
        },
      )
    },
    ["preact"],
  )
})
