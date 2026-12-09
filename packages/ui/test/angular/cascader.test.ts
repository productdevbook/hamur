// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, expect, it } from 'vitest'
import { buttonVariants } from '../../angular/button/button.ts'
import {
  Cascader,
  CascaderClear,
  CascaderColumn,
  CascaderColumns,
  CascaderItem,
  CascaderItemIcon,
  CascaderItemIndicator,
  CascaderItemText,
  CascaderLabel,
  CascaderTrigger,
  CascaderValue,
} from '../../angular/cascader/cascader.ts'
import * as styles from '../../styles/cascader.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { slot } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const CHILDREN: Record<string, string[]> = {
  asia: ['japan', 'korea'],
  japan: ['tokyo', 'osaka'],
  korea: ['seoul'],
  europe: ['france'],
  france: ['paris'],
}

class Data {
  readonly items = ['asia', 'europe']
  readonly getItemChildren = (value: string) => CHILDREN[value]
  readonly itemToStringLabel = (value: string) => value[0].toUpperCase() + value.slice(1)
}

@Component({
  selector: 'cascader-inline',
  imports: [
    Cascader,
    CascaderColumn,
    CascaderColumns,
    CascaderItem,
    CascaderItemIcon,
    CascaderItemIndicator,
    CascaderItemText,
    CascaderLabel,
  ],
  template: `
    <ng-container
      uiCascader
      [items]="items"
      [getItemChildren]="getItemChildren"
      [itemToStringLabel]="itemToStringLabel"
      defaultValue="tokyo"
    >
      <div uiCascaderLabel class="mt-7">Location</div>
      <div uiCascaderColumns #columns="uiCascaderColumns">
        @for (column of columns.columns(); track column.parent) {
          <div uiCascaderColumn [column]="column">
            @for (item of column.items; track item) {
              <div uiCascaderItem [value]="item" [attr.data-value]="item">
                <span uiCascaderItemText></span>
                <span uiCascaderItemIndicator></span>
                <span uiCascaderItemIcon></span>
              </div>
            }
          </div>
        }
      </div>
    </ng-container>
  `,
})
class Inline extends Data {}

@Component({
  selector: 'cascader-trigger',
  imports: [Cascader, CascaderClear, CascaderTrigger, CascaderValue],
  template: `
    <ng-container
      uiCascader
      [items]="items"
      [getItemChildren]="getItemChildren"
      [itemToStringLabel]="itemToStringLabel"
      defaultValue="tokyo"
    >
      <button uiCascaderTrigger aria-label="Location">
        <span uiCascaderValue placeholder="Choose a city"></span>
      </button>
      <button uiCascaderClear></button>
    </ng-container>
  `,
})
class Trigger extends Data {}

async function settle() {
  await flush()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await flush()
}

async function interact(action: () => void) {
  action()
  await settle()
}

const all = (name: string) => [...document.querySelectorAll(`[data-slot="${name}"]`)]
const item = (value: string) => document.querySelector(`[data-value="${value}"]`)!
const paths = (element: Element) =>
  [...element.querySelectorAll('path')].map((path) => path.getAttribute('d'))

describe('Cascader', () => {
  it('renders the inline columns of the open path side by side, each a list of rows', async () => {
    await render(Inline)
    await settle()
    expect(classes(slot('cascader-label')!)).toEqual(
      classesOf(cn(styles.cascaderLabelClassName, 'mt-7')),
    )
    const columns = slot('cascader-columns')!
    expect(classes(columns)).toEqual(classesOf(styles.cascaderColumnsClassName))
    expect(columns.getAttribute('role')).toBe('tree')
    expect(all('cascader-column')).toHaveLength(3)
    for (const column of all('cascader-column')) {
      expect(classes(column)).toEqual(classesOf(styles.cascaderColumnClassName))
      expect(column.classList).toContain('w-44')
    }
    expect(classes(item('tokyo'))).toEqual(classesOf(styles.cascaderItemClassName))
    expect(item('tokyo').getAttribute('role')).toBe('treeitem')
    expect(item('japan').hasAttribute('data-expanded')).toBe(true)
    const text = item('tokyo').querySelector('[data-slot="cascader-item-text"]')!
    expect(classes(text)).toEqual(classesOf(styles.cascaderItemTextClassName))
    expect(text.textContent).toBe('Tokyo')
  })

  it("draws lucide's Chevron Right on parents only and the Check on the chosen leaf", async () => {
    await render(Inline)
    await settle()
    const icon = item('asia').querySelector('[data-slot="cascader-item-icon"]')!
    expect(classes(icon)).toEqual(classesOf(styles.cascaderItemIconClassName))
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(paths(icon)).toEqual(['m9 18 6-6-6-6'])
    expect(icon.textContent).toBe('')
    expect(item('tokyo').querySelector('[data-slot="cascader-item-icon"]')).toBeNull()
    const indicator = item('tokyo').querySelector('[data-slot="cascader-item-indicator"]')!
    expect(classes(indicator)).toEqual(classesOf(styles.cascaderItemIndicatorClassName))
    expect(paths(indicator)).toEqual(['M20 6 9 17l-5-5', 'M5 12h14'])
    expect(indicator.querySelector('svg')!.getAttribute('class')).toBe(
      styles.cascaderItemIndicatorCheckClassName,
    )
    expect(item('osaka').querySelector('[data-slot="cascader-item-indicator"]')).toBeNull()
  })

  it('renders the Trigger with the path and a chevron, and a Clear named Clear that empties it', async () => {
    await render(Trigger)
    await settle()
    const trigger = slot('cascader-trigger')!
    expect(classes(trigger)).toEqual(classesOf(styles.cascaderTriggerClassName))
    expect(trigger.getAttribute('data-size')).toBe('default')
    expect(trigger.getAttribute('role')).toBe('combobox')
    expect(classes(slot('cascader-value')!)).toEqual(classesOf(styles.cascaderValueClassName))
    expect(slot('cascader-value')!.textContent).toBe('Asia / Japan / Tokyo')
    expect(paths(slot('cascader-icon')!)).toEqual(['m6 9 6 6 6-6'])
    const button = slot('cascader-clear')!
    expect(classes(button)).toEqual(
      classesOf(
        cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' }), styles.cascaderClearClassName),
      ),
    )
    expect(button.getAttribute('aria-label')).toBe('Clear')
    expect(paths(button)).toEqual(['M18 6 6 18', 'm6 6 12 12'])
    await interact(() => button.click())
    expect(slot('cascader-clear')).toBeNull()
    expect(slot('cascader-value')!.textContent).toBe('Choose a city')
    expect(slot('cascader-value')!.hasAttribute('data-placeholder')).toBe(true)
  })
})
