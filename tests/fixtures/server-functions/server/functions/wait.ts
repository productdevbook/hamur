import { defineHandler } from "hamur/server"

const started = new Map<string, number>()
const aborted = new Map<string, number>()

export const waitForAbort = defineHandler({
  handler: (key: string, { signal }) =>
    new Promise<string>((resolve) => {
      started.set(key, Date.now())
      signal.addEventListener(
        "abort",
        () => {
          aborted.set(key, Date.now())
          resolve("aborted")
        },
        { once: true },
      )
    }),
})

export const waitState = defineHandler({
  handler: (key: string) => ({ started: started.has(key), aborted: aborted.get(key) ?? null }),
})
