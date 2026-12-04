import { expect, test } from "bun:test"
import { runTestingSample, TESTING_APPS } from "../../tests/utils/docs-samples.ts"

const TIMEOUT = 600_000

for (const app of TESTING_APPS) {
  test(
    `the ${app} sample app of the testing guide passes its own bun test`,
    async () => {
      expect(await runTestingSample(app, { browser: false })).toMatchObject({ code: 0 })
    },
    TIMEOUT,
  )
}
