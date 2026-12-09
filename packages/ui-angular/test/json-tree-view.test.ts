import { Component, signal } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { JsonTreeView } from '../src/json-tree-view'
import type { JsonTreeViewNode } from '../src/json-tree-view'
import { fireEvent, flush, render, screen } from './helpers'

const ROW = `
  <ng-template hamurJsonTreeViewItemTemplate let-node>
    <div hamurJsonTreeViewItem [node]="node" [attr.data-testid]="'item-' + node.id">
      <div hamurJsonTreeViewItemContent>
        <span hamurJsonTreeViewItemToggle></span>
        <bdi hamurJsonTreeViewKey [attr.data-testid]="'key-' + node.id"></bdi>:
        <bdi hamurJsonTreeViewValue [attr.data-testid]="'value-' + node.id"></bdi>
        <span hamurJsonTreeViewCount></span>
      </div>
      <div hamurJsonTreeViewGroup></div>
    </div>
  </ng-template>`

const PERSON = { name: 'Ada', tags: ['math', 'logic'], address: { city: 'London' } }

const ids = () => screen.queryAllByRole('treeitem').map((item) => item.getAttribute('data-testid'))

describe('JsonTreeView smoke', () => {
  it('renders the nodes of the value from the row template, nested through the groups', async () => {
    @Component({
      imports: [JsonTreeView],
      template: `<div hamurJsonTreeViewRoot [value]="value" aria-label="Person" data-testid="root">
        ${ROW}
      </div>`,
    })
    class Host {
      value = PERSON
    }
    await render(Host)

    expect(screen.getByTestId('root')).toHaveAttribute('role', 'tree')
    expect(ids()).toEqual([
      'item-/name',
      'item-/tags',
      'item-/tags/0',
      'item-/tags/1',
      'item-/address',
      'item-/address/city',
    ])
    expect(screen.getByTestId('item-/tags')).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByTestId('item-/tags/0')).toHaveAttribute('aria-level', '2')
    expect(screen.getByTestId('item-/name')).toHaveAttribute('data-type', 'string')
    expect(screen.getByTestId('value-/name')).toHaveTextContent('"Ada"')
    expect(screen.getByTestId('item-/name')).toHaveAccessibleName('name: "Ada"')
  })

  it('closes a container with Left and reports expandedChange', async () => {
    const changes: { value: readonly string[]; details: unknown }[] = []
    @Component({
      imports: [JsonTreeView],
      template: `<div
        hamurJsonTreeViewRoot
        [value]="value"
        aria-label="Person"
        (expandedChange)="changes.push($event)"
      >
        ${ROW}
      </div>`,
    })
    class Host {
      value = PERSON
      changes = changes
    }
    await render(Host)

    screen.getByTestId('item-/tags').focus()
    fireEvent.keyDown(screen.getByTestId('item-/tags'), { key: 'ArrowLeft' })
    await flush()

    expect(screen.getByTestId('item-/tags')).toHaveAttribute('aria-expanded', 'false')
    expect(ids()).not.toContain('item-/tags/0')
    expect(changes).toHaveLength(1)
    expect(changes[0].value).toEqual(['/address'])
  })

  it('marks the matches of the query and keeps the rows for a new value of the same shape', async () => {
    @Component({
      imports: [JsonTreeView],
      template: `<div hamurJsonTreeViewRoot [value]="value()" [query]="query()" aria-label="Person">
        ${ROW}
      </div>`,
    })
    class Host {
      value = signal<object>(PERSON)
      query = signal('')
    }
    const { component } = await render(Host)
    const row = screen.getByTestId('item-/name')

    component.value.set({ ...PERSON, name: 'Grace' })
    await flush()

    expect(screen.getByTestId('item-/name')).toBe(row)
    expect(screen.getByTestId('value-/name')).toHaveTextContent('"Grace"')

    component.query.set('lon')
    await flush()

    expect(ids()).toEqual(['item-/address', 'item-/address/city'])
    expect(screen.getByTestId('value-/address/city').querySelector('mark')).toHaveTextContent('Lon')
  })

  it('reports the highlighted node and the copy of the focused item', async () => {
    const highlighted: Array<JsonTreeViewNode | null> = []
    @Component({
      imports: [JsonTreeView],
      template: `<div
        hamurJsonTreeViewRoot
        [value]="value"
        aria-label="Person"
        (highlightChange)="highlighted.push($event)"
      >
        ${ROW}
      </div>`,
    })
    class Host {
      value = PERSON
      highlighted = highlighted
    }
    await render(Host)

    screen.getByTestId('item-/address/city').focus()
    await flush()

    expect(highlighted.at(-1)?.id).toBe('/address/city')
  })
})
