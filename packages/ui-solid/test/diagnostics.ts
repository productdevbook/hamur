import { OBSERVE } from 'solid-js'
import type { DiagnosticEvent } from 'solid-js'
import { attribution } from 'solid-js/attribution'
import { onTestFinished } from 'vitest'

/**
 * Solid's dev diagnostics (`STRICT_READ_UNTRACKED`, `REACTIVE_WRITE_IN_OWNED_SCOPE`,
 * `UNCOMMITTED_INPUT_OVERWRITTEN`, …) arrive on a structured channel as well as on the console.
 * `test/setup.ts` collects the warnings and errors per test and fails the test that leaves any;
 * a test that provokes one on purpose takes it with `takeDiagnostics()`.
 */
const collected: DiagnosticEvent[] = []
let unsubscribe: (() => void) | undefined

export function startCollectingDiagnostics() {
  collected.length = 0
  unsubscribe = OBSERVE?.diagnostics.subscribe((event) => {
    // `info` is advisory (a structural fact that is not presumptively a bug).
    if (event.severity !== 'info') {
      collected.push(event)
    }
  })
}

/** The diagnostics logged so far, removed from the list so that the test does not fail on them. */
export function takeDiagnostics() {
  return collected.splice(0)
}

/** Stops collecting and throws when the test left a diagnostic behind. */
export function failOnDiagnostics() {
  unsubscribe?.()
  unsubscribe = undefined
  const left = collected.splice(0)
  if (left.length > 0) {
    throw new Error(
      `The test logged ${left.length} Solid dev diagnostic(s):\n` +
        left.map((event) => `  ${event.message}`).join('\n'),
    )
  }
}

// Findings that measure time: they depend on the machine and on a cold first render.
const TIMING_CODES = new Set(['HOT_SCOPE_TIME', 'HOT_SCOPE_RERUNS'])

/**
 * Turns on Solid's attribution engine for the current test, which adds the reactivity findings
 * (`EFFECT_WRITES_OWN_SOURCE`, `EFFECT_RELAY_TEAR`, `UNSTABLE_MEMO_OUTPUT`, …) to the channel.
 * `takeReactivityDiagnostics()` then returns what was logged, without the timing findings.
 */
export function enableReactivityDiagnostics() {
  const disable = attribution.enable({ log: false })
  onTestFinished(disable)
}

/** The findings logged so far, without the timing findings; all of them are taken. */
export function takeReactivityEvents() {
  return takeDiagnostics().filter((event) => !TIMING_CODES.has(event.code))
}

/** The codes logged so far, without the timing findings; all of them are taken. */
export function takeReactivityDiagnostics() {
  return takeReactivityEvents().map((event) => `${event.code}: ${event.message}`)
}

/** Whether the channel exists, which it does in Solid's development and observe builds only. */
export const diagnosticsAvailable = OBSERVE !== undefined
