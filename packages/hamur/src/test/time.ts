import { DiagnosticError } from "../shared/diagnostics/index.ts"
import { activeApp } from "./app.ts"

export interface FakeTime {
  readonly now: number
  advance(ms: number): void
  set(time: Date | number): void
  restore(): void
}

const bunTest = typeof Bun !== "undefined" && !process.env.VITEST ? await import("bun:test") : undefined
const KEY = Symbol.for("hamur.test.fakeTime")
const shared = globalThis as typeof globalThis & { [KEY]?: { clock?: FakeTime; registered: boolean } }
const state = (shared[KEY] ??= { registered: false })

function endAtFile(): void {
  if (state.registered || !bunTest) return
  try {
    bunTest.afterAll(() => {
      state.clock?.restore()
      state.registered = false
    })
    state.registered = true
  } catch {
    // Bun refuses a hook inside a running test; the clock then ends with restore().
  }
}

/** Moves this process's clock with `setSystemTime` of `bun:test`, from `start` or now. */
export function useFakeTime(start?: Date | number): FakeTime {
  if (!bunTest) throw new DiagnosticError("HAMUR_E1330", "hamur/test: useFakeTime needs bun test")
  const server = activeApp()?.server
  if (server !== undefined && server !== "in-process")
    throw new DiagnosticError(
      "HAMUR_E1347",
      `hamur/test: useFakeTime moves the clock of this process; the test app runs in a "${server}" process, use server "in-process"`,
    )
  if (state.clock)
    throw new DiagnosticError("HAMUR_E1347", "hamur/test: useFakeTime is already active; call restore() first")
  const { setSystemTime } = bunTest
  const restore = () => {
    if (state.clock !== clock) return
    state.clock = undefined
    setSystemTime()
  }
  const clock: FakeTime = {
    get now() {
      return Date.now()
    },
    advance(ms) {
      if (typeof ms !== "number" || !(ms >= 0))
        throw new DiagnosticError(
          "HAMUR_E1347",
          `hamur/test: advance needs milliseconds of 0 or more (got ${String(ms)})`,
        )
      setSystemTime(Date.now() + ms)
    },
    set(time) {
      setSystemTime(time)
    },
    restore,
  }
  state.clock = clock
  setSystemTime(start ?? Date.now())
  endAtFile()
  return clock
}
