import { afterEach, describe, it, vi } from 'vitest'
import * as styles from '../../styles/popconfirm.ts'
import { popoverContentClassName, popoverContentPositionerClassName } from '../../styles/popover.ts'
import { buttonVariants } from '../../styles/button.ts'
import { cn } from '../../styles/utils.ts'
import {
  description,
  expectConfirmCloses,
  expectPopconfirm,
  title,
  triggerLabel,
} from '../popconfirm-fixture.ts'
import PopconfirmFixture from './fixtures/PopconfirmFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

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

const props = { triggerLabel, title, description }

describe('Popconfirm', () => {
  it('renders the open popup with its parts, classes and alertdialog name', async () => {
    await mount(PopconfirmFixture, { ...props, open: true })
    await expectPopconfirm(classNames)
  })

  it('opens on the trigger and closes on a press of Confirm, which reports it', async () => {
    const onConfirm = vi.fn()
    await mount(PopconfirmFixture, { ...props, onConfirm })
    await expectConfirmCloses(onConfirm, interact)
  })
})
