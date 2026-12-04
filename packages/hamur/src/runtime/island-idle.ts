import { whenIdle } from "../app/triggers/idle.ts"

/** The `"idle"` island directive. */
export default function idle(load: () => Promise<void>): void {
  void whenIdle().then(load)
}
