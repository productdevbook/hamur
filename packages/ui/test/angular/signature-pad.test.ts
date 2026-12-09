// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, expect, it } from 'vitest'
import { buttonVariants } from '../../angular/button/button.ts'
import {
  SignaturePad,
  SignaturePadClear,
  SignaturePadControl,
  SignaturePadGuide,
  SignaturePadRedo,
  SignaturePadStrokes,
  SignaturePadUndo,
} from '../../angular/signature-pad/signature-pad.ts'
import * as styles from '../../styles/signature-pad.ts'
import { cn } from '../../styles/utils.ts'
import { button, icons, stroke } from '../signature-pad-fixture.ts'
import { classes, classesOf } from './classes.ts'
import { slot } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

@Component({
  selector: 'signature-pad-example',
  imports: [
    SignaturePad,
    SignaturePadClear,
    SignaturePadControl,
    SignaturePadGuide,
    SignaturePadRedo,
    SignaturePadStrokes,
    SignaturePadUndo,
  ],
  template: `
    <div uiSignaturePad class="mt-7" [defaultValue]="strokes">
      <div uiSignaturePadControl aria-label="Signature">
        <div uiSignaturePadGuide></div>
        <svg uiSignaturePadStrokes></svg>
      </div>
      <button uiSignaturePadUndo></button>
      <button uiSignaturePadRedo></button>
      <button uiSignaturePadClear></button>
    </div>
  `,
})
class Example {
  protected readonly strokes = [stroke]
}

async function settle() {
  await flush()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await flush()
}

async function interact(action: () => void) {
  action()
  await settle()
}

const trigger = classesOf(cn(buttonVariants(button), styles.signaturePadButtonClassName))
const inkPaths = () => slot('signature-pad-strokes')!.querySelectorAll('path')
const paths = (element: Element) =>
  [...element.querySelectorAll('path')].map((path) => path.getAttribute('d'))

describe('SignaturePad', () => {
  it("renders the Control with the Input's box, a dashed Guide and the ink in currentColor", async () => {
    await render(Example)
    await settle()
    expect(classes(slot('signature-pad')!)).toEqual(
      classesOf(cn(styles.signaturePadClassName, 'mt-7')),
    )
    const control = slot('signature-pad-control')!
    expect(classes(control)).toEqual(classesOf(styles.signaturePadControlClassName))
    expect(control.classList).toContain('border-input')
    expect(control.classList).toContain('focus-visible:ring-3')
    expect(control.getAttribute('role')).toBe('application')
    expect(control.getAttribute('aria-roledescription')).toBe('signature pad')
    const guide = slot('signature-pad-guide')!
    expect(classes(guide)).toEqual(classesOf(styles.signaturePadGuideClassName))
    expect(guide.classList).toContain('border-dashed')
    expect(guide.getAttribute('aria-hidden')).toBe('true')
    const strokes = slot('signature-pad-strokes')!
    expect(strokes.tagName.toLowerCase()).toBe('svg')
    expect(classes(strokes)).toEqual(classesOf(styles.signaturePadStrokesClassName))
    expect(strokes.querySelectorAll('path')).toHaveLength(1)
    expect(strokes.querySelector('path')!.getAttribute('fill')).toBe('currentColor')
  })

  it("renders Undo, Redo and Clear as 24 by 24 ghost icon buttons with lucide's Undo 2, Redo 2 and Eraser", async () => {
    await render(Example)
    await settle()
    for (const [name, label] of [
      ['undo', 'Undo'],
      ['redo', 'Redo'],
      ['clear', 'Clear'],
    ] as const) {
      const element = slot(`signature-pad-${name}`)!
      expect(classes(element)).toEqual(trigger)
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
    await render(Example)
    await settle()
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
