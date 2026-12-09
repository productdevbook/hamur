import { h } from 'vue'
import { afterEach, describe, it } from 'vitest'
import * as styles from '../../styles/floating-panel.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../../vue/button'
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
} from '../../vue/floating-panel'
import { button, expectOpenPanel, expectStagePresses } from '../floating-panel-fixture.ts'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

afterEach(unmountAll)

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

const example = () =>
  h(
    FloatingPanel,
    {
      defaultOpen: true,
      defaultPosition: { x: 40, y: 80 },
      defaultSize: { width: 360, height: 280 },
    },
    () => [
      h(FloatingPanelTrigger, null, () => 'Inspector'),
      h(FloatingPanelPortal, null, () =>
        h(FloatingPanelPopup, { class: 'mt-7' }, () => [
          h(FloatingPanelDragHandle, null, () => [
            h(FloatingPanelTitle, null, () => 'Inspector'),
            h(FloatingPanelMinimize),
            h(FloatingPanelMaximize),
            h(FloatingPanelClose),
          ]),
          h(FloatingPanelBody, null, () =>
            h(FloatingPanelDescription, null, () => 'Arrow keys move the panel.'),
          ),
          h(FloatingPanelResizeHandle, { position: 'bottom-right' }),
        ]),
      ),
    ],
  )

describe('FloatingPanel', () => {
  it('renders a non-modal dialog with the title bar, the ghost icon toggles and the corner grip', async () => {
    await render(example)
    await expectOpenPanel(classNames, iconClassNames)
  })

  it('maximizes and minimizes on presses of the toggles', async () => {
    await render(example)
    await expectStagePresses()
  })
})
