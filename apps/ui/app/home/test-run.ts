/**
 * One full run of the `ui verify` workflow: the tests that passed and the jobs that ran them.
 * `scripts/ui/docs/tests-from-verify.ts` writes the report from the run's own logs.
 * `scripts/ui/reports/tests-by-component.json` holds the part of a run that belongs to a component.
 */
import report from '../../../../scripts/ui/reports/test-run.json'

export interface TestRunJob {
  /** The job's name in the workflow. */
  name: string
  label: string
  does: string
  /** Seconds from the start of the run's first job. */
  start: number
  seconds: number
  passed: boolean
}

export interface TestRun {
  /** The run's id on GitHub. */
  id: number
  date: string
  failed: number
  /** Of all that passed, those that ran in Chromium. */
  chromium: number
  passed: Record<'react' | 'vue' | 'svelte' | 'angular' | 'solid' | 'web' | 'core', number>
  /** From the start of the first job to the end of the last. */
  seconds: number
  jobs: TestRunJob[]
}

export const TEST_RUN: TestRun = report
