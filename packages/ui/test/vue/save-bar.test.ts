import { buttonVariants } from '../../styles/button.ts'
import { cn } from '../../styles/utils.ts'
import { h } from 'vue'
import { afterEach, describe } from 'vitest'
import { SaveBar, SaveBarBar, SaveBarStatus, SaveBarSave, SaveBarDiscard } from '../../vue/save-bar'
import {
  saveBarBarClassName,
  saveBarStatusClassName,
  saveBarSaveClassName,
  saveBarDiscardClassName,
} from '../../styles/save-bar.ts'
import { itRendersParts } from './parts.ts'
import { unmountAll } from './mount.ts'

afterEach(unmountAll)

describe('SaveBar', () => {
  itRendersParts([
    {
      name: 'SaveBarBar',
      Component: SaveBarBar,
      wrap: (child) => h(SaveBar, null, () => child),
      slot: 'save-bar-bar',
      tag: 'div',
      className: saveBarBarClassName,
    },
    {
      name: 'SaveBarStatus',
      Component: SaveBarStatus,
      wrap: (child) => h(SaveBar, null, () => child),
      slot: 'save-bar-status',
      tag: 'div',
      className: saveBarStatusClassName,
    },
    {
      name: 'SaveBarSave',
      Component: SaveBarSave,
      wrap: (child) => h(SaveBar, null, () => child),
      slot: 'save-bar-save',
      tag: 'button',
      className: cn(buttonVariants({ variant: 'default', size: 'sm' }), saveBarSaveClassName),
    },
    {
      name: 'SaveBarDiscard',
      Component: SaveBarDiscard,
      wrap: (child) => h(SaveBar, null, () => child),
      slot: 'save-bar-discard',
      tag: 'button',
      className: cn(buttonVariants({ variant: 'outline', size: 'sm' }), saveBarDiscardClassName),
    },
  ])
})
