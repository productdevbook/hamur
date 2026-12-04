import { whenTime } from "../app/triggers/time.ts"

/** The `{ time }` island directive, `ms` the text after `time:` in the element's `on`. */
export default function time(load: () => Promise<void>, ms: string | undefined): void {
  void whenTime(Number(ms)).then(load)
}
