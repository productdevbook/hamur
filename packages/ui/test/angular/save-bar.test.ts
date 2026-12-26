import { buttonVariants } from '../../styles/button.ts'
import { cn } from '../../styles/utils.ts'
import { afterEach, describe } from 'vitest'
import {
  SaveBar,
  SaveBarBar,
  SaveBarStatus,
  SaveBarSave,
  SaveBarDiscard,
} from '../../angular/save-bar/save-bar.ts'
import {
  saveBarBarClassName,
  saveBarStatusClassName,
  saveBarSaveClassName,
  saveBarDiscardClassName,
} from '../../styles/save-bar.ts'
import { itRendersParts } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

describe('SaveBar', () => {
  itRendersParts([
    {
      name: 'SaveBarBar',
      imports: [SaveBar, SaveBarBar],
      template: `<ng-container uiSaveBar><div uiSaveBarBar class="mt-7"></div></ng-container>`,
      slot: 'save-bar-bar',
      tag: 'div',
      className: saveBarBarClassName,
    },
    {
      name: 'SaveBarStatus',
      imports: [SaveBar, SaveBarStatus],
      template: `<ng-container uiSaveBar><div uiSaveBarStatus class="mt-7"></div></ng-container>`,
      slot: 'save-bar-status',
      tag: 'div',
      className: saveBarStatusClassName,
    },
    {
      name: 'SaveBarSave',
      imports: [SaveBar, SaveBarSave],
      template: `<ng-container uiSaveBar><button uiSaveBarSave class="mt-7"></button></ng-container>`,
      slot: 'save-bar-save',
      tag: 'button',
      className: cn(buttonVariants({ variant: 'default', size: 'sm' }), saveBarSaveClassName),
    },
    {
      name: 'SaveBarDiscard',
      imports: [SaveBar, SaveBarDiscard],
      template: `<ng-container uiSaveBar><button uiSaveBarDiscard class="mt-7"></button></ng-container>`,
      slot: 'save-bar-discard',
      tag: 'button',
      className: cn(buttonVariants({ variant: 'outline', size: 'sm' }), saveBarDiscardClassName),
    },
  ])
})
