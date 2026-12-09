import type { MentionInputRootState } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'

/** A Combobox part's props under MentionInput: its state functions also get the Root's state. */
export type MentionInputPartProps<Props, State> = Omit<Props, 'className' | 'style' | 'render'> &
  Pick<BaseUIComponentProps<any, State & MentionInputRootState>, 'className' | 'style' | 'render'>
