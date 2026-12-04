import { defineTask, useStorage } from "hamur/server"

const daysInput = {
  "~standard": {
    version: 1 as const,
    vendor: "docs",
    validate: (value: unknown) => {
      if (value === undefined) return { value: { days: 30 } }
      const days = (value as { days?: unknown }).days
      return typeof days === "number" && days > 0
        ? { value: { days } }
        : { issues: [{ message: "days must be a positive number", path: ["days"] }] }
    },
  },
}

export default defineTask({
  description: "Delete cached reports older than a number of days",
  input: daysInput,
  async run({ days }: { days: number }, ctx) {
    const reports = useStorage("reports")
    const keys = await reports.getKeys()
    ctx.log.info("cleaning", { days, keys: keys.length })
    return { checked: keys.length }
  },
})
