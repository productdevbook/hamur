import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, it, vi } from 'vitest'
import {
  Popconfirm,
  PopconfirmArrow,
  PopconfirmCancel,
  PopconfirmConfirm,
  PopconfirmDescription,
  PopconfirmFooter,
  PopconfirmHeader,
  PopconfirmPopup,
  PopconfirmPortal,
  PopconfirmPositioner,
  PopconfirmTitle,
  PopconfirmTrigger,
} from '../../angular/popconfirm/popconfirm.ts'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/popconfirm.ts'
import { popoverContentClassName, popoverContentPositionerClassName } from '../../styles/popover.ts'
import { cn } from '../../styles/utils.ts'
import {
  description,
  expectConfirmCloses,
  expectPopconfirm,
  title,
  triggerLabel,
} from '../popconfirm-fixture.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const classNames = {
  positioner: popoverContentPositionerClassName,
  popup: cn(popoverContentClassName, styles.popconfirmPopupClassName),
  arrow: styles.popconfirmArrowClassName,
  header: styles.popconfirmHeaderClassName,
  title: styles.popconfirmTitleClassName,
  description: styles.popconfirmDescriptionClassName,
  footer: styles.popconfirmFooterClassName,
  cancel: cn(buttonVariants({ variant: 'outline', size: 'sm' }), styles.popconfirmCancelClassName),
  confirm: cn(
    buttonVariants({ variant: 'destructive', size: 'sm' }),
    styles.popconfirmConfirmClassName,
  ),
}

const imports = [
  Popconfirm,
  PopconfirmArrow,
  PopconfirmCancel,
  PopconfirmConfirm,
  PopconfirmDescription,
  PopconfirmFooter,
  PopconfirmHeader,
  PopconfirmPopup,
  PopconfirmPortal,
  PopconfirmPositioner,
  PopconfirmTitle,
  PopconfirmTrigger,
]

const template = `
  <ng-container uiPopconfirm [defaultOpen]="open" [onConfirm]="onConfirm">
    <button uiPopconfirmTrigger>${triggerLabel}</button>
    <ng-template uiPopconfirmPortal>
      <div uiPopconfirmPositioner>
        <div uiPopconfirmPopup>
          <div uiPopconfirmArrow></div>
          <div uiPopconfirmHeader>
            <h2 uiPopconfirmTitle>${title}</h2>
            <p uiPopconfirmDescription>${description}</p>
          </div>
          <div uiPopconfirmFooter>
            <button uiPopconfirmCancel>Cancel</button>
            <button uiPopconfirmConfirm variant="destructive">Delete</button>
          </div>
        </div>
      </div>
    </ng-template>
  </ng-container>
`

const onConfirm = vi.fn()

@Component({ selector: 'open-example', imports, template })
class OpenExample {
  readonly open = true
  readonly onConfirm = onConfirm
}

@Component({ selector: 'closed-example', imports, template })
class ClosedExample {
  readonly open = false
  readonly onConfirm = onConfirm
}

describe('Popconfirm', () => {
  it('renders the open popup with its parts, classes and alertdialog name', async () => {
    await render(OpenExample)
    await expectPopconfirm(classNames)
  })

  it('opens on the trigger and closes on a press of Confirm, which reports it', async () => {
    onConfirm.mockClear()
    await render(ClosedExample)
    await expectConfirmCloses(onConfirm, async (action) => {
      action()
      await flush()
    })
  })
})
