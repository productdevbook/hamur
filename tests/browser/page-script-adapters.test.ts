import { expect } from "bun:test"
import { expectCopyWorks, expectLog } from "./page-scripts.ts"
import { browserDescribe, browserTest, eachPreview } from "./runner.ts"

browserDescribe("page scripts in every adapter", () => {
  eachPreview((_library, target) => {
    browserTest(
      "/page-script runs its script after load and after a client navigation back to it, and the cleanup runs on the way out",
      target,
      async (page) => {
        await page.goto("/page-script")
        const log = ["top", "start /page-script"]
        await expectLog(page, log)
        await expectCopyWorks(page)

        await page.click("Leave page script")
        await page.waitForPage("About", "/about")
        log.push("stop")
        await expectLog(page, log)

        await page.back()
        await page.waitForPage("Page script", "/page-script")
        log.push("start /page-script")
        await expectLog(page, log)
        await expectCopyWorks(page)
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest("/page-script-static, a script-free page, runs its script", target, async (page) => {
      await page.gotoScriptFree("/page-script-static")
      await expectLog(page, ["top", "start /page-script-static"])
      await expectCopyWorks(page)
      expect(page.problems()).toEqual([])
    })
  })
})
