import { basename } from "node:path"

/** A test file that took longer than this in `tests/timings/check.json` is named `<name>.slow.test.ts`. */
export const SLOW_AFTER_MS = 60_000

export const isSlowTest = (file: string): boolean => /\.slow\.(?:test|spec)\.[cm]?[jt]sx?$/.test(file)

/** One line for each test file over `SLOW_AFTER_MS` that has no `.slow.` in its name; `exists` leaves out the files that are gone. */
export function slowTestProblems(
  times: Record<string, number>,
  exists: (file: string) => boolean,
  timings = "tests/timings/check.json",
): string[] {
  return Object.entries(times)
    .filter(([file, ms]) => ms > SLOW_AFTER_MS && !isSlowTest(file) && exists(file))
    .map(([file, ms]) => {
      const renamed = basename(file).replace(/[._](test|spec)\./, ".slow.$1.")
      return `${file} took ${Math.round(ms / 1000)} s in ${timings}; rename it ${renamed}`
    })
}
