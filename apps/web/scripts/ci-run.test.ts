import { expect, test } from "bun:test"
import { CI_RUN } from "../lib/ci.ts"
import { ciRunOf, labelOf, testsIn, type ApiJob } from "./ci-run.ts"

const log = [
  "2026-12-20T10:00:00.0000000Z bun test v1.5.0",
  "2026-12-20T10:01:00.0000000Z  120 pass",
  "2026-12-20T10:01:00.0000000Z  3 skip",
  "2026-12-20T10:01:00.0000000Z  1 todo",
  "2026-12-20T10:01:00.0000000Z  0 fail",
  "2026-12-20T10:01:00.0000000Z  400 expect() calls",
  "2026-12-20T10:02:00.0000000Z  5 pass\r",
  "2026-12-20T10:02:00.0000000Z  2 fail\r",
].join("\n")

const job = (id: number, name: string, from: string, to: string): ApiJob => ({
  id,
  name,
  conclusion: "success",
  started_at: `2026-12-20T${from}Z`,
  completed_at: `2026-12-20T${to}Z`,
})

test("testsIn adds up every bun test run of a log, with and without skipped tests", () => {
  expect(testsIn(log)).toEqual({ passed: 125, failed: 2 })
  expect(testsIn("nothing ran")).toEqual({ passed: 0, failed: 0 })
})

test("labelOf shortens the name of a job, and a job it does not know is an error", () => {
  expect(["gate", "check (2)", "check-macos (1)", "conformance (bun aws-lambda)"].map(labelOf)).toEqual([
    "Gate",
    "Check 2",
    "macOS 1",
    "Bun, Lambda",
  ])
  expect(() => labelOf("brand-new")).toThrow('The job "brand-new" has no name on its key')
})

test("ciRunOf counts from the first job and puts the jobs in the order they started, the longer one first", () => {
  const jobs = [
    job(1, "check (1)", "10:01:00", "10:09:00"),
    job(2, "gate", "10:00:00", "10:01:00"),
    job(3, "webkit", "10:01:00", "10:10:00"),
  ]
  expect(ciRunOf({ id: 7, created_at: "2026-12-20T09:59:58Z" }, jobs, new Map([[1, log]]))).toEqual({
    id: 7,
    date: "2026-12-20",
    seconds: 600,
    failed: 2,
    jobs: [
      { name: "gate", label: "Gate", start: 0, seconds: 60, passed: 0 },
      { name: "webkit", label: "WebKit", start: 60, seconds: 540, passed: 0 },
      { name: "check (1)", label: "Check 1", start: 60, seconds: 480, passed: 125 },
    ],
  })
})

test("the run on the pages is one whole run with tests in it", () => {
  expect(CI_RUN.jobs.length).toBeGreaterThan(10)
  expect(CI_RUN.jobs.every(({ start, seconds }) => start >= 0 && start + seconds <= CI_RUN.seconds)).toBe(true)
  expect(CI_RUN.jobs.reduce((sum, { passed }) => sum + passed, 0)).toBeGreaterThan(10_000)
})
