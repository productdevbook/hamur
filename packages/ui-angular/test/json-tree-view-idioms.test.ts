import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { JsonTreeView } from '../src/json-tree-view'
import { flush, render, screen, withState } from './helpers'

const ROW = `
  <ng-template hamurJsonTreeViewItemTemplate let-node>
    <div
      hamurJsonTreeViewItem
      #i="hamurJsonTreeViewItem"
      [node]="node"
      class="i1"
      data-extra="item"
      [style.color]="color()"
      [attr.data-testid]="'item-' + node.id"
    >
      <div hamurJsonTreeViewItemContent class="c1" data-extra="content">
        <span hamurJsonTreeViewItemToggle class="t1" [attr.data-testid]="'toggle-' + node.id"></span>
        <bdi hamurJsonTreeViewKey class="k1" [attr.data-testid]="'key-' + node.id"></bdi>:
        <bdi hamurJsonTreeViewValue class="v1" [attr.data-testid]="'value-' + node.id"></bdi>
        <span hamurJsonTreeViewCount class="n1" [attr.data-testid]="'count-' + node.id"></span>
      </div>
      <div hamurJsonTreeViewGroup class="g1" data-extra="group" [attr.data-testid]="'group-' + node.id"></div>
    </div>
  </ng-template>`

const VALUE = { name: 'Ada', tags: ['math', 'logic'] }

describe('JsonTreeView idioms', () => {
  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    @Component({
      imports: [JsonTreeView],
      template: `<div
        hamurJsonTreeViewRoot
        [value]="value"
        aria-label="Person"
        class="a"
        [class.b]="true"
        [style.color]="color()"
        data-extra="x"
        [attr.data-bound]="color()"
        data-testid="root"
      >
        ${ROW}
      </div>`,
    })
    class Host {
      value = VALUE
      color = color
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveClass('a', 'b')
    expect(root.style.color).toBe('red')
    expect(root).toHaveAttribute('data-extra', 'x')
    expect(root).toHaveAttribute('data-bound', 'red')
    expect(root).toHaveAttribute('role', 'tree')
    const item = screen.getByTestId('item-/tags')
    expect(item).toHaveClass('i1')
    expect(item).toHaveAttribute('data-extra', 'item')
    expect(item.style.color).toBe('red')
    expect(screen.getByTestId('toggle-/tags')).toHaveClass('t1')
    expect(screen.getByTestId('key-/tags')).toHaveClass('k1')
    expect(screen.getByTestId('value-/name')).toHaveClass('v1')
    expect(screen.getByTestId('count-/tags')).toHaveClass('n1')
    expect(screen.getByTestId('group-/tags')).toHaveClass('g1')
    expect(screen.getByTestId('group-/tags')).toHaveAttribute('data-extra', 'group')
    color.set('blue')
    await flush()
    expect(root.style.color).toBe('blue')
    expect(root).toHaveAttribute('data-bound', 'blue')
    expect(screen.getByTestId('item-/tags').style.color).toBe('blue')
  })

  it('takes the function forms of class and style on the Root and the Item', async () => {
    @Component({
      imports: [JsonTreeView],
      template: `<div
        hamurJsonTreeViewRoot
        [value]="value"
        aria-label="Person"
        class="own"
        [className]="rootClass"
        [styleFn]="rootStyle"
        data-testid="root"
      >
        <ng-template hamurJsonTreeViewItemTemplate let-node>
          <div
            hamurJsonTreeViewItem
            [node]="node"
            [className]="itemClass"
            [attr.data-testid]="'item-' + node.id"
          >
            <div hamurJsonTreeViewItemContent>
              <bdi
                hamurJsonTreeViewKey
                [className]="keyClass"
                [attr.data-testid]="'key-' + node.id"
              ></bdi>
            </div>
            <div
              hamurJsonTreeViewGroup
              [className]="groupClass"
              [attr.data-testid]="'group-' + node.id"
            ></div>
          </div>
        </ng-template>
      </div>`,
    })
    class Host {
      value = VALUE
      rootClass = withState((state: { filtering: boolean }) =>
        state.filtering ? 'filtering' : 'plain',
      )
      rootStyle = withState((state: { empty: boolean }) => ({ opacity: state.empty ? '0.5' : '1' }))
      itemClass = withState((state: { type: string }) => `type-${state.type}`)
      keyClass = () => 'key'
      groupClass = (state: { open: boolean }) => (state.open ? 'g-open' : 'g-shut')
    }
    await render(Host)
    expect(screen.getByTestId('root')).toHaveClass('own', 'plain')
    expect(screen.getByTestId('root')).toHaveStyle({ opacity: '1' })
    expect(screen.getByTestId('item-/name')).toHaveClass('type-string')
    expect(screen.getByTestId('item-/tags')).toHaveClass('type-array')
    expect(screen.getByTestId('key-/name')).toHaveClass('key')
    expect(screen.getByTestId('group-/tags')).toHaveClass('g-open')
  })

  it('reads its inputs as attributes and as bindings and emits its outputs with their payloads', async () => {
    const expanded = vi.fn()
    const query = signal('')
    @Component({
      imports: [JsonTreeView],
      template: `<div
        hamurJsonTreeViewRoot
        [value]="value"
        [query]="query()"
        [defaultExpandedDepth]="1"
        aria-label="Person"
        (expandedChange)="expanded($event.value, $event.details.reason)"
        data-testid="root"
      >
        ${ROW}
      </div>`,
    })
    class Host {
      value = VALUE
      query = query
      expanded = expanded
      color = signal('red')
    }
    const { user } = await render(Host)
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-filtering')
    screen.getByTestId('item-/tags').focus()
    await user.keyboard('{ArrowLeft}')
    await flush()
    expect(expanded).toHaveBeenCalledTimes(1)
    expect(expanded.mock.calls[0][1]).toBe('keyboard')
    query.set('math')
    await flush()
    expect(screen.getByTestId('root')).toHaveAttribute('data-filtering')
    expect(screen.getByTestId('root').nextElementSibling).toHaveAttribute('role', 'status')
  })
})
