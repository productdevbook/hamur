/**
 * One full run of every suite, `bun scripts/ui/test-all.ts` on 2026-12-23: the totals it printed.
 * `scripts/ui/reports/tests-by-component.json` holds the part of a run that belongs to a component.
 */
export const TEST_RUN = {
  date: '2026-12-23',
  failed: 0,
  /** Of all that passed, those that ran in Chromium. */
  chromium: 132_664,
  passed: {
    react: 39_879,
    vue: 48_025,
    svelte: 48_231,
    angular: 41_084,
    solid: 44_429,
    web: 24_462,
    core: 13_457,
  },
}
