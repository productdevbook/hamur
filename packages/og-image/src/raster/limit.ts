/** How long one image may take to load and be captured. */
export const LOAD_TIMEOUT = 10_000

/** The most images rendered at once, as tabs of the one browser. */
export const MAX_RENDERS = 4

/** Runs at most `max` tasks at once; the others wait in call order. */
export function createLimit(max: number): <T>(task: () => Promise<T>) => Promise<T> {
  let active = 0
  const waiting: Array<() => void> = []
  return async (task) => {
    while (active >= max) await new Promise<void>((resolve) => waiting.push(resolve))
    active++
    try {
      return await task()
    } finally {
      active--
      waiting.shift()?.()
    }
  }
}

/** `work`, or a rejection with `message` (read when the time is up) once `ms` passed. */
export function withTimeout<T>(work: Promise<T>, ms: number, message: string | (() => string)): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(typeof message === "string" ? message : message())), ms)
  })
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer))
}

/** The message of an image that did not settle in time, with what it was still waiting for when the rasteriser knows it. */
export function loadTimeoutMessage(page: string, template: string, ms: number, waiting?: string): string {
  return `og-image: ${page}: template ${JSON.stringify(template)} did not finish loading in ${ms / 1000} s${waiting ? ` (waiting for ${waiting})` : ""}`
}
