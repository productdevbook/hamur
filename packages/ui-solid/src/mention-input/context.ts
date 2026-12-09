import { createContext } from 'solid-js'
import type { MentionInputRootState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import type { RefInput } from '../internals/refs'

/** The Root's `inputRef`, which its Input gives the field element. */
export const MentionInputRootContextProvider = createContext<{
  readonly inputRef: RefInput<HTMLTextAreaElement | HTMLInputElement>
} | null>(null)

/** A part's props whose `className`, `style` and `render` functions get the Root state too. */
export type MentionInputPartProps<PartPropsOf, State> = Omit<
  PartPropsOf,
  'className' | 'style' | 'render'
> &
  Pick<PartProps<State & MentionInputRootState>, 'className' | 'style' | 'render'>
