import { signal } from '@angular/core'
import { onPlay, propsOf } from '#examples/play.ts'

const version = signal(0)
onPlay('angular', () => version.update((v) => v + 1))

/**
 * An Angular template has no spread, so an example binds what the page may set one by one:
 * `[open]="play.value('Root', 'open')"`, `(openChange)="play.emit('Root', 'openChange', $event)"`.
 */
export const play = {
  // oxlint-disable-next-line typescript/no-explicit-any -- the value of any input
  value(part: string, key: string): any {
    version()
    return propsOf('angular', part)[key]
  },
  emit(part: string, key: string, value: unknown): void {
    propsOf('angular', part)[key]?.(value)
  },
}
