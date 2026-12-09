import { afterEach, beforeAll } from 'vitest'
import { parkPointer } from '../browser/parkPointer'
import { reset as resetLoggedErrors } from '../../../../packages/ui-utils/src/error'
import { reset as resetLoggedWarnings } from '../../../../packages/ui-utils/src/warn'

// The upstream setup (`test/setupVitest.ts`) clears the deduplicated errors and warnings after
// every test: a warning a test expects (`toWarnDev`) must not have been logged by an earlier one.
afterEach(() => {
  resetLoggedErrors()
  resetLoggedWarnings()
})

// Several upstream files do not move the pointer away from the corner where the first fixture
// element renders (`browser-commands.mts`).
beforeAll(parkPointer)

// The upstream tests run with `@mui/internal-test-utils/setupVitest`, which gives jsdom a minimal
// `Touch` (not yet supported: https://github.com/jsdom/jsdom/issues/2152); the Slider tests build
// their touch events with it. The neutral layer does not load that module, so it installs the same.
if (typeof window !== 'undefined' && window.navigator.userAgent.includes('jsdom')) {
  interface TouchInit {
    identifier: number
    pageX?: number
    pageY?: number
    clientX?: number
    clientY?: number
  }

  ;(window as unknown as { Touch?: unknown }).Touch ??= class Touch {
    constructor(private readonly instance: TouchInit) {}
    get identifier() {
      return this.instance.identifier
    }
    get pageX() {
      return this.instance.pageX
    }
    get pageY() {
      return this.instance.pageY
    }
    get clientX() {
      return this.instance.clientX
    }
    get clientY() {
      return this.instance.clientY
    }
  }
}
