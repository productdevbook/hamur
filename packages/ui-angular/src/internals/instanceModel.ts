import { derived } from './primitive'
import type { Root } from './primitive'

/** The model of the Root's instance, as a signal that follows it. */
export const injectModel = <T>(root: Root, read: (state: any, options: any) => T) =>
  derived(root, (instance, tracker) => {
    const { state, options } = instance.view(tracker) as { state: unknown; options: unknown }
    return read(state, options)
  })
