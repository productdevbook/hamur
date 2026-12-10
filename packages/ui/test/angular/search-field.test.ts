// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, expect, it } from 'vitest'
import { buttonVariants } from '../../angular/button/button.ts'
import {
  SearchField,
  SearchFieldClear,
  SearchFieldIcon,
  SearchFieldInput,
} from '../../angular/search-field/search-field.ts'
import * as styles from '../../styles/search-field.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { slot } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const imports = [SearchField, SearchFieldClear, SearchFieldIcon, SearchFieldInput]

@Component({
  selector: 'search-field-example',
  imports,
  template: `
    <div uiSearchField class="mt-7">
      <span uiSearchFieldIcon></span>
      <input uiSearchFieldInput aria-label="Search" />
      <button uiSearchFieldClear></button>
    </div>
  `,
})
class Example {}

@Component({
  selector: 'search-field-kept',
  imports,
  template: `
    <div uiSearchField>
      <span uiSearchFieldIcon></span>
      <input uiSearchFieldInput aria-label="Search" />
      <button uiSearchFieldClear keepMounted></button>
    </div>
  `,
})
class KeptExample {}

async function settle() {
  await flush()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await flush()
}

async function interact(action: () => void) {
  action()
  await settle()
}

const clear = classesOf(
  cn(buttonVariants({ variant: 'ghost', size: 'icon-xs' }), styles.searchFieldClearClassName),
)
const paths = (element: Element) =>
  [...element.querySelectorAll('path')].map((path) => path.getAttribute('d'))

function type(input: HTMLInputElement, value: string) {
  const prototype = Object.getPrototypeOf(input) as object
  Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }))
}

describe('SearchField', () => {
  it('renders the Root as a relative row, the Input with room at both ends and the Icon with a magnifying glass', async () => {
    await render(Example)
    await settle()
    expect(classes(slot('search-field')!)).toEqual(
      classesOf(cn(styles.searchFieldClassName, 'mt-7')),
    )
    const input = slot('search-field-input')!
    expect(classes(input)).toEqual(classesOf(styles.searchFieldInputClassName))
    expect(input.classList).toContain('ps-9')
    expect(input.classList).toContain('pe-9')
    expect(input.getAttribute('type')).toBe('text')
    expect(input.getAttribute('role')).toBe('searchbox')
    const icon = slot('search-field-icon')!
    expect(classes(icon)).toEqual(classesOf(styles.searchFieldIconClassName))
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(icon.classList).toContain('start-3')
    expect(paths(icon)).toEqual(['m21 21-4.3-4.3'])
    expect(icon.querySelector('circle')!.getAttribute('r')).toBe('8')
    expect(slot('search-field-clear')).toBeNull()
  })

  it('shows the Clear as a 24 by 24 ghost icon button with an X once the field is filled, and a press empties the field and refocuses the Input', async () => {
    await render(Example)
    await settle()
    const input = slot('search-field-input') as HTMLInputElement
    await interact(() => type(input, 'ada'))
    const button = slot('search-field-clear')!
    expect(classes(button)).toEqual(clear)
    expect(button.classList).toContain('size-6')
    expect(button.classList).toContain('data-visible:inline-flex')
    expect(button.hasAttribute('data-visible')).toBe(true)
    expect(button.getAttribute('type')).toBe('button')
    expect(button.getAttribute('tabindex')).toBe('-1')
    expect(button.getAttribute('aria-label')).toBe('Clear search')
    expect(paths(button)).toEqual(['M18 6 6 18', 'm6 6 12 12'])
    expect(button.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    expect(document.activeElement).not.toBe(input)
    await interact(() => button.click())
    expect(input.value).toBe('')
    expect(document.activeElement).toBe(input)
    expect(slot('search-field-clear')).toBeNull()
  })

  it('keeps a mounted Clear without data-visible while the field is empty', async () => {
    await render(KeptExample)
    await settle()
    const button = slot('search-field-clear')!
    expect(button.hasAttribute('data-visible')).toBe(false)
    expect(button.classList).toContain('hidden')
    await interact(() => type(slot('search-field-input') as HTMLInputElement, 'ada'))
    expect(slot('search-field-clear')!.hasAttribute('data-visible')).toBe(true)
  })
})
