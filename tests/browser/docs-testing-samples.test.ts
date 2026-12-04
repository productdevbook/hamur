import { expect, test } from "bun:test"
import { hasBrowser } from "../../packages/hamur/src/test/index.ts"
import { runTestingSample, TESTING_APPS } from "../utils/docs-samples.ts"
import { runnerEnabled } from "./runner.ts"

const TIMEOUT = 600_000
const enabled = runnerEnabled() && hasBrowser()

for (const app of TESTING_APPS) {
  test.skipIf(!enabled)(
    `the ${app} sample app of the testing guide passes its browser test`,
    async () => {
      const files = [app === "html" ? "./test/browser.test.ts" : "./test/counter.test.ts"]
      expect(await runTestingSample(app, { browser: true, files })).toMatchObject({ code: 0 })
    },
    TIMEOUT,
  )
}
