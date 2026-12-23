import { signal } from '@angular/core'
import { onPlay, propsOf } from '#examples/play'

const version = signal(0)
onPlay('angular', () => version.update((v) => v + 1))

/**
 * An Angular template has no spread, so an example binds what the page may set one by one:
 * `[open]="play.value('Root', 'open')"`, `(openChange)="play.emit('Root', 'openChange', $event)"`.
 */
export const play = {
  // oxlint-disable-next-line typescript/no-explicit-any -- the value of any input
  value(part: string, key: string, own?: boolean): any {
    version()
    return propsOf('angular', part, own)[key]
  },
  emit(part: string, key: string, value: unknown, own?: boolean): void {
    propsOf('angular', part, own)[key]?.(value)
  },
}
