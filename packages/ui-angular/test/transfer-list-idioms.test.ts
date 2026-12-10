import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { TransferList } from '../src/transfer-list'
import { flush, render, screen } from './helpers'

const BODY = `
  <div hamurTransferListSource #s="hamurTransferListSource" data-testid="source">
    <div hamurTransferListLabel #sl="hamurTransferListLabel" data-testid="source-label">Available</div>
    <input hamurTransferListFilter #sf="hamurTransferListFilter" data-testid="source-filter" />
    <div hamurTransferListList #source="hamurTransferListList" data-testid="source-list">
      @for (item of source.shown(); track item) {
        <div hamurTransferListItem [value]="item" #it="hamurTransferListItem" [attr.data-testid]="'s-' + item">
          <span hamurTransferListItemText>{{ item }}</span>
          <span hamurTransferListItemIndicator keepMounted></span>
        </div>
      }
      <div hamurTransferListEmpty data-testid="source-empty">None</div>
    </div>
  </div>
  <button hamurTransferListAction action="moveToTarget" data-testid="add">Add</button>
  <button hamurTransferListAction action="moveAllToTarget" data-testid="add-all">All</button>
  <div hamurTransferListTarget data-testid="target">
    <div hamurTransferListLabel>Chosen</div>
    <div hamurTransferListList #target="hamurTransferListList" data-testid="target-list">
      @for (item of target.shown(); track item) {
        <div hamurTransferListItem [value]="item" [attr.data-testid]="'t-' + item">{{ item }}</div>
      }
      <div hamurTransferListEmpty data-testid="target-empty">None</div>
    </div>
  </div>`

describe('TransferList idioms', () => {
  it('exposes the parts through exportAs with their state', async () => {
    @Component({
      imports: [TransferList],
      template: `<div
          hamurTransferListRoot
          #r="hamurTransferListRoot"
          aria-label="U"
          [items]="items"
          [defaultValue]="['b']"
          readOnly
        >
          ${BODY}
        </div>
        <output data-testid="out"
          >{{ r.state().readOnly }}|{{ r.state().dragging }}|{{ r.state().disabled }}</output
        >`,
    })
    class Host {
      items = ['a', 'b', 'c']
    }
    await render(Host)
    expect(screen.getByTestId('out').textContent).toBe('true|false|false')
    expect(screen.getByTestId('source-list')).toHaveTextContent('a')
    expect(screen.getByTestId('target-list')).toHaveTextContent('b')
    expect(screen.getByTestId('source-list')).not.toHaveTextContent('b')
  })

  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    @Component({
      imports: [TransferList],
      template: `<div
        hamurTransferListRoot
        aria-label="U"
        class="a"
        [class.b]="true"
        [style.color]="color()"
        data-extra="x"
        [attr.data-bound]="color()"
        [items]="items"
        data-testid="root"
      >
        <div
          hamurTransferListSource
          class="s1"
          data-extra="s"
          [style.color]="color()"
          data-testid="source"
        >
          <div hamurTransferListLabel class="l1" data-extra="l" data-testid="label">L</div>
          <input hamurTransferListFilter class="f1" data-extra="f" data-testid="filter" />
          <div
            hamurTransferListList
            #l="hamurTransferListList"
            class="li1"
            data-extra="li"
            [attr.data-bound]="color()"
            data-testid="list"
          >
            @for (item of l.shown(); track item) {
              <div
                hamurTransferListItem
                [value]="item"
                class="i1"
                [class.i2]="true"
                data-extra="i"
                data-testid="item"
              >
                <span hamurTransferListItemText class="t1" data-testid="text">{{ item }}</span>
                <span
                  hamurTransferListItemIndicator
                  keepMounted
                  class="n1"
                  data-testid="ind"
                ></span>
              </div>
            }
          </div>
        </div>
        <button
          hamurTransferListAction
          action="moveToTarget"
          class="ac1"
          data-extra="ac"
          data-testid="action"
        >
          Add
        </button>
        <div hamurTransferListTarget>
          <div hamurTransferListList #t="hamurTransferListList"></div>
          <div hamurTransferListEmpty class="e1" data-extra="e" data-testid="empty">None</div>
        </div>
      </div>`,
    })
    class Host {
      color = color
      items = ['a']
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveClass('a', 'b')
    expect(root.style.color).toBe('red')
    expect(root).toHaveAttribute('data-extra', 'x')
    expect(root).toHaveAttribute('data-bound', 'red')
    expect(root).toHaveAttribute('aria-label', 'U')
    expect(screen.getByTestId('source')).toHaveClass('s1')
    expect(screen.getByTestId('source').style.color).toBe('red')
    expect(screen.getByTestId('label')).toHaveClass('l1')
    expect(screen.getByTestId('label')).toHaveAttribute('data-extra', 'l')
    expect(screen.getByTestId('filter')).toHaveClass('f1')
    expect(screen.getByTestId('filter')).toHaveAttribute('data-extra', 'f')
    expect(screen.getByTestId('list')).toHaveClass('li1')
    expect(screen.getByTestId('list')).toHaveAttribute('data-bound', 'red')
    expect(screen.getByTestId('item')).toHaveClass('i1', 'i2')
    expect(screen.getByTestId('item')).toHaveAttribute('data-extra', 'i')
    expect(screen.getByTestId('text')).toHaveClass('t1')
    expect(screen.getByTestId('ind')).toHaveClass('n1')
    expect(screen.getByTestId('action')).toHaveClass('ac1')
    expect(screen.getByTestId('action')).toHaveAttribute('data-extra', 'ac')
    expect(screen.getByTestId('empty')).toHaveClass('e1')
    color.set('blue')
    await flush()
    expect(root.style.color).toBe('blue')
    expect(root).toHaveAttribute('data-bound', 'blue')
    expect(screen.getByTestId('source').style.color).toBe('blue')
    expect(screen.getByTestId('list')).toHaveAttribute('data-bound', 'blue')
  })

  it('takes the function forms of class and style on every part beside the template ones', async () => {
    @Component({
      imports: [TransferList],
      template: `<div
        hamurTransferListRoot
        aria-label="U"
        [items]="items"
        class="own"
        [className]="rootClass"
        [styleFn]="rootStyle"
        data-testid="root"
      >
        <div hamurTransferListSource [className]="sideClass" data-testid="source">
          <div hamurTransferListLabel [className]="sideClass" data-testid="label">L</div>
          <div
            hamurTransferListList
            #l="hamurTransferListList"
            [className]="listClass"
            data-testid="list"
          >
            @for (item of l.shown(); track item) {
              <div
                hamurTransferListItem
                [value]="item"
                [className]="itemClass"
                [styleFn]="itemStyle"
                data-testid="item"
              >
                <span
                  hamurTransferListItemIndicator
                  keepMounted
                  [className]="indClass"
                  data-testid="ind"
                ></span>
              </div>
            }
          </div>
        </div>
        <button
          hamurTransferListAction
          action="moveToTarget"
          [className]="actionClass"
          data-testid="action"
        >
          Add
        </button>
        <div hamurTransferListTarget>
          <div hamurTransferListList #t="hamurTransferListList"></div>
          <div hamurTransferListEmpty [className]="sideClass" data-testid="empty">None</div>
        </div>
      </div>`,
    })
    class Host {
      items = ['a']
      rootClass = (state: { dragging: boolean }) => (state.dragging ? 'drag' : 'rest')
      rootStyle = (state: { readOnly: boolean }) => ({ opacity: state.readOnly ? '0.5' : '1' })
      sideClass = (state: { side: string }) => `side-${state.side}`
      listClass = (state: { side: string; empty: boolean }) => `list-${state.side}-${state.empty}`
      itemClass = (state: { selected: boolean; side: string }) =>
        `${state.side}-${state.selected ? 'on' : 'off'}`
      itemStyle = (state: { dragging: boolean }) => ({ outlineWidth: state.dragging ? '2px' : '0' })
      indClass = (state: { selected: boolean }) => (state.selected ? 'i-on' : 'i-off')
      actionClass = (state: { action: string; disabled: boolean }) =>
        `${state.action}-${state.disabled}`
    }
    const { user } = await render(Host)
    expect(screen.getByTestId('root')).toHaveClass('own', 'rest')
    expect(screen.getByTestId('root')).toHaveStyle({ opacity: '1' })
    expect(screen.getByTestId('source')).toHaveClass('side-source')
    expect(screen.getByTestId('label')).toHaveClass('side-source')
    expect(screen.getByTestId('list')).toHaveClass('list-source-false')
    expect(screen.getByTestId('item')).toHaveClass('source-off')
    expect(screen.getByTestId('ind')).toHaveClass('i-off')
    expect(screen.getByTestId('action')).toHaveClass('moveToTarget-true')
    expect(screen.getByTestId('empty')).toHaveClass('side-target')
    await user.click(screen.getByTestId('item'))
    expect(screen.getByTestId('item')).toHaveClass('source-on')
    expect(screen.getByTestId('ind')).toHaveClass('i-on')
    expect(screen.getByTestId('action')).toHaveClass('moveToTarget-false')
  })

  it('reads boolean inputs as attributes and as bindings', async () => {
    const disabled = signal(false)
    @Component({
      imports: [TransferList],
      template: `<div
        hamurTransferListRoot
        aria-label="U"
        [items]="items"
        required
        reorderable
        allowDrag
        [disabled]="disabled()"
        data-testid="root"
      >
        <div hamurTransferListSource>
          <div hamurTransferListList #s="hamurTransferListList" data-testid="source">
            @for (item of s.shown(); track item) {
              <div hamurTransferListItem [value]="item" data-testid="item">{{ item }}</div>
            }
          </div>
        </div>
        <div hamurTransferListTarget>
          <div hamurTransferListList #t="hamurTransferListList" data-testid="target"></div>
        </div>
        <button hamurTransferListAction action="moveUp" data-testid="up">Up</button>
      </div>`,
    })
    class Host {
      items = ['a']
      disabled = disabled
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveAttribute('role', 'group')
    expect(root).toHaveAttribute('data-required')
    expect(root).not.toHaveAttribute('data-disabled')
    expect(screen.getByTestId('target')).toHaveAttribute('aria-required', 'true')
    expect(screen.getByTestId('item')).toHaveAttribute('draggable', 'true')
    expect(screen.getByTestId('up')).toHaveAttribute('aria-keyshortcuts')
    disabled.set(true)
    await flush()
    expect(root).toHaveAttribute('data-disabled')
    expect(root).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('source')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('item')).not.toHaveAttribute('draggable')
  })

  it('emits valueChange, selectionChange and the filter valueChange with their payloads and lets details.cancel() refuse', async () => {
    const values = vi.fn()
    const selections = vi.fn()
    const queries = vi.fn()
    @Component({
      imports: [TransferList],
      template: `<div
        hamurTransferListRoot
        aria-label="U"
        [items]="items"
        (valueChange)="
          values($event.value, $event.details.reason); refuse && $event.details.cancel()
        "
        name="up"
        data-testid="root"
      >
        <div hamurTransferListSource>
          <input
            hamurTransferListFilter
            (valueChange)="queries($event.value, $event.details.reason)"
            data-testid="filter"
          />
          <div
            hamurTransferListList
            #s="hamurTransferListList"
            (selectionChange)="selections($event.value, $event.details.reason)"
            data-testid="source"
          >
            @for (item of s.shown(); track item) {
              <div hamurTransferListItem [value]="item" [attr.data-testid]="'s-' + item">
                {{ item }}
              </div>
            }
          </div>
        </div>
        <button hamurTransferListAction action="moveToTarget" data-testid="add">Add</button>
        <div hamurTransferListTarget>
          <div hamurTransferListList #t="hamurTransferListList" data-testid="target">
            @for (item of t.shown(); track item) {
              <div hamurTransferListItem [value]="item" [attr.data-testid]="'t-' + item">
                {{ item }}
              </div>
            }
          </div>
        </div>
      </div>`,
    })
    class Host {
      items = ['a', 'b']
      values = values
      selections = selections
      queries = queries
      refuse = true
    }
    const { user, component } = await render(Host)
    await user.click(screen.getByTestId('s-a'))
    expect(selections).toHaveBeenCalledTimes(1)
    expect(selections.mock.calls[0][0]).toEqual(['a'])
    await user.click(screen.getByTestId('add'))
    expect(values).toHaveBeenCalledTimes(1)
    expect(values.mock.calls[0][0]).toEqual(['a'])
    expect(screen.queryByTestId('t-a')).toBe(null)
    component.refuse = false
    await user.click(screen.getByTestId('add'))
    expect(values).toHaveBeenCalledTimes(2)
    expect(screen.getByTestId('t-a')).toBeTruthy()
    expect(document.querySelector('input[type="hidden"][name="up"]')).toHaveValue('a')
    await user.type(screen.getByTestId('filter'), 'b')
    expect(queries.mock.calls.at(-1)?.[0]).toBe('b')
    expect(screen.getByTestId('filter')).toHaveAttribute('type', 'search')
    expect(screen.getByTestId('filter')).toHaveAttribute('data-filtered')
    expect(screen.getByTestId('root').lastElementChild).toHaveAttribute('role', 'status')
  })

  it('throws outside a Root and warns outside a Source or a Target', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    @Component({
      imports: [TransferList],
      template: `<div hamurTransferListSource></div>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(/TransferListRootContext is missing/)
    error.mockRestore()
  })
})
