import { h, nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { buttonVariants } from '../../vue/button'
import {
  SignaturePad,
  SignaturePadClear,
  SignaturePadControl,
  SignaturePadGuide,
  SignaturePadRedo,
  SignaturePadStrokes,
  SignaturePadUndo,
} from '../../vue/signature-pad'
import * as styles from '../../styles/signature-pad.ts'
import { cn } from '../../styles/utils.ts'
import { button, icons, stroke } from '../signature-pad-fixture.ts'
import { unmountAll } from './mount.ts'
import { render, slot } from './parts.ts'

afterEach(unmountAll)

async function settle() {
  await nextTick()
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 20))
}

async function interact(action: () => void) {
  action()
  await settle()
}

async function example() {
  await render(() =>
    h(SignaturePad, { class: 'mt-7', defaultValue: [stroke] }, () => [
      h(SignaturePadControl, { 'aria-label': 'Signature' }, () => [
        h(SignaturePadGuide),
        h(SignaturePadStrokes),
      ]),
      h(SignaturePadUndo),
      h(SignaturePadRedo),
      h(SignaturePadClear),
    ]),
  )
  await settle()
}

const trigger = cn(buttonVariants(button), styles.signaturePadButtonClassName)
const inkPaths = () => slot('signature-pad-strokes')!.querySelectorAll('path')
const paths = (element: Element) =>
  [...element.querySelectorAll('path')].map((path) => path.getAttribute('d'))

describe('SignaturePad', () => {
  it("renders the Control with the Input's box, a dashed Guide and the ink in currentColor", async () => {
    await example()
    expect(slot('signature-pad')!.getAttribute('class')).toBe(
      cn(styles.signaturePadClassName, 'mt-7'),
    )
    const control = slot('signature-pad-control')!
    expect(control.getAttribute('class')).toBe(styles.signaturePadControlClassName)
    expect(control.classList).toContain('border-input')
    expect(control.classList).toContain('focus-visible:ring-3')
    expect(control.getAttribute('role')).toBe('application')
    expect(control.getAttribute('aria-roledescription')).toBe('signature pad')
    const guide = slot('signature-pad-guide')!
    expect(guide.getAttribute('class')).toBe(styles.signaturePadGuideClassName)
    expect(guide.classList).toContain('border-dashed')
    expect(guide.getAttribute('aria-hidden')).toBe('true')
    const strokes = slot('signature-pad-strokes')!
    expect(strokes.tagName.toLowerCase()).toBe('svg')
    expect(strokes.getAttribute('class')).toBe(styles.signaturePadStrokesClassName)
    expect(strokes.querySelectorAll('path')).toHaveLength(1)
    expect(strokes.querySelector('path')!.getAttribute('fill')).toBe('currentColor')
  })

  it("renders Undo, Redo and Clear as 24 by 24 ghost icon buttons with lucide's Undo 2, Redo 2 and Eraser", async () => {
    await example()
    for (const [name, label] of [
      ['undo', 'Undo'],
      ['redo', 'Redo'],
      ['clear', 'Clear'],
    ] as const) {
      const element = slot(`signature-pad-${name}`)!
      expect(element.getAttribute('class')).toBe(trigger)
      expect(element.classList).toContain('size-6')
      expect(element.getAttribute('type')).toBe('button')
      expect(element.getAttribute('aria-label')).toBe(label)
      expect(paths(element)).toEqual(icons[name])
      expect(element.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    }
    expect(slot('signature-pad-undo')!.getAttribute('aria-disabled')).toBe('true')
    expect(slot('signature-pad-redo')!.getAttribute('aria-disabled')).toBe('true')
    expect(slot('signature-pad-clear')!.hasAttribute('aria-disabled')).toBe(false)
  })

  it('clears the pad on Clear, puts the stroke back on Undo and clears it again on Redo', async () => {
    await example()
    await interact(() => slot('signature-pad-clear')!.click())
    expect(inkPaths()).toHaveLength(0)
    expect(slot('signature-pad-control')!.hasAttribute('data-empty')).toBe(true)
    expect(slot('signature-pad-clear')!.getAttribute('aria-disabled')).toBe('true')
    expect(slot('signature-pad-undo')!.hasAttribute('aria-disabled')).toBe(false)
    await interact(() => slot('signature-pad-undo')!.click())
    expect(inkPaths()).toHaveLength(1)
    expect(slot('signature-pad-redo')!.hasAttribute('aria-disabled')).toBe(false)
    await interact(() => slot('signature-pad-redo')!.click())
    expect(inkPaths()).toHaveLength(0)
  })
})
