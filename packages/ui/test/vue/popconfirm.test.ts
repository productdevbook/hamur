import { h } from 'vue'
import { afterEach, describe, it, vi } from 'vitest'
import * as styles from '../../styles/popconfirm.ts'
import { popoverContentClassName, popoverContentPositionerClassName } from '../../styles/popover.ts'
import { buttonVariants } from '../../styles/button.ts'
import { cn } from '../../styles/utils.ts'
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
} from '../../vue/popconfirm'
import {
  description,
  expectConfirmCloses,
  expectPopconfirm,
  title,
  triggerLabel,
} from '../popconfirm-fixture.ts'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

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

function example(props: { open?: boolean; onConfirm?: () => void } = {}) {
  return h(Popconfirm, { defaultOpen: props.open, onConfirm: props.onConfirm }, () => [
    h(PopconfirmTrigger, null, () => triggerLabel),
    h(PopconfirmPortal, null, () =>
      h(PopconfirmPositioner, null, () =>
        h(PopconfirmPopup, null, () => [
          h(PopconfirmArrow),
          h(PopconfirmHeader, null, () => [
            h(PopconfirmTitle, null, () => title),
            h(PopconfirmDescription, null, () => description),
          ]),
          h(PopconfirmFooter, null, () => [
            h(PopconfirmCancel, null, () => 'Cancel'),
            h(PopconfirmConfirm, { variant: 'destructive' }, () => 'Delete'),
          ]),
        ]),
      ),
    ),
  ])
}

describe('Popconfirm', () => {
  it('renders the open popup with its parts, classes and alertdialog name', async () => {
    await render(() => example({ open: true }))
    await expectPopconfirm(classNames)
  })

  it('opens on the trigger and closes on a press of Confirm, which reports it', async () => {
    const onConfirm = vi.fn()
    await render(() => example({ onConfirm }))
    await expectConfirmCloses(onConfirm)
  })
})
