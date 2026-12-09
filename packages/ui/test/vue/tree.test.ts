import { h, nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { buttonVariants } from '../../styles/button.ts'
import * as select from '../../styles/tree-select.ts'
import * as styles from '../../styles/tree.ts'
import { cn } from '../../styles/utils.ts'
import {
  Tree,
  TreeGroup,
  TreeItem,
  TreeItemContent,
  TreeItemIndicator,
  TreeItemText,
  TreeItemToggle,
} from '../../vue/tree'
import {
  TreeSelect,
  TreeSelectClear,
  TreeSelectGroup,
  TreeSelectItem,
  TreeSelectItemContent,
  TreeSelectItemText,
  TreeSelectItemToggle,
  TreeSelectPopup,
  TreeSelectPortal,
  TreeSelectPositioner,
  TreeSelectTree,
  TreeSelectTrigger,
  TreeSelectValue,
} from '../../vue/tree-select'
import { unmountAll } from './mount.ts'
import { render, slot } from './parts.ts'

afterEach(unmountAll)

const leaf = (value: string, text: string) =>
  h(TreeItem, { value }, () =>
    h(TreeItemContent, null, () => [
      h(TreeItemIndicator, { keepMounted: true }),
      h(TreeItemText, null, () => text),
    ]),
  )

function example(cascade = false) {
  return render(() =>
    h(
      Tree,
      {
        'aria-label': 'Files',
        class: 'mt-7',
        multiple: cascade,
        cascade,
        defaultExpanded: ['src'],
        defaultValue: cascade ? ['app'] : 'app',
      },
      () =>
        h(TreeItem, { value: 'src' }, () => [
          h(TreeItemContent, null, () => [
            h(TreeItemToggle),
            h(TreeItemIndicator, { keepMounted: true }),
            h(TreeItemText, null, () => 'src'),
          ]),
          h(TreeGroup, null, () => [leaf('app', 'app.ts'), leaf('lib', 'lib.ts')]),
        ]),
    ),
  )
}

const all = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]

describe('Tree', () => {
  it('renders every part with its classes, the rows indented by level', async () => {
    await example()
    expect(slot('tree')!.getAttribute('role')).toBe('tree')
    expect(slot('tree')!.getAttribute('class')).toBe(cn(styles.treeClassName, 'mt-7'))
    expect(slot('tree-item')!.getAttribute('class')).toBe(styles.treeItemClassName)
    const [parent, child] = all('tree-item-content')
    expect(parent.getAttribute('class')).toBe(styles.treeItemContentClassName)
    expect(parent.style.getPropertyValue('--tree-item-level')).toBe('1')
    expect(child.style.getPropertyValue('--tree-item-level')).toBe('2')
    expect(slot('tree-item-text')!.getAttribute('class')).toBe(styles.treeItemTextClassName)
    expect(slot('tree-group')!.getAttribute('class')).toBe(styles.treeGroupClassName)
    expect(slot('tree-item-indicator')!.getAttribute('class')).toBe(
      styles.treeItemIndicatorClassName,
    )
  })

  it('draws the chevron in the toggle, which turns under data-expanded', async () => {
    await example()
    const toggle = slot('tree-item-toggle')!
    expect(toggle.getAttribute('class')).toBe(styles.treeItemToggleClassName)
    expect(toggle.getAttribute('aria-hidden')).toBe('true')
    expect(toggle.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    expect(toggle.hasAttribute('data-expanded')).toBe(true)
    toggle.click()
    await nextTick()
    await nextTick()
    expect(toggle.hasAttribute('data-expanded')).toBe(false)
  })

  it('gives the indicator a check and a dash, keyed on checked and mixed', async () => {
    await example(true)
    await nextTick()
    await nextTick()
    const [parent, app, lib] = all('tree-item-indicator')
    const [check, dash] = parent.querySelectorAll('svg')
    expect(check.getAttribute('class')).toBe(styles.treeItemIndicatorCheckClassName)
    expect(dash.getAttribute('class')).toBe(styles.treeItemIndicatorMixedClassName)
    expect(check.querySelector('path')!.getAttribute('d')).toBe('M20 6 9 17l-5-5')
    expect(dash.querySelector('path')!.getAttribute('d')).toBe('M5 12h14')
    expect(parent.hasAttribute('data-indeterminate')).toBe(true)
    expect(app.hasAttribute('data-checked')).toBe(true)
    expect(lib.hasAttribute('data-checked')).toBe(false)
    expect(slot('tree')!.hasAttribute('data-multiple')).toBe(true)
  })
})

function selectExample() {
  return render(() =>
    h(TreeSelect, { defaultOpen: true, defaultExpanded: ['src'], defaultValue: 'app' }, () => [
      h(TreeSelectTrigger, { 'aria-label': 'File' }, () =>
        h(TreeSelectValue, { placeholder: 'Pick a file' }),
      ),
      h(TreeSelectClear),
      h(TreeSelectPortal, null, () =>
        h(TreeSelectPositioner, null, () =>
          h(TreeSelectPopup, null, () =>
            h(TreeSelectTree, { 'aria-label': 'Files' }, () =>
              h(TreeSelectItem, { value: 'src' }, () => [
                h(TreeSelectItemContent, null, () => [
                  h(TreeSelectItemToggle),
                  h(TreeSelectItemText, null, () => 'src'),
                ]),
                h(TreeSelectGroup, null, () =>
                  h(TreeSelectItem, { value: 'app' }, () =>
                    h(TreeSelectItemContent, null, () =>
                      h(TreeSelectItemText, null, () => 'app.ts'),
                    ),
                  ),
                ),
              ]),
            ),
          ),
        ),
      ),
    ]),
  )
}

describe('TreeSelect', () => {
  it("gives the trigger select's classes, its size and the chevron icon", async () => {
    await selectExample()
    const trigger = slot('tree-select-trigger')!
    expect(trigger.getAttribute('role')).toBe('combobox')
    expect(trigger.getAttribute('class')).toBe(select.treeSelectTriggerClassName)
    expect(trigger.getAttribute('data-size')).toBe('default')
    const icon = trigger.querySelector<HTMLElement>('[data-slot="tree-select-icon"]')!
    expect(icon.getAttribute('class')).toBe(select.treeSelectIconClassName)
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(icon.textContent).toBe('')
    expect(icon.querySelector('svg')).not.toBeNull()
    expect(slot('tree-select-value')!.getAttribute('class')).toBe(select.treeSelectValueClassName)
  })

  it('names the clear button "Clear" and styles the popup and its rows', async () => {
    await selectExample()
    const clear = slot('tree-select-clear')!
    expect(clear.getAttribute('aria-label')).toBe('Clear')
    expect(clear.getAttribute('class')).toBe(
      cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' }), select.treeSelectClearClassName),
    )
    expect(slot('tree-select-positioner')!.getAttribute('class')).toBe(
      select.treeSelectPositionerClassName,
    )
    expect(slot('tree-select-popup')!.getAttribute('class')).toBe(select.treeSelectPopupClassName)
    expect(slot('tree-select-tree')!.getAttribute('role')).toBe('tree')
    expect(slot('tree-select-tree')!.getAttribute('class')).toBe(select.treeSelectTreeClassName)
    expect(slot('tree-select-item')!.getAttribute('class')).toBe(select.treeSelectItemClassName)
    expect(slot('tree-select-item-content')!.getAttribute('class')).toBe(
      select.treeSelectItemContentClassName,
    )
    expect(slot('tree-select-item-toggle')!.getAttribute('class')).toBe(
      select.treeSelectItemToggleClassName,
    )
    expect(slot('tree-select-group')!.getAttribute('class')).toBe(select.treeSelectGroupClassName)
    expect(slot('tree-select-value')!.textContent).toBe('app.ts')
  })
})
