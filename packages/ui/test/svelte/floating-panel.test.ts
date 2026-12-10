import { afterEach, describe, it } from 'vitest'
import * as styles from '../../styles/floating-panel.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../../svelte/button'
import { button, expectOpenPanel, expectStagePresses } from '../floating-panel-fixture.ts'
import FloatingPanelFixture from './fixtures/FloatingPanelFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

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

describe('FloatingPanel', () => {
  it('renders a non-modal dialog with the title bar, the ghost icon toggles and the corner grip', async () => {
    await mount(FloatingPanelFixture)
    await expectOpenPanel(classNames, iconClassNames)
  })

  it('maximizes and minimizes on presses of the toggles', async () => {
    await mount(FloatingPanelFixture)
    await expectStagePresses(interact)
  })
})
