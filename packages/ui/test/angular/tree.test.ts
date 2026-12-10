// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, expect, it } from 'vitest'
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
} from '../../angular/tree-select/tree-select.ts'
import {
  Tree,
  TreeGroup,
  TreeItem,
  TreeItemContent,
  TreeItemIndicator,
  TreeItemText,
  TreeItemToggle,
} from '../../angular/tree/tree.ts'
import { buttonVariants } from '../../styles/button.ts'
import * as select from '../../styles/tree-select.ts'
import * as styles from '../../styles/tree.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { slot } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
  Tree,
  TreeGroup,
  TreeItem,
  TreeItemContent,
  TreeItemIndicator,
  TreeItemText,
  TreeItemToggle,
]

const body = `
  <div uiTreeItem value="src">
    <div uiTreeItemContent>
      <span uiTreeItemToggle></span>
      <span uiTreeItemIndicator keepMounted></span>
      <span uiTreeItemText>src</span>
    </div>
    <div uiTreeGroup>
      <div uiTreeItem value="app">
        <div uiTreeItemContent>
          <span uiTreeItemIndicator keepMounted></span>
          <span uiTreeItemText>app.ts</span>
        </div>
      </div>
      <div uiTreeItem value="lib">
        <div uiTreeItemContent>
          <span uiTreeItemIndicator keepMounted></span>
          <span uiTreeItemText>lib.ts</span>
        </div>
      </div>
    </div>
  </div>
`

@Component({
  imports: parts,
  template: `
    <div uiTree aria-label="Files" class="mt-7" [defaultExpanded]="['src']" defaultValue="app">
      ${body}
    </div>
  `,
})
class Example {}

@Component({
  imports: parts,
  template: `
    <div
      uiTree
      aria-label="Files"
      class="mt-7"
      multiple
      cascade
      [defaultExpanded]="['src']"
      [defaultValue]="['app']"
    >
      ${body}
    </div>
  `,
})
class CascadeExample {}

const all = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]

describe('Tree', () => {
  it('renders every part with its classes, the rows indented by level', async () => {
    await render(Example)
    expect(slot('tree')!.getAttribute('role')).toBe('tree')
    expect(classes(slot('tree')!)).toEqual(classesOf(cn(styles.treeClassName, 'mt-7')))
    expect(classes(slot('tree-item')!)).toEqual(classesOf(styles.treeItemClassName))
    const [parent, child] = all('tree-item-content')
    expect(classes(parent)).toEqual(classesOf(styles.treeItemContentClassName))
    expect(parent.style.getPropertyValue('--tree-item-level')).toBe('1')
    expect(child.style.getPropertyValue('--tree-item-level')).toBe('2')
    expect(classes(slot('tree-item-text')!)).toEqual(classesOf(styles.treeItemTextClassName))
    expect(classes(slot('tree-group')!)).toEqual(classesOf(styles.treeGroupClassName))
    expect(classes(slot('tree-item-indicator')!)).toEqual(
      classesOf(styles.treeItemIndicatorClassName),
    )
  })

  it('draws the chevron in the toggle, which turns under data-expanded', async () => {
    await render(Example)
    const toggle = slot('tree-item-toggle')!
    expect(classes(toggle)).toEqual(classesOf(styles.treeItemToggleClassName))
    expect(toggle.getAttribute('aria-hidden')).toBe('true')
    expect(toggle.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    expect(toggle.hasAttribute('data-expanded')).toBe(true)
    toggle.click()
    await flush()
    expect(toggle.hasAttribute('data-expanded')).toBe(false)
  })

  it('gives the indicator a check and a dash, keyed on checked and mixed', async () => {
    await render(CascadeExample)
    await flush()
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

@Component({
  imports: [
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
  ],
  template: `
    <ng-container uiTreeSelect defaultOpen [defaultExpanded]="['src']" defaultValue="app">
      <button uiTreeSelectTrigger aria-label="File">
        <span uiTreeSelectValue placeholder="Pick a file"></span>
      </button>
      <button uiTreeSelectClear></button>
      <ng-template uiTreeSelectPortal>
        <div uiTreeSelectPositioner>
          <div uiTreeSelectPopup>
            <div uiTreeSelectTree aria-label="Files">
              <div uiTreeSelectItem value="src">
                <div uiTreeSelectItemContent>
                  <span uiTreeSelectItemToggle></span>
                  <span uiTreeSelectItemText>src</span>
                </div>
                <div uiTreeSelectGroup>
                  <div uiTreeSelectItem value="app">
                    <div uiTreeSelectItemContent>
                      <span uiTreeSelectItemText>app.ts</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
class SelectExample {}

describe('TreeSelect', () => {
  it("gives the trigger select's classes, its size and the chevron icon", async () => {
    await render(SelectExample)
    const trigger = slot('tree-select-trigger')!
    expect(trigger.getAttribute('role')).toBe('combobox')
    expect(classes(trigger)).toEqual(classesOf(select.treeSelectTriggerClassName))
    expect(trigger.getAttribute('data-size')).toBe('default')
    const icon = trigger.querySelector<HTMLElement>('[data-slot="tree-select-icon"]')!
    expect(classes(icon)).toEqual(classesOf(select.treeSelectIconClassName))
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(icon.textContent!.trim()).toBe('')
    expect(icon.querySelector('svg')).not.toBeNull()
    expect(classes(slot('tree-select-value')!)).toEqual(classesOf(select.treeSelectValueClassName))
  })

  it('names the clear button "Clear" and styles the popup and its rows', async () => {
    await render(SelectExample)
    await flush()
    const clear = slot('tree-select-clear')!
    expect(clear.getAttribute('aria-label')).toBe('Clear')
    expect(classes(clear)).toEqual(
      classesOf(
        cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' }), select.treeSelectClearClassName),
      ),
    )
    expect(classes(slot('tree-select-positioner')!)).toEqual(
      classesOf(select.treeSelectPositionerClassName),
    )
    expect(classes(slot('tree-select-popup')!)).toEqual(classesOf(select.treeSelectPopupClassName))
    expect(slot('tree-select-tree')!.getAttribute('role')).toBe('tree')
    expect(classes(slot('tree-select-tree')!)).toEqual(classesOf(select.treeSelectTreeClassName))
    expect(classes(slot('tree-select-item')!)).toEqual(classesOf(select.treeSelectItemClassName))
    expect(classes(slot('tree-select-item-content')!)).toEqual(
      classesOf(select.treeSelectItemContentClassName),
    )
    expect(classes(slot('tree-select-item-toggle')!)).toEqual(
      classesOf(select.treeSelectItemToggleClassName),
    )
    expect(classes(slot('tree-select-group')!)).toEqual(classesOf(select.treeSelectGroupClassName))
    expect(slot('tree-select-value')!.textContent).toBe('app.ts')
  })
})
