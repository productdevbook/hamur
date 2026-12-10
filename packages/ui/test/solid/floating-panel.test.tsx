import { afterEach, describe, it } from 'vitest'
import { buttonVariants } from '../../solid/button.tsx'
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
} from '../../solid/floating-panel.tsx'
import * as styles from '../../styles/floating-panel.ts'
import { cn } from '../../styles/utils.ts'
import { button, expectOpenPanel, expectStagePresses } from '../floating-panel-fixture.ts'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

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

function Example() {
  return (
    <FloatingPanel
      defaultOpen
      defaultPosition={{ x: 40, y: 80 }}
      defaultSize={{ width: 360, height: 280 }}
    >
      <FloatingPanelTrigger>Inspector</FloatingPanelTrigger>
      <FloatingPanelPortal>
        <FloatingPanelPopup class="mt-7">
          <FloatingPanelDragHandle>
            <FloatingPanelTitle>Inspector</FloatingPanelTitle>
            <FloatingPanelMinimize />
            <FloatingPanelMaximize />
            <FloatingPanelClose />
          </FloatingPanelDragHandle>
          <FloatingPanelBody>
            <FloatingPanelDescription>Arrow keys move the panel.</FloatingPanelDescription>
          </FloatingPanelBody>
          <FloatingPanelResizeHandle position="bottom-right" />
        </FloatingPanelPopup>
      </FloatingPanelPortal>
    </FloatingPanel>
  )
}

describe('FloatingPanel', () => {
  it('renders a non-modal dialog with the title bar, the ghost icon toggles and the corner grip', async () => {
    await render(() => <Example />)
    await expectOpenPanel(classNames, iconClassNames)
  })

  it('maximizes and minimizes on presses of the toggles', async () => {
    await render(() => <Example />)
    await expectStagePresses(interact)
  })
})
