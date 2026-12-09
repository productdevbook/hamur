import * as ReactDOM from 'react-dom'
import { MenuRuntimeStore } from '@hamur/ui-dom/popups/menuRuntime'
import { createInitialMenuState } from '@hamur/ui-dom/popups/menuStore'
import type { MenuState } from '@hamur/ui-dom/popups/menuStore'

/** A menu's store: the runtime's, which a root keeps and its parts read. */
export class MenuStore<Payload = unknown> extends MenuRuntimeStore {
  declare readonly '~payload'?: Payload

  constructor(initialState?: Partial<MenuState<Payload>>) {
    super(createInitialMenuState(undefined, initialState as never), ReactDOM.flushSync)
  }
}
