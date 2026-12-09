// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, expect, it } from 'vitest'
import {
  GridList,
  GridListGroup,
  GridListGroupLabel,
  GridListItem,
  GridListItemContent,
  GridListItemDescription,
  GridListItemHandle,
  GridListItemIndicator,
  GridListItemText,
} from '../../angular/grid-list/grid-list.ts'
import * as styles from '../../styles/grid-list.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { slot } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
  GridList,
  GridListGroup,
  GridListGroupLabel,
  GridListItem,
  GridListItemContent,
  GridListItemDescription,
  GridListItemHandle,
  GridListItemIndicator,
  GridListItemText,
]

const body = `
  <div uiGridListGroup>
    <div uiGridListGroupLabel>Recent</div>
    <div uiGridListItem value="report">
      <div uiGridListItemContent>
        <span uiGridListItemHandle></span>
        <span uiGridListItemIndicator keepMounted></span>
        <span uiGridListItemText>Report.pdf</span>
        <span uiGridListItemDescription>2 MB</span>
      </div>
    </div>
    <div uiGridListItem value="notes">
      <div uiGridListItemContent>
        <span uiGridListItemHandle></span>
        <span uiGridListItemIndicator keepMounted></span>
        <span uiGridListItemText>Notes.md</span>
      </div>
    </div>
  </div>
`

@Component({
  imports: parts,
  template: `
    <div uiGridList aria-label="Files" class="mt-7" selectable defaultValue="report">${body}</div>
  `,
})
class Example {}

@Component({
  imports: parts,
  template: `
    <div uiGridList aria-label="Files" class="mt-7" selectable multiple [defaultValue]="['report']">
      ${body}
    </div>
  `,
})
class MultipleExample {}

@Component({
  imports: parts,
  template: ` <div uiGridList aria-label="Files" class="mt-7" allowMove>${body}</div> `,
})
class MoveExample {}

const all = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]

describe('GridList', () => {
  it('renders every part with its classes and roles', async () => {
    await render(Example)
    await flush()
    expect(slot('grid-list')!.getAttribute('role')).toBe('grid')
    expect(classes(slot('grid-list')!)).toEqual(classesOf(cn(styles.gridListClassName, 'mt-7')))
    expect(slot('grid-list')!.getAttribute('data-layout')).toBe('list')
    expect(slot('grid-list-group')!.getAttribute('role')).toBe('rowgroup')
    expect(classes(slot('grid-list-group')!)).toEqual(classesOf(styles.gridListGroupClassName))
    expect(classes(slot('grid-list-group-label')!)).toEqual(
      classesOf(styles.gridListGroupLabelClassName),
    )
    const [first] = all('grid-list-item')
    expect(first.getAttribute('role')).toBe('row')
    expect(classes(first)).toEqual(classesOf(styles.gridListItemClassName))
    const [cell] = all('grid-list-item-content')
    expect(cell.getAttribute('role')).toBe('gridcell')
    expect(classes(cell)).toEqual(classesOf(styles.gridListItemContentClassName))
    expect(classes(slot('grid-list-item-text')!)).toEqual(
      classesOf(styles.gridListItemTextClassName),
    )
    expect(classes(slot('grid-list-item-description')!)).toEqual(
      classesOf(styles.gridListItemDescriptionClassName),
    )
    expect(first.getAttribute('aria-describedby')).toBe(slot('grid-list-item-description')!.id)
  })

  it('draws the check in the indicator, a box in a multiple list', async () => {
    await render(MultipleExample)
    await flush()
    const [report, notes] = all('grid-list-item-indicator')
    expect(classes(report)).toEqual(classesOf(styles.gridListItemIndicatorClassName))
    const check = report.querySelector('svg')!
    expect(check.getAttribute('class')).toBe(styles.gridListItemIndicatorCheckClassName)
    expect(check.getAttribute('aria-hidden')).toBe('true')
    expect(check.querySelector('path')!.getAttribute('d')).toBe('M20 6 9 17l-5-5')
    expect(report.hasAttribute('data-selected')).toBe(true)
    expect(notes.hasAttribute('data-selected')).toBe(false)
    expect(slot('grid-list')!.hasAttribute('data-multiple')).toBe(true)
    notes.click()
    await flush()
    expect(notes.hasAttribute('data-selected')).toBe(true)
    expect(all('grid-list-item')[1].getAttribute('aria-selected')).toBe('true')
  })

  it("draws lucide's grip in the handle, which is the row's drag source", async () => {
    await render(MoveExample)
    await flush()
    const handle = slot('grid-list-item-handle')!
    expect(classes(handle)).toEqual(classesOf(styles.gridListItemHandleClassName))
    expect(handle.getAttribute('aria-hidden')).toBe('true')
    expect(handle.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    expect(handle.querySelectorAll('svg circle')).toHaveLength(6)
    expect(handle.getAttribute('draggable')).toBe('true')
    expect(slot('grid-list-item')!.getAttribute('draggable')).not.toBe('true')
  })
})
