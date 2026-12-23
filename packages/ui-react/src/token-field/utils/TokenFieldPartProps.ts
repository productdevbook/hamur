import type { TokenFieldRootState } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'

/** A Combobox part's props under TokenField: its state functions also get the Root's state. */
export type TokenFieldPartProps<Props, State> = Omit<Props, 'className' | 'style' | 'render'> &
  Pick<BaseUIComponentProps<any, State & TokenFieldRootState>, 'className' | 'style' | 'render'>
