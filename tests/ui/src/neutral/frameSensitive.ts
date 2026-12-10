/**
 * Upstream tests that wait for a transient state (a size that is set for a frame or two, a
 * mid-transition snapshot) right after an interaction or a `findBy`. The Svelte, Vue and Angular
 * hosts wait a macrotask and one more frame after every interaction and `findBy` (React's `act` renders for longer
 * than a frame, the hosts flush in microtasks), and on a loaded machine that frame is when the
 * transient state passes. These tests run without those waits (`harness.skipFrameWait`, `harness.skipMacrotaskWait`); their
 * assertions are upstream's.
 */
export const frameSensitiveTests = [
  'does not let a previously hovered trigger reapply popup sizes after a later switch',
  'does not let interrupted mutation resizing reapply popup sizes after a later switch',
  'keeps the closing panel visible until its exit transition completes when switching items',
]
