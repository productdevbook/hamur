import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/resizable.ts'
import { cn } from '../../styles/utils.ts'
import ResizableFixture from './fixtures/ResizableFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'
import { slot } from './parts.ts'

afterEach(unmountAll)

describe('Resizable', () => {
  it('renders the group and the handle with their classes and class last', async () => {
    await mount(ResizableFixture)
    expect(slot('resizable-panel-group')!.getAttribute('class')).toBe(
      cn(styles.resizablePanelGroupClassName, 'mt-7'),
    )
    expect(slot('resizable-handle')!.getAttribute('class')).toBe(
      cn(styles.resizableHandleClassName, 'mt-9'),
    )
    expect(slot('resizable-panel')!.getAttribute('class')).toBe('mt-8')
  })

  it('keys the group on data-orientation, which the Root writes', async () => {
    await mount(ResizableFixture, { orientation: 'vertical' })
    expect(slot('resizable-panel-group')!.getAttribute('data-orientation')).toBe('vertical')
    expect(styles.resizablePanelGroupClassName).toContain('data-[orientation=vertical]:flex-col')
  })

  it('draws the grip only with withHandle, turned by the handle when the group is vertical', async () => {
    await mount(ResizableFixture)
    expect(slot('resizable-handle')!.querySelector('div')).toBeNull()
    unmountAll()
    await mount(ResizableFixture, { withHandle: true, orientation: 'vertical' })
    const handle = slot('resizable-handle')!
    expect(handle.querySelector('div')!.getAttribute('class')).toBe(
      styles.resizableHandleGripClassName,
    )
    expect(handle.getAttribute('aria-orientation')).toBe('horizontal')
    expect(styles.resizableHandleClassName).toContain(
      '[&[aria-orientation=horizontal]>div]:rotate-90',
    )
  })

  it('makes the handle a separator named by its panel that resizes with the keyboard', async () => {
    await mount(ResizableFixture)
    const handle = slot('resizable-handle')!
    expect(handle.getAttribute('role')).toBe('separator')
    expect(handle.getAttribute('aria-orientation')).toBe('vertical')
    expect(handle.getAttribute('aria-valuenow')).toBe('30')
    expect(
      handle.getAttribute('aria-labelledby') ?? handle.getAttribute('aria-label'),
    ).not.toBeNull()
    await interact(() =>
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })),
    )
    expect(Number(handle.getAttribute('aria-valuenow'))).toBeGreaterThan(30)
  })

  it('grows the hit area under a coarse pointer', () => {
    expect(styles.resizableHandleClassName).toContain('pointer-coarse:after:w-6')
    expect(styles.resizableHandleClassName).toContain(
      'aria-[orientation=horizontal]:pointer-coarse:after:h-6',
    )
  })
})
