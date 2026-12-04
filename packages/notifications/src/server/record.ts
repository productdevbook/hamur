import { appendFile, mkdir } from "node:fs/promises"
import { dirname } from "node:path"
import type { DeliveryRecord } from "../types.ts"

let last: Promise<void> = Promise.resolve()

/** Adds one line to `notifications.jsonl`, in the order of the calls. */
export function record(file: string, delivery: DeliveryRecord): Promise<void> {
  const line = `${JSON.stringify(delivery)}\n`
  const written = last.then(async () => {
    await mkdir(dirname(file), { recursive: true })
    await appendFile(file, line)
  })
  last = written.catch(() => undefined)
  return written
}
