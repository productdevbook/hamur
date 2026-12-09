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
} from '../../solid/grid-list.tsx'
import * as styles from '../../styles/grid-list.ts'
import { cn } from '../../styles/utils.ts'
import { slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

function Example(props: { multiple?: boolean; allowMove?: boolean }) {
  return (
    <GridList
      aria-label="Files"
      class="mt-7"
      selectable
      multiple={props.multiple}
      allowMove={props.allowMove}
      defaultValue={props.multiple ? ['report'] : 'report'}
    >
      <GridListGroup>
        <GridListGroupLabel>Recent</GridListGroupLabel>
        <GridListItem value="report">
          <GridListItemContent>
            <GridListItemHandle />
            <GridListItemIndicator keepMounted />
            <GridListItemText>Report.pdf</GridListItemText>
            <GridListItemDescription>2 MB</GridListItemDescription>
          </GridListItemContent>
        </GridListItem>
        <GridListItem value="notes">
          <GridListItemContent>
            <GridListItemHandle />
            <GridListItemIndicator keepMounted />
            <GridListItemText>Notes.md</GridListItemText>
          </GridListItemContent>
        </GridListItem>
      </GridListGroup>
    </GridList>
  )
}

const all = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]

describe('GridList', () => {
  it('renders every part with its classes and roles', async () => {
    await render(() => <Example />)
    expect(slot('grid-list')!.getAttribute('role')).toBe('grid')
    expect(slot('grid-list')!.getAttribute('class')).toBe(cn(styles.gridListClassName, 'mt-7'))
    expect(slot('grid-list')!.getAttribute('data-layout')).toBe('list')
    expect(slot('grid-list-group')!.getAttribute('role')).toBe('rowgroup')
    expect(slot('grid-list-group')!.getAttribute('class')).toBe(styles.gridListGroupClassName)
    expect(slot('grid-list-group-label')!.getAttribute('class')).toBe(
      styles.gridListGroupLabelClassName,
    )
    const [row] = all('grid-list-item')
    expect(row.getAttribute('role')).toBe('row')
    expect(row.getAttribute('class')).toBe(styles.gridListItemClassName)
    const [cell] = all('grid-list-item-content')
    expect(cell.getAttribute('role')).toBe('gridcell')
    expect(cell.getAttribute('class')).toBe(styles.gridListItemContentClassName)
    expect(slot('grid-list-item-text')!.getAttribute('class')).toBe(
      styles.gridListItemTextClassName,
    )
    expect(slot('grid-list-item-description')!.getAttribute('class')).toBe(
      styles.gridListItemDescriptionClassName,
    )
    expect(row.getAttribute('aria-describedby')).toBe(slot('grid-list-item-description')!.id)
  })

  it('draws the check in the indicator, a box in a multiple list', async () => {
    await render(() => <Example multiple />)
    const [report, notes] = all('grid-list-item-indicator')
    expect(report.getAttribute('class')).toBe(styles.gridListItemIndicatorClassName)
    const check = report.querySelector('svg')!
    expect(check.getAttribute('class')).toBe(styles.gridListItemIndicatorCheckClassName)
    expect(check.getAttribute('aria-hidden')).toBe('true')
    expect(check.querySelector('path')!.getAttribute('d')).toBe('M20 6 9 17l-5-5')
    expect(report.hasAttribute('data-selected')).toBe(true)
    expect(notes.hasAttribute('data-selected')).toBe(false)
    expect(slot('grid-list')!.hasAttribute('data-multiple')).toBe(true)
    await interact(() => notes.click())
    expect(notes.hasAttribute('data-selected')).toBe(true)
    expect(all('grid-list-item')[1].getAttribute('aria-selected')).toBe('true')
  })

  it("draws lucide's grip in the handle, which is the row's drag source", async () => {
    await render(() => <Example allowMove />)
    const handle = slot('grid-list-item-handle')!
    expect(handle.getAttribute('class')).toBe(styles.gridListItemHandleClassName)
    expect(handle.getAttribute('aria-hidden')).toBe('true')
    expect(handle.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    expect(handle.querySelectorAll('svg circle')).toHaveLength(6)
    expect(handle.getAttribute('draggable')).toBe('true')
    expect(slot('grid-list-item')!.getAttribute('draggable')).not.toBe('true')
  })
})
