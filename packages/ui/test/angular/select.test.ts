import { SelectPortal } from '@hamur/ui-angular/select'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '../../angular/select/select.ts'
import * as styles from '../../styles/select.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { renderTemplate, slot } from './parts.ts'
import { placed, sideOffsetOf } from './positioning.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectPortal,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
]

const items = `[{ label: 'Apple', value: 'apple' }, { label: 'Banana', value: 'banana' }, { label: 'Cherry', value: 'cherry' }]`

function example(options: { open?: boolean; trigger?: string } = {}) {
  return `
    <ng-container uiSelect [items]="${items}" [defaultOpen]="${options.open ?? false}">
      <button uiSelectTrigger ${options.trigger ?? ''}>
        <span uiSelectValue placeholder="Pick a fruit"></span>
      </button>
      <ng-template hamurSelectPortal>
        <div uiSelectContent [class]="'mt-7'">
          <div uiSelectGroup>
            <div uiSelectLabel>Fruits</div>
            <div uiSelectItem value="apple">Apple</div>
            <div uiSelectItem value="banana">Banana</div>
            <div uiSelectItem value="cherry" disabled>Cherry</div>
          </div>
          <div uiSelectSeparator></div>
        </div>
      </ng-template>
    </ng-container>
  `
}

function selectItems() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="select-item"]')]
}

/** Waits for the portal's popup, which mounts after a pass. */
async function content() {
  return vi.waitFor(async () => {
    await flush()
    const element = slot('select-content')
    expect(element).not.toBe(null)
    return element!
  })
}

describe('Select', () => {
  it('renders the trigger with its classes, data-size and a hidden chevron, class last', async () => {
    await renderTemplate(parts, example({ trigger: `size="sm" [class]="'mt-7'"` }))
    const trigger = slot('select-trigger')!
    expect(classes(trigger)).toEqual(classesOf(cn(styles.selectTriggerClassName, 'mt-7')))
    expect(trigger.getAttribute('data-size')).toBe('sm')
    const value = slot('select-value')!
    expect(classes(value)).toEqual(classesOf(styles.selectValueClassName))
    expect(value.textContent).toBe('Pick a fruit')
    // Base UI marks the empty select, which the muted text keys on.
    expect(trigger.hasAttribute('data-placeholder')).toBe(true)
    const icon = trigger.querySelector('svg')!
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(classes(icon)).toEqual(classesOf(styles.selectTriggerIconClassName))
  })

  it('gives every popup part its data-slot and classes while open', async () => {
    await renderTemplate(parts, example({ open: true }))
    const popup = await content()
    expect(classes(popup)).toEqual(classesOf(cn(styles.selectContentClassName, 'mt-7')))
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(popup.getAttribute('data-align-trigger')).toBe('true')
    expect(classes(popup.parentElement!)).toEqual(
      classesOf(styles.selectContentPositionerClassName),
    )
    expect(classes(slot('select-group')!)).toEqual(classesOf(styles.selectGroupClassName))
    expect(classes(slot('select-label')!)).toEqual(classesOf(styles.selectLabelClassName))
    expect(classes(slot('select-separator')!)).toEqual(classesOf(styles.selectSeparatorClassName))
    expect(selectItems()).toHaveLength(3)
    expect(classes(selectItems()[0])).toEqual(classesOf(styles.selectItemClassName))
    expect(selectItems()[2].hasAttribute('data-disabled')).toBe(true)
    // The items are inside the Base UI list, between the scroll buttons.
    expect(selectItems()[0].closest('[role="listbox"]')!.parentElement).toBe(popup)
  })

  it('opens from the trigger and selects an item, which shows its label', async () => {
    await renderTemplate(parts, example())
    const trigger = slot('select-trigger')!
    expect(slot('select-content')).toBe(null)
    trigger.click()
    expect((await content()).hasAttribute('data-open')).toBe(true)

    selectItems()[1].click()
    await flush()
    expect(slot('select-value')!.textContent).toBe('Banana')
    expect(trigger.hasAttribute('data-placeholder')).toBe(false)
  })

  it('marks the selected item and renders its indicator', async () => {
    await renderTemplate(
      parts,
      `<ng-container uiSelect [items]="${items}" defaultValue="banana" [defaultOpen]="true">
        <button uiSelectTrigger><span uiSelectValue></span></button>
        <ng-template hamurSelectPortal>
          <div uiSelectContent>
            <div uiSelectItem value="apple">Apple</div>
            <div uiSelectItem value="banana">Banana</div>
          </div>
        </ng-template>
      </ng-container>`,
    )
    await content()
    const banana = selectItems()[1]
    expect(banana.hasAttribute('data-selected')).toBe(true)
    const text = banana.firstElementChild!
    expect(classes(text)).toEqual(classesOf(styles.selectItemTextClassName))
    const indicator = banana.lastElementChild!
    expect(indicator.tagName).toBe('SPAN')
    expect(classes(indicator)).toEqual(classesOf(styles.selectItemIndicatorClassName))
    expect(classes(indicator.querySelector('svg')!)).toEqual(classesOf(styles.selectIconClassName))
  })

  it.each([
    { name: "React's sideOffset of 4 unbound", attributes: '', offset: 4 },
    { name: 'a bound sideOffset', attributes: ` [sideOffset]="3"`, offset: 3 },
  ])('places the popup with $name', async ({ attributes, offset }) => {
    await renderTemplate(
      parts,
      `<ng-container uiSelect [items]="${items}" [defaultOpen]="true">
        <button uiSelectTrigger><span uiSelectValue></span></button>
        <ng-template hamurSelectPortal>
          <div uiSelectContent [alignItemWithTrigger]="false"${attributes}>
            <div uiSelectItem value="apple">Apple</div>
          </div>
        </ng-template>
      </ng-container>`,
    )
    const positioner = await placed(() => slot('select-content')?.parentElement ?? null)
    expect(sideOffsetOf(positioner)).toBe(offset)
  })
})
