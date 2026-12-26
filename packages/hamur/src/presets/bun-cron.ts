import { cronMatches, nextRun, parseCron, type ScheduledTask } from "../server/cron.ts"
import { runScheduled } from "../server/task.ts"

/** What `startCron` schedules with; tests pass fakes. */
export interface CronRuntime {
  cron: (schedule: string, handler: () => unknown, options: { tz: string }) => { stop(): unknown; unref(): unknown }
  now: () => number
  run: typeof runScheduled
}

const MINUTE = 60_000

/**
 * One `Bun.cron` per schedule in UTC. Bun's callback gets no planned time: `ctx.scheduledTime` is the minute it fires
 * in when that minute is one of the expression's, else (a fire delayed past its minute) the time computed after the last run.
 */
export function startCron(
  schedules: readonly ScheduledTask[],
  runtime: CronRuntime = { cron: Bun.cron, now: () => Date.now(), run: runScheduled },
): () => void {
  const jobs = schedules.map((schedule) => {
    const cron = parseCron(schedule.schedule)
    let planned = nextRun(cron, runtime.now())
    const fire = () => {
      const minute = Math.floor(runtime.now() / MINUTE) * MINUTE
      // A rejected callback is an `unhandledRejection` that ends the process; `runScheduled` never rejects.
      return runtime.run(schedule.cron, schedule.tasks, cronMatches(cron, minute) ? minute : planned).then(() => {
        planned = nextRun(cron, runtime.now())
      })
    }
    const job = runtime.cron(schedule.schedule, fire, { tz: "UTC" })
    job.unref()
    return job
  })
  return () => {
    for (const job of jobs) job.stop()
  }
}
