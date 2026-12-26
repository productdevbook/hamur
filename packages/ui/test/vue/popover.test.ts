import { h } from 'vue'
import type { VNode } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as styles from '../../styles/popover.ts'
import { cn } from '../../styles/utils.ts'
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '../../vue/popover'
import { unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

afterEach(unmountAll)

function example(props: { open?: boolean; side?: 'top' | 'bottom' | 'left' | 'right' } = {}) {
  return h(Popover, { defaultOpen: props.open }, () => [
    h(PopoverTrigger, null, () => 'Open'),
    h(PopoverContent, { side: props.side, class: 'mt-7' }, () =>
      h(PopoverHeader, null, () => [
        h(PopoverTitle, null, () => 'Dimensions'),
        h(PopoverDescription, null, () => 'Set the dimensions for the layer.'),
      ]),
    ),
  ])
}

const open = (child: VNode) =>
  h(Popover, { defaultOpen: true }, () => h(PopoverContent, null, () => child))

describe('Popover', () => {
  it('opens on a click, with data-open and the data-side its slide-in keys on', async () => {
    await render(() => example())
    const trigger = slot('popover-trigger')!
    expect(slot('popover-content')).toBe(null)
    trigger.click()
    await vi.waitFor(() => expect(slot('popover-content')).not.toBe(null))
    const content = slot('popover-content')!
    await vi.waitFor(() => expect(content.getAttribute('data-side')).toBe('bottom'))
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.getAttribute('data-align')).toBe('center')
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
  })

  it('passes side to the positioner, which the popup reports', async () => {
    await render(() => example({ open: true, side: 'left' }))
    await vi.waitFor(() => expect(slot('popover-content')!.getAttribute('data-side')).toBe('left'))
  })

  it('renders the popup with its classes and class last, in its positioner', async () => {
    await render(() => example({ open: true }))
    const content = slot('popover-content')!
    expect(content.getAttribute('class')).toBe(
      cn(styles.popoverContentClassName, styles.popoverScrollClassName, 'mt-7'),
    )
    expect(content.parentElement!.getAttribute('class')).toBe(
      styles.popoverContentPositionerClassName,
    )
  })

  itRendersParts([
    {
      name: 'PopoverHeader',
      Component: PopoverHeader,
      wrap: open,
      slot: 'popover-header',
      tag: 'div',
      className: styles.popoverHeaderClassName,
    },
    {
      name: 'PopoverTitle',
      Component: PopoverTitle,
      wrap: open,
      slot: 'popover-title',
      tag: 'h2',
      className: styles.popoverTitleClassName,
    },
    {
      name: 'PopoverDescription',
      Component: PopoverDescription,
      wrap: open,
      slot: 'popover-description',
      tag: 'p',
      className: styles.popoverDescriptionClassName,
    },
  ])
})
