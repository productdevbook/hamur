import { buttonVariants } from '../../styles/button.ts'
import { cn } from '../../styles/utils.ts'
import { afterEach, describe } from 'vitest'
import {
  SaveBar,
  SaveBarBar,
  SaveBarStatus,
  SaveBarSave,
  SaveBarDiscard,
} from '../../svelte/save-bar'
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
      wrap: { Component: SaveBar },
      slot: 'save-bar-bar',
      tag: 'div',
      className: saveBarBarClassName,
    },
    {
      name: 'SaveBarStatus',
      Component: SaveBarStatus,
      wrap: { Component: SaveBar },
      slot: 'save-bar-status',
      tag: 'div',
      className: saveBarStatusClassName,
    },
    {
      name: 'SaveBarSave',
      Component: SaveBarSave,
      wrap: { Component: SaveBar },
      slot: 'save-bar-save',
      tag: 'button',
      className: cn(buttonVariants({ variant: 'default', size: 'sm' }), saveBarSaveClassName),
    },
    {
      name: 'SaveBarDiscard',
      Component: SaveBarDiscard,
      wrap: { Component: SaveBar },
      slot: 'save-bar-discard',
      tag: 'button',
      className: cn(buttonVariants({ variant: 'outline', size: 'sm' }), saveBarDiscardClassName),
    },
  ])
})
