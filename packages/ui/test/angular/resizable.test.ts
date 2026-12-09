// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { afterEach, describe, expect, it } from 'vitest'
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from '../../angular/resizable/resizable.ts'
import * as styles from '../../styles/resizable.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { renderTemplate, slot } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [ResizablePanelGroup, ResizablePanel, ResizableHandle]

function example(group = '', handle = '') {
  return renderTemplate(
    parts,
    `<div uiResizablePanelGroup [class]="'mt-7'" [defaultValue]="{ nav: 30, main: 70 }" ${group}>
      <div uiResizablePanel value="nav" aria-label="Navigation" class="mt-8"></div>
      <div uiResizableHandle [class]="'mt-9'" ${handle}></div>
      <div uiResizablePanel value="main" aria-label="Main"></div>
    </div>`,
  )
}

describe('Resizable', () => {
  it('renders the group and the handle with their classes and class last', async () => {
    await example()
    expect(classes(slot('resizable-panel-group')!)).toEqual(
      classesOf(cn(styles.resizablePanelGroupClassName, 'mt-7')),
    )
    expect(classes(slot('resizable-handle')!)).toEqual(
      classesOf(cn(styles.resizableHandleClassName, 'mt-9')),
    )
    expect(classes(slot('resizable-panel')!)).toEqual(['mt-8'])
  })

  it('keys the group on data-orientation, which the Root writes', async () => {
    await example('orientation="vertical"')
    expect(slot('resizable-panel-group')!.getAttribute('data-orientation')).toBe('vertical')
    expect(styles.resizablePanelGroupClassName).toContain('data-[orientation=vertical]:flex-col')
  })

  it('draws the grip only with withHandle, turned by the handle when the group is vertical', async () => {
    await example()
    expect(slot('resizable-handle')!.querySelector('div')).toBeNull()
    unmountAll()
    await example('orientation="vertical"', 'withHandle')
    const handle = slot('resizable-handle')!
    expect(classes(handle.querySelector('div')!)).toEqual(
      classesOf(styles.resizableHandleGripClassName),
    )
    expect(handle.getAttribute('aria-orientation')).toBe('horizontal')
    expect(styles.resizableHandleClassName).toContain(
      '[&[aria-orientation=horizontal]>div]:rotate-90',
    )
  })

  it('makes the handle a separator named by its panel that resizes with the keyboard', async () => {
    await example()
    const handle = slot('resizable-handle')!
    expect(handle.getAttribute('role')).toBe('separator')
    expect(handle.getAttribute('aria-orientation')).toBe('vertical')
    expect(handle.getAttribute('aria-valuenow')).toBe('30')
    expect(
      handle.getAttribute('aria-labelledby') ?? handle.getAttribute('aria-label'),
    ).not.toBeNull()
    handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await flush()
    expect(Number(handle.getAttribute('aria-valuenow'))).toBeGreaterThan(30)
  })

  it('grows the hit area under a coarse pointer', () => {
    expect(styles.resizableHandleClassName).toContain('pointer-coarse:after:w-6')
    expect(styles.resizableHandleClassName).toContain(
      'aria-[orientation=horizontal]:pointer-coarse:after:h-6',
    )
  })
})
