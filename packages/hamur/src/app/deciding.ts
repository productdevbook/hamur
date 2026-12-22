let decisions = 0
let running = 0

/** How many times code that may change who asks started or ended so far. */
export const decided = (): number => decisions

/** Whether such code runs now. */
export const isDeciding = (): boolean => running > 0

/**
 * Runs code of the app that may change who asks for data: middleware, a guard, a blocker, a hook before a navigation. What was
 * fetched ahead before it started, or before it ended, is of before it, whatever becomes of its navigation.
 */
export function deciding<T>(run: () => T): T {
  decisions++
  running++
  const end = () => {
    decisions++
    running--
  }
  let result: T
  try {
    result = run()
  } catch (error) {
    end()
    throw error
  }
  if (typeof (result as { then?: unknown } | null | undefined)?.then === "function")
    void Promise.resolve(result).then(end, end)
  else end()
  return result
}
