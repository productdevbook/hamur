import type { TokenFieldRootState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'

/** A part's props whose `className`, `style` and `render` functions get the Root state too. */
export type TokenFieldPartProps<PartPropsOf, State> = Omit<
  PartPropsOf,
  'className' | 'style' | 'render'
> &
  Pick<PartProps<State & TokenFieldRootState>, 'className' | 'style' | 'render'>
