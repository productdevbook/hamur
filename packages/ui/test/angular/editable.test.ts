// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, expect, it } from 'vitest'
import { buttonVariants } from '../../angular/button/button.ts'
import {
  Editable,
  EditableCancelTrigger,
  EditableEditTrigger,
  EditableInput,
  EditablePreview,
  EditableSubmitTrigger,
} from '../../angular/editable/editable.ts'
import * as styles from '../../styles/editable.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { slot } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const imports = [
  Editable,
  EditableCancelTrigger,
  EditableEditTrigger,
  EditableInput,
  EditablePreview,
  EditableSubmitTrigger,
]

@Component({
  selector: 'editable-example',
  imports,
  template: `
    <div uiEditable class="mt-7" defaultValue="Ada">
      <span uiEditablePreview aria-label="Display name"></span>
      <input uiEditableInput aria-label="Display name" />
      <button uiEditableEditTrigger></button>
      <button uiEditableSubmitTrigger></button>
      <button uiEditableCancelTrigger></button>
    </div>
  `,
})
class Example {}

@Component({
  selector: 'editable-textarea',
  imports: [Editable, EditableInput, EditablePreview],
  template: `
    <div uiEditable placeholder="Add a bio" required>
      <span uiEditablePreview aria-label="Bio"></span>
      <textarea uiEditableInput aria-label="Bio"></textarea>
    </div>
  `,
})
class TextareaExample {}

const trigger = classesOf(
  cn(buttonVariants({ variant: 'ghost', size: 'icon-xs' }), styles.editableTriggerClassName),
)
const paths = (element: Element) =>
  [...element.querySelectorAll('path')].map((path) => path.getAttribute('d'))

function type(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const prototype = Object.getPrototypeOf(input) as object
  Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }))
}

function press(target: Element, key: string, init: KeyboardEventInit = {}) {
  target.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
  )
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

describe('Editable', () => {
  it('renders the Preview as a button and the EditTrigger as a 24 by 24 ghost icon button with a pencil', async () => {
    await render(Example)
    await settle()
    expect(classes(slot('editable')!)).toEqual(classesOf(cn(styles.editableClassName, 'mt-7')))
    const preview = slot('editable-preview')!
    expect(preview.getAttribute('role')).toBe('button')
    expect(preview.getAttribute('tabindex')).toBe('-1')
    expect(preview.textContent).toBe('Ada')
    expect(classes(preview)).toEqual(classesOf(styles.editablePreviewClassName))
    expect(preview.classList).toContain('min-w-6')
    expect(preview.classList).toContain('whitespace-pre-wrap')
    const edit = slot('editable-edit-trigger')!
    expect(classes(edit)).toEqual(trigger)
    expect(edit.classList).toContain('size-6')
    expect(edit.getAttribute('type')).toBe('button')
    expect(edit.getAttribute('aria-label')).toBe('Edit')
    expect(paths(edit)).toEqual([
      'M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z',
      'm15 5 4 4',
    ])
    expect(edit.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    expect(slot('editable-input')).toBeNull()
    expect(slot('editable-submit-trigger')).toBeNull()
    expect(slot('editable-cancel-trigger')).toBeNull()
  })

  it('opens the Input with Save and Cancel on an EditTrigger press, and Save commits the draft', async () => {
    await render(Example)
    await settle()
    await interact(() => slot('editable-edit-trigger')!.click())
    const input = slot('editable-input') as HTMLInputElement
    expect(classes(input)).toEqual(classesOf(styles.editableInputClassName))
    expect(input.getAttribute('type')).toBe('text')
    expect(input.hasAttribute('data-editing')).toBe(true)
    expect(input.value).toBe('Ada')
    expect(slot('editable-preview')).toBeNull()
    expect(slot('editable-edit-trigger')).toBeNull()
    const submit = slot('editable-submit-trigger')!
    const cancel = slot('editable-cancel-trigger')!
    expect(classes(submit)).toEqual(trigger)
    expect(submit.getAttribute('aria-label')).toBe('Save')
    expect(paths(submit)).toEqual(['M20 6 9 17l-5-5'])
    expect(classes(cancel)).toEqual(trigger)
    expect(cancel.getAttribute('aria-label')).toBe('Cancel')
    expect(paths(cancel)).toEqual(['M18 6 6 18', 'm6 6 12 12'])
    await interact(() => type(input, 'Grace'))
    await interact(() => submit.click())
    expect(slot('editable-input')).toBeNull()
    expect(slot('editable-preview')!.textContent).toBe('Grace')
  })

  it('shows the placeholder while empty and marks a refused commit in a textarea Input', async () => {
    await render(TextareaExample)
    await settle()
    const preview = slot('editable-preview')!
    expect(preview.textContent).toBe('Add a bio')
    expect(preview.hasAttribute('data-empty')).toBe(true)
    expect(preview.getAttribute('tabindex')).toBe('0')
    await interact(() => preview.click())
    const input = slot('editable-input') as HTMLTextAreaElement
    expect(input.tagName).toBe('TEXTAREA')
    expect(classes(input)).toEqual(classesOf(styles.editableInputClassName))
    await interact(() => type(input, 'Line one\nLine two'))
    await interact(() => press(input, 'Enter', { ctrlKey: true }))
    expect(slot('editable-preview')!.textContent).toBe('Line one\nLine two')
    await interact(() => slot('editable-preview')!.click())
    const again = slot('editable-input') as HTMLTextAreaElement
    await interact(() => type(again, ''))
    await interact(() => press(again, 'Enter', { ctrlKey: true }))
    expect(slot('editable-input')).toBe(again)
    expect(again.getAttribute('aria-invalid')).toBe('true')
    expect(again.hasAttribute('data-rejected')).toBe(true)
  })
})
