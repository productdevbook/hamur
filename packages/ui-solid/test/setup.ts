import { flush } from 'solid-js'
import { afterEach, beforeAll, beforeEach, expect } from 'vitest'
import { parkPointer } from '../../../tests/ui/src/browser/parkPointer'
import {
  enableReactivityDiagnostics,
  failOnDiagnostics,
  startCollectingDiagnostics,
  takeReactivityEvents,
} from './diagnostics'

// `SOLID_REACTIVITY_DIAGNOSTICS=1` runs every test with Solid's attribution engine on and prints
// each finding (timing findings left out) as a JSON line after the test that logged it, instead of
// failing on it: a survey of the suite (#268).
// The browser run has no `process`: the survey is a jsdom run.
const survey = typeof process !== 'undefined' && Boolean(process.env.SOLID_REACTIVITY_DIAGNOSTICS)

// Headless Chromium on Linux rests the pointer where the first fixture element renders
// (`tests/ui/browser-commands.mts`).
beforeAll(parkPointer)

beforeEach(() => {
  startCollectingDiagnostics()
  if (survey) {
    enableReactivityDiagnostics()
  }
})

afterEach(async () => {
  // Pending updates and their diagnostics land in this test, not in the next one.
  flush()
  await Promise.resolve()
  if (survey) {
    for (const event of takeReactivityEvents()) {
      const { code, nodeName, loc, data, message } = event
      // eslint-disable-next-line no-console
      console.log(
        `[reactivity] ${expect.getState().currentTestName}\n  ${JSON.stringify({ code, nodeName, loc, data, message })}`,
      )
    }
  }
  failOnDiagnostics()
})
