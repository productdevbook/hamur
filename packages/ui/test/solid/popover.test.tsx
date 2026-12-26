import type { JSX } from '@solidjs/web'
import { afterEach, describe, expect, it } from 'vitest'
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '../../solid/popover.tsx'
import * as styles from '../../styles/popover.ts'
import { cn } from '../../styles/utils.ts'
import { itRendersParts, slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

function Example(props: { open?: boolean; side?: 'top' | 'bottom' | 'left' | 'right' }) {
  return (
    <Popover defaultOpen={props.open}>
      <PopoverTrigger>Open</PopoverTrigger>
      <PopoverContent side={props.side} class="mt-7">
        <PopoverHeader>
          <PopoverTitle>Dimensions</PopoverTitle>
          <PopoverDescription>Set the dimensions for the layer.</PopoverDescription>
        </PopoverHeader>
      </PopoverContent>
    </Popover>
  )
}

const open = (child: () => JSX.Element) => (
  <Popover defaultOpen>
    <PopoverContent>{child()}</PopoverContent>
  </Popover>
)

describe('Popover', () => {
  it('opens on a click, with data-open and the data-side its slide-in keys on', async () => {
    await render(() => <Example />)
    const trigger = slot('popover-trigger')!
    expect(slot('popover-content')).toBe(null)
    await interact(() => trigger.click())
    const content = slot('popover-content')!
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.getAttribute('data-side')).toBe('bottom')
    expect(content.getAttribute('data-align')).toBe('center')
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
  })

  it('passes side to the positioner, which the popup reports', async () => {
    await render(() => <Example open side="left" />)
    expect(slot('popover-content')!.getAttribute('data-side')).toBe('left')
  })

  it('renders the popup with its classes and className last, in its positioner', async () => {
    await render(() => <Example open />)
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
