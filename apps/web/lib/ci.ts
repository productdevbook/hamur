import run from "../data/ci-run.json" with { type: "json" }
import { namespaceMark } from "./namespace-mark.ts"
import { count, escapeHtml } from "./html.ts"

export interface CiJob {
  /** The job's name in the workflow. */
  name: string
  label: string
  /** Seconds from the start of the run's first job. */
  start: number
  seconds: number
  /** The tests it passed. */
  passed: number
}

/** One run of the `check` workflow on main, written by `scripts/ci-run.ts`. */
export interface CiRun {
  id: number
  date: string
  /** From the start of the first job to the end of the last. */
  seconds: number
  failed: number
  jobs: CiJob[]
}

export const CI_RUN: CiRun = run

export const NAMESPACE_URL = "https://namespace.so/?utm_source=oss&utm_campaign=hamur"
const ACTIONS_URL = "https://namespace.so/github-actions/?utm_source=oss&utm_campaign=hamur"

/** How long the run plays, in milliseconds. */
const PLAY = 3400

const duration = (seconds: number): string => (seconds < 60 ? `${seconds} s` : `${Math.round(seconds / 60)} min`)

const key = ({ name, label, start, seconds, passed }: CiJob): string =>
  `<li data-s="ok" data-at="${start}" data-d="${seconds}" data-p="${passed}" title="${escapeHtml(`${name}, ${duration(seconds)}${passed ? `, ${count(passed, "test")}` : ""}`)}" style="--d:${seconds};--c:${label.length};--t:${Math.round((seconds / CI_RUN.seconds) * PLAY)}ms">${escapeHtml(label)}</li>`

/** The CI run as keys above the footer, each as wide as its job was long; the big key plays it again. */
export function ciStrip(): string {
  const { jobs, seconds, failed } = CI_RUN
  const passed = jobs.reduce((sum, job) => sum + job.passed, 0)
  return `<section class="sv-ci" aria-label="The CI run behind Hamur Server" data-total="${passed}" data-end="${seconds}"><div class="sv-ci-case"><button type="button" class="sv-run" data-run><span class="sr">Namespace. </span>${namespaceMark("ci-mark")}<span data-run-label>Run CI again</span></button><ul class="sv-ci-keys">${jobs.map(key).join("")}</ul><div class="sv-ci-say"><b data-n>${passed.toLocaleString("en-US")}</b><p data-r>tests passed, ${failed} failed</p><p class="on"><span data-m>${jobs.length} jobs in ${Math.round(seconds / 60)} minutes on</span> <a class="u-cap" data-wide href="${escapeHtml(ACTIONS_URL)}">Namespace <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9l6-6M4 3h5v5"/></svg></a></p></div><span class="sr" role="status" data-ci-status></span></div></section>`
}
