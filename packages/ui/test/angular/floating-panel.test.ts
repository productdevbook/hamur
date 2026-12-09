import '@angular/compiler'
import { afterEach, describe, it } from 'vitest'
import { buttonVariants } from '../../angular/button/button.ts'
import {
  FloatingPanel,
  FloatingPanelBody,
  FloatingPanelClose,
  FloatingPanelDescription,
  FloatingPanelDragHandle,
  FloatingPanelMaximize,
  FloatingPanelMinimize,
  FloatingPanelPopup,
  FloatingPanelPortal,
  FloatingPanelResizeHandle,
  FloatingPanelTitle,
  FloatingPanelTrigger,
} from '../../angular/floating-panel/floating-panel.ts'
import * as styles from '../../styles/floating-panel.ts'
import { cn } from '../../styles/utils.ts'
import { button, expectOpenPanel, expectStagePresses } from '../floating-panel-fixture.ts'
import { renderTemplate } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
  FloatingPanel,
  FloatingPanelBody,
  FloatingPanelClose,
  FloatingPanelDescription,
  FloatingPanelDragHandle,
  FloatingPanelMaximize,
  FloatingPanelMinimize,
  FloatingPanelPopup,
  FloatingPanelPortal,
  FloatingPanelResizeHandle,
  FloatingPanelTitle,
  FloatingPanelTrigger,
]

const classNames = {
  popup: cn(styles.floatingPanelPopupClassName, 'mt-7'),
  dragHandle: styles.floatingPanelDragHandleClassName,
  title: styles.floatingPanelTitleClassName,
  body: styles.floatingPanelBodyClassName,
  toggle: cn(buttonVariants(button), styles.floatingPanelButtonClassName),
  maximize: cn(
    buttonVariants(button),
    styles.floatingPanelButtonClassName,
    styles.floatingPanelMaximizeClassName,
  ),
  resizeHandle: styles.floatingPanelResizeHandleClassName,
}

const iconClassNames = {
  maximize: styles.floatingPanelMaximizeIconClassName,
  restore: styles.floatingPanelRestoreIconClassName,
  grip: styles.floatingPanelResizeHandleGripClassName,
}

const template = `<ng-container
  uiFloatingPanel
  defaultOpen
  [defaultPosition]="{ x: 40, y: 80 }"
  [defaultSize]="{ width: 360, height: 280 }"
>
  <button uiFloatingPanelTrigger>Inspector</button>
  <ng-template uiFloatingPanelPortal>
    <div uiFloatingPanelPopup [class]="'mt-7'">
      <div uiFloatingPanelDragHandle>
        <h2 uiFloatingPanelTitle>Inspector</h2>
        <button uiFloatingPanelMinimize></button>
        <button uiFloatingPanelMaximize></button>
        <button uiFloatingPanelClose></button>
      </div>
      <div uiFloatingPanelBody>
        <p uiFloatingPanelDescription>Arrow keys move the panel.</p>
      </div>
      <div uiFloatingPanelResizeHandle position="bottom-right"></div>
    </div>
  </ng-template>
</ng-container>`

async function press(action: () => void) {
  action()
  await flush()
}

describe('FloatingPanel', () => {
  it('renders a non-modal dialog with the title bar, the ghost icon toggles and the corner grip', async () => {
    await renderTemplate(parts, template)
    await flush()
    await expectOpenPanel(classNames, iconClassNames)
  })

  it('maximizes and minimizes on presses of the toggles', async () => {
    await renderTemplate(parts, template)
    await flush()
    await expectStagePresses(press)
  })
})
