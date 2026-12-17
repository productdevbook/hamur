import { afterEach, describe, it, vi } from 'vitest'
import { buttonVariants } from '../../solid/button.tsx'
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
} from '../../solid/popconfirm.tsx'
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
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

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

function Example(props: { open?: boolean; onConfirm?: () => void }) {
  return (
    <Popconfirm defaultOpen={props.open} onConfirm={props.onConfirm}>
      <PopconfirmTrigger>{triggerLabel}</PopconfirmTrigger>
      <PopconfirmPortal>
        <PopconfirmPositioner>
          <PopconfirmPopup>
            <PopconfirmArrow />
            <PopconfirmHeader>
              <PopconfirmTitle>{title}</PopconfirmTitle>
              <PopconfirmDescription>{description}</PopconfirmDescription>
            </PopconfirmHeader>
            <PopconfirmFooter>
              <PopconfirmCancel>Cancel</PopconfirmCancel>
              <PopconfirmConfirm variant="destructive">Delete</PopconfirmConfirm>
            </PopconfirmFooter>
          </PopconfirmPopup>
        </PopconfirmPositioner>
      </PopconfirmPortal>
    </Popconfirm>
  )
}

describe('Popconfirm', () => {
  it('renders the open popup with its parts, classes and alertdialog name', async () => {
    await render(() => <Example open />)
    await expectPopconfirm(classNames)
  })

  it('opens on the trigger and closes on a press of Confirm, which reports it', async () => {
    const onConfirm = vi.fn()
    await render(() => <Example onConfirm={onConfirm} />)
    await expectConfirmCloses(onConfirm, interact)
  })
})
