import { Component, signal, viewChild } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import {
  Virtualizer,
  VirtualizerGroupHeader,
  VirtualizerItem,
  VirtualizerRow,
} from '../src/virtualizer'
import type { VirtualizerRange } from '../src/virtualizer'
import { act, flush, isJSDOM, render, screen, waitFor } from './helpers'

const items = (count: number) => Array.from({ length: count }, (_, index) => `Item ${index}`)
const rows = (root: HTMLElement) => Array.from(root.querySelectorAll('[data-testid^="row-"]'))

describe('Virtualizer idioms', () => {
  it('exposes the directive through exportAs with its state and its actions', async () => {
    @Component({
      imports: [Virtualizer, VirtualizerItem],
      template: `<div
          hamurVirtualizer
          #v="hamurVirtualizer"
          [items]="items"
          [itemHeight]="20"
          [initialItemCount]="4"
          style="height: 100px; overflow: auto"
          data-testid="root"
        >
          <ng-template hamurVirtualizerItem let-item>
            <div data-testid="row-x">{{ item }}</div>
          </ng-template>
        </div>
        <output data-testid="out"
          >{{ v.state().empty }}|{{ v.state().orientation }}|{{ v.state().totalSize }}</output
        >`,
    })
    class Host {
      items = items(10)
      v = viewChild.required<Virtualizer>('v')
    }
    const { component } = await render(Host)
    expect(screen.getByTestId('out').textContent).toBe('false|vertical|200')
    const v = component.v()
    expect(v.getItemMetrics(2)).toMatchObject({ size: 20 })
    expect(v.getIndexAtOffset(45)).toBe(2)
    expect(v.getSnapshot()).toMatchObject({ offset: expect.any(Number) })
    expect(typeof v.scrollToIndex).toBe('function')
    expect(typeof v.remeasure).toBe('function')
  })

  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    @Component({
      imports: [Virtualizer, VirtualizerItem],
      template: `<div
        hamurVirtualizer
        class="a"
        [class.b]="true"
        [style.color]="color()"
        data-extra="x"
        [attr.data-bound]="color()"
        [items]="items"
        [itemHeight]="20"
        style="height: 100px; overflow: auto"
        data-testid="root"
      >
        <ng-template hamurVirtualizerItem let-item>
          <div data-testid="row-x">{{ item }}</div>
        </ng-template>
      </div>`,
    })
    class Host {
      items = items(10)
      color = color
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveClass('a', 'b')
    expect(root.style.color).toBe('red')
    expect(root.style.height).toBe('100px')
    expect(root).toHaveAttribute('data-extra', 'x')
    expect(root).toHaveAttribute('data-bound', 'red')
    expect(root).toHaveAttribute('data-orientation', 'vertical')
    expect(root).not.toHaveAttribute('data-empty')
    color.set('blue')
    await flush()
    expect(root.style.color).toBe('blue')
    expect(root).toHaveAttribute('data-bound', 'blue')
    expect(root).not.toHaveAttribute('basevirtualizer')
  })

  it('takes the function forms of className and styleFn', async () => {
    const list = signal(items(3))
    @Component({
      imports: [Virtualizer, VirtualizerItem],
      template: `<div
        hamurVirtualizer
        [items]="list()"
        [itemHeight]="20"
        [className]="cls"
        [styleFn]="sty"
        data-testid="root"
      >
        <ng-template hamurVirtualizerItem let-item>
          <div data-testid="row-x">{{ item }}</div>
        </ng-template>
      </div>`,
    })
    class Host {
      list = list
      cls = (state: { empty: boolean; orientation: string }) =>
        `e-${state.empty}-${state.orientation}`
      sty = (state: { totalSize: number }) => ({ '--total': String(state.totalSize) })
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveClass('e-false-vertical')
    expect(root.style.getPropertyValue('--total')).toBe('60')
    list.set([])
    await flush()
    expect(root).toHaveClass('e-true-vertical')
    expect(root).toHaveAttribute('data-empty')
    expect(root.style.getPropertyValue('--total')).toBe('0')
  })

  it('renders the initial rows wrapped, with the index, the size and the ARIA', async () => {
    @Component({
      imports: [Virtualizer, VirtualizerItem],
      template: `<div
        hamurVirtualizer
        [items]="items"
        [itemHeight]="20"
        [initialItemCount]="5"
        [totalItems]="500"
        style="height: 100px; overflow: auto"
        data-testid="root"
      >
        <ng-template hamurVirtualizerItem let-item let-index="index" let-props="props">
          <div [attr.data-testid]="'row-' + index" [attr.aria-posinset]="props['aria-posinset']">
            {{ item }}
          </div>
        </ng-template>
      </div>`,
    })
    class Host {
      items = items(100)
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(rows(root).length).toBeGreaterThan(0)
    expect(rows(root).length).toBeLessThan(100)
    const wrapper = screen.getByTestId('row-2').parentElement as HTMLElement
    expect(wrapper).toHaveAttribute('role', 'presentation')
    expect(wrapper).toHaveAttribute('data-index', '2')
    expect(wrapper.parentElement!.getAttribute('role')).toBe('presentation')
    expect(root.firstElementChild).toHaveAttribute('role', 'presentation')
    expect(root.firstElementChild!.getAttribute('style')).toContain('height: 2000px')
    expect(screen.getByTestId('row-2').parentElement!.textContent!.trim()).toBe('Item 2')
  })

  it('updates the rows when the items change', async () => {
    const list = signal(items(3))
    @Component({
      imports: [Virtualizer, VirtualizerItem],
      template: `<div hamurVirtualizer [items]="list()" [itemHeight]="20" data-testid="root">
        <ng-template hamurVirtualizerItem let-item let-index="index">
          <div [attr.data-testid]="'row-' + index">{{ item }}</div>
        </ng-template>
      </div>`,
    })
    class Host {
      list = list
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(rows(root).map((row) => row.textContent!.trim())).toEqual(['Item 0', 'Item 1', 'Item 2'])
    list.set(['A', 'B', 'C', 'D'])
    await flush()
    expect(rows(root).map((row) => row.textContent!.trim())).toEqual(['A', 'B', 'C', 'D'])
    list.set(['Z'])
    await flush()
    expect(rows(root).map((row) => row.textContent!.trim())).toEqual(['Z'])
    list.set([])
    await flush()
    expect(rows(root)).toHaveLength(0)
    expect(root).toHaveAttribute('data-empty')
  })

  it('renders every row in flow with enabled false', async () => {
    @Component({
      imports: [Virtualizer, VirtualizerItem],
      template: `<div
        hamurVirtualizer
        [items]="items"
        [enabled]="false"
        [initialItemCount]="2"
        data-testid="root"
      >
        <ng-template hamurVirtualizerItem let-item let-index="index">
          <div [attr.data-testid]="'row-' + index">{{ item }}</div>
        </ng-template>
      </div>`,
    })
    class Host {
      items = items(40)
    }
    await render(Host)
    expect(rows(screen.getByTestId('root'))).toHaveLength(40)
  })

  it('renders the grid layout in rows of its columns', async () => {
    @Component({
      imports: [Virtualizer, VirtualizerItem],
      template: `<div
        hamurVirtualizer
        [items]="items"
        layout="grid"
        [columns]="3"
        [itemHeight]="20"
        [initialItemCount]="3"
        style="height: 100px; overflow: auto"
        data-testid="root"
      >
        <ng-template hamurVirtualizerItem let-item let-index="index">
          <div [attr.data-testid]="'row-' + index">{{ item }}</div>
        </ng-template>
      </div>`,
    })
    class Host {
      items = items(30)
    }
    await render(Host)
    const wrapper = screen.getByTestId('row-0').parentElement as HTMLElement
    expect(wrapper).toHaveAttribute('data-index', '0')
    expect(wrapper.children).toHaveLength(3)
    expect(wrapper.style.display).toBe('grid')
  })

  it('renders the table layout as rows of a tbody, with its padding bodies', async () => {
    @Component({
      imports: [Virtualizer, VirtualizerItem, VirtualizerRow],
      template: `<table>
        <tbody
          hamurVirtualizer
          [items]="items"
          layout="table"
          [itemHeight]="20"
          [initialItemCount]="4"
          style="height: 100px; overflow: auto"
          data-testid="root"
        >
          <ng-template hamurVirtualizerItem let-item let-index="index" let-props="props">
            <tr [hamurVirtualizerRow]="props" [attr.data-testid]="'row-' + index">
              <td>{{ item }}</td>
            </tr>
          </ng-template>
        </tbody>
      </table>`,
    })
    class Host {
      items = items(300)
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root.tagName).toBe('TBODY')
    expect(rows(root).length).toBeGreaterThan(0)
    expect(rows(root).length).toBeLessThan(300)
    expect(screen.getByTestId('row-1')).toHaveAttribute('data-index', '1')
    expect(screen.getByTestId('row-1')).toHaveAttribute('aria-rowindex', '2')
    const table = root.parentElement as HTMLElement
    const bodies = Array.from(table.children)
    expect(bodies).toHaveLength(3)
    expect(bodies[1]).toBe(root)
    for (const padding of [bodies[0], bodies[2]]) {
      expect(padding.tagName).toBe('TBODY')
      expect(padding.firstElementChild).toHaveAttribute('aria-hidden', 'true')
    }
  })

  it('renders the group header template inside a labelled group', async () => {
    @Component({
      imports: [Virtualizer, VirtualizerItem, VirtualizerGroupHeader, VirtualizerRow],
      template: `<div
        hamurVirtualizer
        [items]="groups"
        [itemHeight]="20"
        [initialItemCount]="30"
        style="height: 400px; overflow: auto"
        data-testid="root"
      >
        <ng-template
          hamurVirtualizerGroupHeader
          let-group
          let-groupIndex="groupIndex"
          let-props="props"
        >
          <div [hamurVirtualizerRow]="props" [attr.data-testid]="'header-' + groupIndex">
            Group {{ groupIndex }}
          </div>
        </ng-template>
        <ng-template hamurVirtualizerItem let-item let-index="index">
          <div [attr.data-testid]="'row-' + index">{{ item }}</div>
        </ng-template>
      </div>`,
    })
    class Host {
      groups = [{ items: items(3) }, { items: ['x', 'y'] }]
    }
    await render(Host)
    const header = screen.getByTestId('header-1')
    const group = header.parentElement as HTMLElement
    expect(group).toHaveAttribute('role', 'group')
    expect(group).toHaveAttribute('aria-labelledby', header.id)
    expect(header.id).toBeTruthy()
    expect(Array.from(group.children).map((child) => child.textContent!.trim())).toEqual([
      'Group 1',
      'x',
      'y',
    ])
    expect(rows(screen.getByTestId('root'))).toHaveLength(5)
    expect(screen.getByTestId('row-3').closest('[role="group"]')).toBe(group)
  })

  it('renders the trailing template after the last row, in a wrapper', async () => {
    @Component({
      imports: [Virtualizer, VirtualizerItem],
      template: `<div
          hamurVirtualizer
          [items]="items"
          [itemHeight]="20"
          [trailing]="tail"
          data-testid="root"
        >
          <ng-template hamurVirtualizerItem let-item let-index="index">
            <div [attr.data-testid]="'row-' + index">{{ item }}</div>
          </ng-template>
        </div>
        <ng-template #tail><span data-testid="tail">Loading</span></ng-template>`,
    })
    class Host {
      items = items(3)
    }
    await render(Host)
    const tail = screen.getByTestId('tail')
    expect(tail.parentElement).toHaveAttribute('role', 'presentation')
    expect(tail.parentElement!.previousElementSibling!.contains(screen.getByTestId('row-2'))).toBe(
      true,
    )
  })

  it('keeps the rows inside the spacer and the window', async () => {
    @Component({
      imports: [Virtualizer, VirtualizerItem],
      template: `<div
        hamurVirtualizer
        [items]="items"
        [itemHeight]="20"
        [initialItemCount]="5"
        style="height: 100px; overflow: auto"
        data-testid="root"
      >
        <ng-template hamurVirtualizerItem let-item let-index="index">
          <div [attr.data-testid]="'row-' + index">{{ item }}</div>
        </ng-template>
      </div>`,
    })
    class Host {
      items = items(100)
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root.children).toHaveLength(2)
    const [spacer, windowElement] = Array.from(root.children) as HTMLElement[]
    expect(spacer).toHaveAttribute('role', 'presentation')
    expect(windowElement).toHaveAttribute('role', 'presentation')
    expect(windowElement.contains(screen.getByTestId('row-0'))).toBe(true)
    expect(spacer.contains(screen.getByTestId('row-0'))).toBe(false)
    expect(root.style.getPropertyValue('--total-size')).toBe('2000px')
  })

  it('writes the row props of a bare element with hamurVirtualizerRow and measures it', async () => {
    @Component({
      imports: [Virtualizer, VirtualizerItem, VirtualizerRow],
      template: `<div
        hamurVirtualizer
        [items]="items"
        layout="grid"
        [columns]="1"
        [estimatedItemHeight]="30"
        style="height: 100px; overflow: auto"
        data-testid="root"
      >
        <ng-template hamurVirtualizerItem let-item let-index="index" let-props="props">
          <div [hamurVirtualizerRow]="props" [attr.data-testid]="'row-' + index">{{ item }}</div>
        </ng-template>
      </div>`,
    })
    class Host {
      items = items(10)
    }
    await render(Host)
    expect(screen.getByTestId('row-0')).toHaveAttribute('aria-rowindex', '1')
    expect(screen.getByTestId('row-0')).toHaveAttribute('data-index', '0')
  })

  it.skipIf(isJSDOM)(
    'reports the range and reaches the end as the list scrolls, and scrolls to an index',
    async () => {
      const onRangeChange = vi.fn<(range: VirtualizerRange) => void>()
      const onEndReached = vi.fn()
      @Component({
        imports: [Virtualizer, VirtualizerItem],
        template: `<div
          hamurVirtualizer
          #v="hamurVirtualizer"
          [items]="items"
          [itemHeight]="32"
          style="height: 256px; overflow: auto"
          (rangeChange)="onRangeChange($event)"
          (endReached)="onEndReached()"
          data-testid="root"
        >
          <ng-template hamurVirtualizerItem let-item let-index="index">
            <div [attr.data-testid]="'row-' + index" style="height: 32px">{{ item }}</div>
          </ng-template>
        </div>`,
      })
      class Host {
        items = items(200)
        onRangeChange = onRangeChange
        onEndReached = onEndReached
        v = viewChild.required<Virtualizer>('v')
      }
      const { component } = await render(Host)
      const root = screen.getByTestId('root')
      expect(screen.queryByTestId('row-0')).not.toBe(null)
      expect(screen.queryByTestId('row-150')).toBe(null)
      await act(() => component.v().scrollToIndex(150))
      await waitFor(() => expect(screen.queryByTestId('row-150')).not.toBe(null))
      expect(onRangeChange).toHaveBeenCalled()
      expect(onRangeChange.mock.lastCall![0].end).toBeGreaterThan(150)
      await act(() => {
        root.scrollTop = root.scrollHeight
      })
      await waitFor(() => expect(onEndReached).toHaveBeenCalled())
    },
  )
})
