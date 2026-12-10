import { h, nextTick } from 'vue'
import type { CascaderColumnData } from '@hamur/ui-vue/cascader'
import { afterEach, describe, expect, it } from 'vitest'
import { buttonVariants } from '../../vue/button'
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
} from '../../vue/cascader'
import * as styles from '../../styles/cascader.ts'
import { cn } from '../../styles/utils.ts'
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

const CHILDREN: Record<string, string[]> = {
  asia: ['japan', 'korea'],
  japan: ['tokyo', 'osaka'],
  korea: ['seoul'],
  europe: ['france'],
  france: ['paris'],
}
const data = {
  items: ['asia', 'europe'],
  getItemChildren: (value: string) => CHILDREN[value],
  itemToStringLabel: (value: string) => value[0].toUpperCase() + value.slice(1),
}

async function inline() {
  await render(() =>
    h(Cascader, { ...data, defaultValue: 'tokyo' }, () => [
      h(CascaderLabel, { class: 'mt-7' }, () => 'Location'),
      h(CascaderColumns, null, {
        column: (column: CascaderColumnData) =>
          h(
            CascaderColumn,
            { key: String(column.parent), column },
            {
              item: (item: string) =>
                h(CascaderItem, { key: item, value: item, 'data-value': item }, () => [
                  h(CascaderItemText),
                  h(CascaderItemIndicator),
                  h(CascaderItemIcon),
                ]),
            },
          ),
      }),
    ]),
  )
  await settle()
}

const all = (name: string) => [...document.querySelectorAll(`[data-slot="${name}"]`)]
const item = (value: string) => document.querySelector(`[data-value="${value}"]`)!
const paths = (element: Element) =>
  [...element.querySelectorAll('path')].map((path) => path.getAttribute('d'))

describe('Cascader', () => {
  it('renders the inline columns of the open path side by side, each a list of rows', async () => {
    await inline()
    expect(slot('cascader-label')!.getAttribute('class')).toBe(
      cn(styles.cascaderLabelClassName, 'mt-7'),
    )
    const columns = slot('cascader-columns')!
    expect(columns.getAttribute('class')).toBe(styles.cascaderColumnsClassName)
    expect(columns.getAttribute('role')).toBe('tree')
    expect(all('cascader-column')).toHaveLength(3)
    for (const column of all('cascader-column')) {
      expect(column.getAttribute('class')).toBe(styles.cascaderColumnClassName)
      expect(column.classList).toContain('w-44')
    }
    expect(item('tokyo').getAttribute('class')).toBe(styles.cascaderItemClassName)
    expect(item('tokyo').getAttribute('role')).toBe('treeitem')
    expect(item('japan').hasAttribute('data-expanded')).toBe(true)
    const text = item('tokyo').querySelector('[data-slot="cascader-item-text"]')!
    expect(text.getAttribute('class')).toBe(styles.cascaderItemTextClassName)
    expect(text.textContent).toBe('Tokyo')
  })

  it("draws lucide's Chevron Right on parents only and the Check on the chosen leaf", async () => {
    await inline()
    const icon = item('asia').querySelector('[data-slot="cascader-item-icon"]')!
    expect(icon.getAttribute('class')).toBe(styles.cascaderItemIconClassName)
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(paths(icon)).toEqual(['m9 18 6-6-6-6'])
    expect(item('tokyo').querySelector('[data-slot="cascader-item-icon"]')).toBeNull()
    const indicator = item('tokyo').querySelector('[data-slot="cascader-item-indicator"]')!
    expect(indicator.getAttribute('class')).toBe(styles.cascaderItemIndicatorClassName)
    expect(paths(indicator)).toEqual(['M20 6 9 17l-5-5', 'M5 12h14'])
    expect(indicator.querySelector('svg')!.getAttribute('class')).toBe(
      styles.cascaderItemIndicatorCheckClassName,
    )
    expect(item('osaka').querySelector('[data-slot="cascader-item-indicator"]')).toBeNull()
  })

  it('renders the Trigger with the path and a chevron, and a Clear named Clear that empties it', async () => {
    await render(() =>
      h(Cascader, { ...data, defaultValue: 'tokyo' }, () => [
        h(CascaderTrigger, { 'aria-label': 'Location' }, () => [
          h(CascaderValue, { placeholder: 'Choose a city' }),
        ]),
        h(CascaderClear),
      ]),
    )
    await settle()
    const trigger = slot('cascader-trigger')!
    expect(trigger.getAttribute('class')).toBe(styles.cascaderTriggerClassName)
    expect(trigger.getAttribute('data-size')).toBe('default')
    expect(trigger.getAttribute('role')).toBe('combobox')
    expect(slot('cascader-value')!.getAttribute('class')).toBe(styles.cascaderValueClassName)
    expect(slot('cascader-value')!.textContent).toBe('Asia / Japan / Tokyo')
    expect(paths(slot('cascader-icon')!)).toEqual(['m6 9 6 6 6-6'])
    const button = slot('cascader-clear')!
    expect(button.getAttribute('class')).toBe(
      cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' }), styles.cascaderClearClassName),
    )
    expect(button.getAttribute('aria-label')).toBe('Clear')
    expect(paths(button)).toEqual(['M18 6 6 18', 'm6 6 12 12'])
    await interact(() => button.click())
    expect(slot('cascader-clear')).toBeNull()
    expect(slot('cascader-value')!.textContent).toBe('Choose a city')
    expect(slot('cascader-value')!.hasAttribute('data-placeholder')).toBe(true)
  })
})
