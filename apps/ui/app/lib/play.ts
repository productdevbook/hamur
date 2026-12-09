/**
 * The examples' playground props (`play('<Part>')`, `showcase/src/examples/play.ts`), one set per
 * framework. The showcase keeps one set for the page, which is enough for one example at a time;
 * Compare mounts the five at once, each controlled on its own. `vite.config.ts` gives the examples
 * of each framework their own `play` (`playFor('<fw>')`), so the page sets each framework's props
 * here without touching the others'. The example files stay as they are.
 */
import { withOwn, type PartProps } from '../../../ui-showcase/src/examples/play'
import type { Fw } from './data'

export type { PartProps }

const current: Partial<Record<Fw, Record<string, PartProps>>> = {}

/** The props a framework's examples give a part, after the part's own (`own`), whose handlers still run. */
export const playFor =
  (fw: Fw) =>
  (part: string, own?: PartProps): PartProps =>
    withOwn(current[fw]?.[part], own)

/** Sets the props of every part for a framework's next mount (and its renders after it). */
export function setPlayFor(fw: Fw, next: Record<string, PartProps>) {
  current[fw] = next
}
