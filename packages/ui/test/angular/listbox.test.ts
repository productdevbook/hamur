// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, expect, it } from 'vitest'
import {
  Listbox,
  ListboxEmpty,
  ListboxGroup,
  ListboxGroupLabel,
  ListboxItem,
  ListboxItemIndicator,
  ListboxItemText,
  ListboxSeparator,
} from '../../angular/listbox/listbox.ts'
import * as styles from '../../styles/listbox.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { slot } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
  Listbox,
  ListboxEmpty,
  ListboxGroup,
  ListboxGroupLabel,
  ListboxItem,
  ListboxItemIndicator,
  ListboxItemText,
  ListboxSeparator,
]

const body = `
  <div uiListboxGroup>
    <div uiListboxGroupLabel>Fruit</div>
    <div uiListboxItem value="apple">
      <span uiListboxItemText>Apple</span>
      <span uiListboxItemIndicator keepMounted></span>
    </div>
    <div uiListboxItem value="banana">
      <span uiListboxItemText>Banana</span>
      <span uiListboxItemIndicator keepMounted></span>
    </div>
  </div>
  <div uiListboxSeparator></div>
  <div uiListboxGroup>
    <div uiListboxGroupLabel>Vegetables</div>
    <div uiListboxItem value="carrot"><span uiListboxItemText>Carrot</span></div>
  </div>
`

@Component({
  imports: parts,
  template: `<div uiListbox aria-label="Fruit" class="mt-7" defaultValue="apple">${body}</div>`,
})
class Example {}

@Component({
  imports: parts,
  template: `
    <div uiListbox aria-label="Fruit" class="mt-7" multiple [defaultValue]="['apple']">${body}</div>
  `,
})
class MultipleExample {}

@Component({
  imports: parts,
  template: `
    <div uiListbox aria-label="Fruit" class="mt-7"><div uiListboxEmpty>No fruit</div></div>
  `,
})
class EmptyExample {}

const all = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]

describe('Listbox', () => {
  it('renders every part with its classes and roles', async () => {
    await render(Example)
    await flush()
    expect(slot('listbox')!.getAttribute('role')).toBe('listbox')
    expect(classes(slot('listbox')!)).toEqual(classesOf(cn(styles.listboxClassName, 'mt-7')))
    const [group] = all('listbox-group')
    expect(group.getAttribute('role')).toBe('group')
    expect(classes(group)).toEqual(classesOf(styles.listboxGroupClassName))
    expect(classes(slot('listbox-group-label')!)).toEqual(
      classesOf(styles.listboxGroupLabelClassName),
    )
    expect(slot('listbox-separator')!.getAttribute('role')).toBe('presentation')
    expect(classes(slot('listbox-separator')!)).toEqual(classesOf(styles.listboxSeparatorClassName))
    const [apple] = all('listbox-item')
    expect(apple.getAttribute('role')).toBe('option')
    expect(classes(apple)).toEqual(classesOf(styles.listboxItemClassName))
    expect(classes(all('listbox-item-text')[0])).toEqual(classesOf(styles.listboxItemTextClassName))
  })

  it('shows the empty message while there are no items', async () => {
    await render(EmptyExample)
    await flush()
    expect(slot('listbox')!.hasAttribute('data-empty')).toBe(true)
    expect(classes(slot('listbox-empty')!)).toEqual(classesOf(styles.listboxEmptyClassName))
    expect(slot('listbox-empty')!.textContent).toBe('No fruit')
  })

  it('draws the check in the indicator, a box in a multiple listbox', async () => {
    await render(MultipleExample)
    await flush()
    const [apple, banana] = all('listbox-item-indicator')
    expect(classes(apple)).toEqual(classesOf(styles.listboxItemIndicatorClassName))
    const check = apple.querySelector('svg')!
    expect(check.getAttribute('class')).toBe(styles.listboxItemIndicatorCheckClassName)
    expect(check.getAttribute('aria-hidden')).toBe('true')
    expect(check.querySelector('path')!.getAttribute('d')).toBe('M20 6 9 17l-5-5')
    expect(apple.hasAttribute('data-selected')).toBe(true)
    expect(banana.hasAttribute('data-selected')).toBe(false)
    expect(slot('listbox')!.hasAttribute('data-multiple')).toBe(true)
    all('listbox-item')[1].click()
    await flush()
    expect(banana.hasAttribute('data-selected')).toBe(true)
    expect(all('listbox-item')[1].getAttribute('aria-selected')).toBe('true')
    expect(apple.hasAttribute('data-selected')).toBe(true)
  })
})
