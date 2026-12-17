import { Component, signal } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { DataTable } from '../src/data-table'
import { Treegrid } from '../src/treegrid'
import { flush, render, screen } from './helpers'

const label = signal<string | null>(null)
const labelledBy = signal<string | null>(null)

@Component({
  imports: [DataTable],
  template: `<h2 id="heading">Heading</h2>
    <table
      hamurDataTableRoot
      data-testid="root"
      [attr.aria-label]="label()"
      [attr.aria-labelledby]="labelledBy()"
    >
      <caption hamurDataTableCaption data-testid="caption">
        Caption
      </caption>
    </table>`,
})
class DataTableHost {
  label = label
  labelledBy = labelledBy
}

@Component({
  imports: [Treegrid],
  template: `<h2 id="heading">Heading</h2>
    <table
      hamurTreegridRoot
      data-testid="root"
      [items]="items"
      [getItemChildren]="getItemChildren"
      [attr.aria-label]="label()"
      [attr.aria-labelledby]="labelledBy()"
    >
      <caption hamurTreegridCaption data-testid="caption">
        Caption
      </caption>
    </table>`,
})
class TreegridHost {
  label = label
  labelledBy = labelledBy
  items: string[] = []
  getItemChildren = () => undefined
}

async function mount(Host: typeof DataTableHost | typeof TreegridHost) {
  await render(Host as typeof DataTableHost)
  await flush()
  return { root: screen.getByTestId('root'), caption: screen.getByTestId('caption') }
}

describe.each([
  { name: 'DataTable', Host: DataTableHost },
  { name: 'Treegrid', Host: TreegridHost },
])('$name Root naming', ({ Host }) => {
  it('drops the Caption id when an aria-label is bound later, and takes it back', async () => {
    label.set(null)
    labelledBy.set(null)
    const { root, caption } = await mount(Host)
    expect(root).toHaveAttribute('aria-labelledby', caption.id)

    label.set('Team')
    await flush()
    await flush()
    expect(root).toHaveAttribute('aria-label', 'Team')
    expect(root).not.toHaveAttribute('aria-labelledby')

    label.set(null)
    await flush()
    await flush()
    expect(root).not.toHaveAttribute('aria-label')
    expect(root).toHaveAttribute('aria-labelledby', caption.id)
  })

  it('keeps a bound aria-labelledby over the Caption', async () => {
    label.set(null)
    labelledBy.set('heading')
    const { root } = await mount(Host)
    expect(root).toHaveAttribute('aria-labelledby', 'heading')
  })

  it('takes an aria-labelledby bound after the first render', async () => {
    label.set(null)
    labelledBy.set(null)
    const { root, caption } = await mount(Host)
    expect(root).toHaveAttribute('aria-labelledby', caption.id)

    labelledBy.set('heading')
    await flush()
    await flush()
    expect(root).toHaveAttribute('aria-labelledby', 'heading')
  })

  it('keeps a bound aria-labelledby when an aria-label is bound later', async () => {
    label.set(null)
    labelledBy.set('heading')
    const { root } = await mount(Host)
    expect(root).toHaveAttribute('aria-labelledby', 'heading')

    label.set('Team')
    await flush()
    await flush()
    expect(root).toHaveAttribute('aria-label', 'Team')
    expect(root).toHaveAttribute('aria-labelledby', 'heading')
  })
})
