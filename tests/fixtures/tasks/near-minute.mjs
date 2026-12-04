// Preloaded by tasks.test.ts: the clock reads 3 s before a minute boundary, and on Bun a fake `Bun.cron` fires once at that boundary.
const MINUTE = 60_000
const real = Date.now
const offset = MINUTE - (real() % MINUTE) - 3_000
Date.now = () => real() + offset
if (globalThis.Bun) {
  Bun.cron = (_schedule, fn) => {
    const timer = setTimeout(fn, MINUTE - (Date.now() % MINUTE))
    const job = { stop: () => (clearTimeout(timer), job), unref: () => (timer.unref?.(), job), ref: () => job }
    return job
  }
}
