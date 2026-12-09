import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/grid-list.ts'
import { cn } from '../../styles/utils.ts'
import GridListFixture from './fixtures/GridListFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'
import { slot } from './parts.ts'

afterEach(unmountAll)

const all = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]

describe('GridList', () => {
  it('renders every part with its classes and roles', async () => {
    await mount(GridListFixture, { class: 'mt-7' })
    expect(slot('grid-list')!.getAttribute('role')).toBe('grid')
    expect(slot('grid-list')!.getAttribute('class')).toBe(cn(styles.gridListClassName, 'mt-7'))
    expect(slot('grid-list')!.getAttribute('data-layout')).toBe('list')
    expect(slot('grid-list-group')!.getAttribute('role')).toBe('rowgroup')
    expect(slot('grid-list-group')!.getAttribute('class')).toBe(styles.gridListGroupClassName)
    expect(slot('grid-list-group-label')!.getAttribute('class')).toBe(
      styles.gridListGroupLabelClassName,
    )
    const [first] = all('grid-list-item')
    expect(first.getAttribute('role')).toBe('row')
    expect(first.getAttribute('class')).toBe(styles.gridListItemClassName)
    const [cell] = all('grid-list-item-content')
    expect(cell.getAttribute('role')).toBe('gridcell')
    expect(cell.getAttribute('class')).toBe(styles.gridListItemContentClassName)
    expect(slot('grid-list-item-text')!.getAttribute('class')).toBe(
      styles.gridListItemTextClassName,
    )
    expect(slot('grid-list-item-description')!.getAttribute('class')).toBe(
      styles.gridListItemDescriptionClassName,
    )
    expect(first.getAttribute('aria-describedby')).toBe(slot('grid-list-item-description')!.id)
  })

  it('draws the check in the indicator, a box in a multiple list', async () => {
    await mount(GridListFixture, { multiple: true, class: 'mt-7' })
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
    await mount(GridListFixture, { allowMove: true, class: 'mt-7' })
    const handle = slot('grid-list-item-handle')!
    expect(handle.getAttribute('class')).toBe(styles.gridListItemHandleClassName)
    expect(handle.getAttribute('aria-hidden')).toBe('true')
    expect(handle.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    expect(handle.querySelectorAll('svg circle')).toHaveLength(6)
    expect(handle.getAttribute('draggable')).toBe('true')
    expect(slot('grid-list-item')!.getAttribute('draggable')).not.toBe('true')
  })
})
