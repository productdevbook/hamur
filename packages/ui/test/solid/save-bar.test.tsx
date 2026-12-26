import { buttonVariants } from '../../styles/button.ts'
import { cn } from '../../styles/utils.ts'
import { afterEach, describe } from 'vitest'
import {
  SaveBar,
  SaveBarBar,
  SaveBarStatus,
  SaveBarSave,
  SaveBarDiscard,
} from '../../solid/save-bar.tsx'
import {
  saveBarBarClassName,
  saveBarStatusClassName,
  saveBarSaveClassName,
  saveBarDiscardClassName,
} from '../../styles/save-bar.ts'
import { itRendersParts } from './parts.tsx'
import { cleanup } from './render.tsx'

afterEach(cleanup)

describe('SaveBar', () => {
  itRendersParts([
    {
      name: 'SaveBarBar',
      Component: SaveBarBar,
      wrap: (child) => (
        <SaveBar>
          {child()}
          <SaveBarStatus />
        </SaveBar>
      ),
      slot: 'save-bar-bar',
      tag: 'div',
      className: saveBarBarClassName,
    },
    {
      name: 'SaveBarStatus',
      Component: SaveBarStatus,
      wrap: (child) => <SaveBar>{child()}</SaveBar>,
      slot: 'save-bar-status',
      tag: 'div',
      className: saveBarStatusClassName,
    },
    {
      name: 'SaveBarSave',
      Component: SaveBarSave,
      wrap: (child) => (
        <SaveBar>
          {child()}
          <SaveBarStatus />
        </SaveBar>
      ),
      slot: 'save-bar-save',
      tag: 'button',
      className: cn(buttonVariants({ variant: 'default', size: 'sm' }), saveBarSaveClassName),
    },
    {
      name: 'SaveBarDiscard',
      Component: SaveBarDiscard,
      wrap: (child) => (
        <SaveBar>
          {child()}
          <SaveBarStatus />
        </SaveBar>
      ),
      slot: 'save-bar-discard',
      tag: 'button',
      className: cn(buttonVariants({ variant: 'outline', size: 'sm' }), saveBarDiscardClassName),
    },
  ])
})
