import { DiagnosticError } from "hamur/server/internal"
import { readFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { useTestContext } from "hamur/test"
import { useTestLoader } from "hamur/test/internal"
import type { DeliveryRecord, NotificationName } from "./types.ts"
import { HAMUR_E6817 } from "./diagnostics/HAMUR_E6817.ts"

async function recordFile(): Promise<string> {
  try {
    return join(dirname(useTestContext().outputDir), ".hamur", "notifications.jsonl")
  } catch {}
  try {
    return join((await useTestLoader()).hamur.options.buildDir, "notifications.jsonl")
  } catch (error) {
    throw new DiagnosticError(
      HAMUR_E6817,
      {
        text: "@hamur/notifications/test: no deliveries to read; call setup() from hamur/test in this file or run the tests with the hamur/test/preload",
      },
      { cause: error },
    )
  }
}

/** The deliveries the test app recorded, oldest first; `name` keeps one notification's. */
export async function sentNotifications(options: { name?: NotificationName } = {}): Promise<DeliveryRecord[]> {
  let text: string
  try {
    text = await readFile(await recordFile(), "utf8")
  } catch (error) {
    if ((error as { code?: string }).code === "ENOENT") return []
    throw error
  }
  const deliveries = text
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as DeliveryRecord)
  return options.name === undefined ? deliveries : deliveries.filter(({ name }) => name === options.name)
}
