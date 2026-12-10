import * as React from 'react'
import { enableActions, setActionScope } from '@hamur/ui-core/action'

// An action prop runs in a Transition, as React's `*Action` props do (decision 210, row 18).
export const enableReactActions = () => {
  enableActions()
  setActionScope(React.startTransition)
}
