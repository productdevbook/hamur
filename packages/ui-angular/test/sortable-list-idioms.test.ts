import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { SortableList } from '../src/sortable-list'
import { flush, render, screen } from './helpers'

describe('SortableList idioms', () => {
  it('exposes the parts through exportAs with their state', async () => {
    @Component({
      imports: [SortableList],
      template: `<div hamurSortableListRoot #r="hamurSortableListRoot" [defaultValue]="['a', 'b']">
          <ol hamurSortableListList #l="hamurSortableListList" aria-label="Letters">
            @for (item of l.items(); track item) {
              <li hamurSortableListItem #i="hamurSortableListItem" [value]="item">
                <button hamurSortableListHandle [attr.data-testid]="'h-' + item">
                  <svg aria-hidden="true"></svg>
                </button>
                <button hamurSortableListMoveButton to="next" [attr.data-testid]="'m-' + item">
                  v
                </button>
                @if (item === 'a') {
                  <output data-testid="out">{{ i.isDisabled() }}</output>
                }
              </li>
            }
          </ol>
        </div>
        <output data-testid="root-out"
          >{{ r.state().orientation }}|{{ r.state().empty }}|{{ r.state().sorting }}</output
        >`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('out').textContent).toBe('false')
    expect(screen.getByTestId('root-out').textContent).toBe('vertical|false|false')
  })

  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    @Component({
      imports: [SortableList],
      template: `<div
        hamurSortableListRoot
        [defaultValue]="['a']"
        class="a"
        [class.b]="true"
        [style.color]="color()"
        data-extra="x"
        [attr.data-bound]="color()"
        data-testid="root"
      >
        <ol
          hamurSortableListList
          #l="hamurSortableListList"
          aria-label="Letters"
          class="l1"
          [style.color]="color()"
          data-extra="list"
          data-testid="list"
        >
          @for (item of l.items(); track item) {
            <li
              hamurSortableListItem
              [value]="item"
              class="i1"
              [style.color]="color()"
              data-extra="item"
              [attr.data-bound]="color()"
              data-testid="item"
            >
              <button
                hamurSortableListHandle
                class="h1"
                [style.color]="color()"
                data-extra="handle"
                aria-describedby="hint"
                data-testid="handle"
              >
                <svg aria-hidden="true"></svg>
              </button>
              <button
                hamurSortableListMoveButton
                to="next"
                class="m1"
                [style.color]="color()"
                data-extra="move"
                data-testid="move"
              >
                v
              </button>
            </li>
          }
        </ol>
      </div>`,
    })
    class Host {
      color = color
    }
    await render(Host)
    expect(screen.getByTestId('root')).toHaveClass('a', 'b')
    expect(screen.getByTestId('root').style.color).toBe('red')
    expect(screen.getByTestId('root')).toHaveAttribute('data-extra', 'x')
    expect(screen.getByTestId('root')).toHaveAttribute('data-bound', 'red')
    expect(screen.getByTestId('list')).toHaveClass('l1')
    expect(screen.getByTestId('list')).toHaveAttribute('aria-label', 'Letters')
    expect(screen.getByTestId('item')).toHaveClass('i1')
    expect(screen.getByTestId('item')).toHaveAttribute('data-extra', 'item')
    expect(screen.getByTestId('item')).toHaveAttribute('data-bound', 'red')
    expect(screen.getByTestId('handle')).toHaveClass('h1')
    expect(screen.getByTestId('handle')).toHaveAttribute('data-extra', 'handle')
    expect(screen.getByTestId('handle').getAttribute('aria-describedby')).toContain('hint')
    expect(screen.getByTestId('move')).toHaveClass('m1')
    expect(screen.getByTestId('move')).toHaveAttribute('data-extra', 'move')
    color.set('blue')
    await flush()
    expect(screen.getByTestId('root').style.color).toBe('blue')
    expect(screen.getByTestId('root')).toHaveAttribute('data-bound', 'blue')
    expect(screen.getByTestId('list').style.color).toBe('blue')
    expect(screen.getByTestId('item').style.color).toBe('blue')
    expect(screen.getByTestId('handle').style.color).toBe('blue')
    expect(screen.getByTestId('move').style.color).toBe('blue')
  })

  it('takes the function forms of class and style on every part beside the template ones', async () => {
    @Component({
      imports: [SortableList],
      template: `<div
        hamurSortableListRoot
        [defaultValue]="['a', 'b']"
        class="own"
        [className]="rootClass"
        [styleFn]="rootStyle"
        data-testid="root"
      >
        <ol
          hamurSortableListList
          #l="hamurSortableListList"
          aria-label="Letters"
          [className]="listClass"
        >
          @for (item of l.items(); track item) {
            <li
              hamurSortableListItem
              [value]="item"
              [className]="itemClass"
              [styleFn]="itemStyle"
              [attr.data-testid]="'item-' + item"
            >
              <button
                hamurSortableListHandle
                [className]="handleClass"
                [attr.data-testid]="'handle-' + item"
              >
                <svg aria-hidden="true"></svg>
              </button>
              <button
                hamurSortableListMoveButton
                to="previous"
                [className]="moveClass"
                [attr.data-testid]="'move-' + item"
              >
                ^
              </button>
            </li>
          }
        </ol>
      </div>`,
    })
    class Host {
      rootClass = (state: { orientation: string }) => `o-${state.orientation}`
      rootStyle = (state: { empty: boolean }) => ({ opacity: state.empty ? '0.5' : '1' })
      listClass = (state: { sorting: boolean }) => (state.sorting ? 'sorting' : 'idle')
      itemClass = (state: { index: number }) => `at-${state.index}`
      itemStyle = (state: { index: number }) => ({ order: String(state.index) })
      handleClass = (state: { grabbed: boolean }) => (state.grabbed ? 'held' : 'free')
      moveClass = (state: { disabled: boolean }) => (state.disabled ? 'off' : 'on')
    }
    await render(Host)
    expect(screen.getByTestId('root')).toHaveClass('own', 'o-vertical')
    expect(screen.getByTestId('root')).toHaveStyle({ opacity: '1' })
    expect(screen.getByTestId('item-a')).toHaveClass('at-0')
    expect(screen.getByTestId('item-b')).toHaveClass('at-1')
    expect(screen.getByTestId('handle-a')).toHaveClass('free')
    expect(screen.getByTestId('move-a')).toHaveClass('off')
    expect(screen.getByTestId('move-b')).toHaveClass('on')
  })

  it('reads boolean and enum inputs as attributes and as bindings', async () => {
    const disabled = signal(false)
    @Component({
      imports: [SortableList],
      template: `<div
          hamurSortableListRoot
          [defaultValue]="['a', 'b']"
          readOnly
          orientation="horizontal"
          data-testid="static"
        >
          <ol hamurSortableListList #l="hamurSortableListList" aria-label="Static">
            @for (item of l.items(); track item) {
              <li
                hamurSortableListItem
                [value]="item"
                [attr.data-testid]="'static-' + item"
                [disabled]="item === 'b'"
              >
                <button hamurSortableListHandle [attr.data-testid]="'static-handle-' + item">
                  <svg aria-hidden="true"></svg>
                </button>
              </li>
            }
          </ol>
        </div>
        <div
          hamurSortableListRoot
          [defaultValue]="['c']"
          [disabled]="disabled()"
          data-testid="bound"
        >
          <ol hamurSortableListList #bl="hamurSortableListList" aria-label="Bound">
            @for (item of bl.items(); track item) {
              <li hamurSortableListItem [value]="item" data-testid="bound-item">
                <button hamurSortableListHandle data-testid="bound-handle">
                  <svg aria-hidden="true"></svg>
                </button>
              </li>
            }
          </ol>
        </div>`,
    })
    class Host {
      disabled = disabled
    }
    await render(Host)
    expect(screen.getByTestId('static')).toHaveAttribute('data-readonly')
    expect(screen.getByTestId('static')).toHaveAttribute('data-orientation', 'horizontal')
    expect(screen.getByTestId('static-handle-a')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('static-b')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('static-a')).not.toHaveAttribute('data-disabled')
    expect(screen.getByTestId('bound')).not.toHaveAttribute('data-disabled')
    expect(screen.getByTestId('bound-handle')).not.toHaveAttribute('aria-disabled')
    disabled.set(true)
    await flush()
    expect(screen.getByTestId('bound')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('bound-item')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('bound-handle')).toHaveAttribute('aria-disabled', 'true')
  })

  it('names a Handle and a MoveButton from the aria inputs, and keeps the instructions', async () => {
    @Component({
      imports: [SortableList],
      template: `<div hamurSortableListRoot [defaultValue]="['a']" data-testid="root">
        <ol hamurSortableListList #l="hamurSortableListList" aria-label="Letters">
          @for (item of l.items(); track item) {
            <li hamurSortableListItem [value]="item">
              <button
                hamurSortableListHandle
                [aria-label]="'Grab ' + item"
                aria-describedby="note"
                data-testid="handle"
              >
                <svg aria-hidden="true"></svg>
              </button>
              <button
                hamurSortableListMoveButton
                to="next"
                [aria-label]="'Down ' + item"
                data-testid="move"
              >
                v
              </button>
              <button
                hamurSortableListMoveButton
                to="previous"
                aria-labelledby="note"
                data-testid="up"
              >
                ^
              </button>
            </li>
          }
        </ol>
      </div>`,
    })
    class Host {}
    await render(Host)
    const handle = screen.getByTestId('handle')
    expect(handle).toHaveAttribute('aria-label', 'Grab a')
    const described = handle.getAttribute('aria-describedby')!.split(' ')
    expect(described).toContain('note')
    expect(described).toHaveLength(2)
    expect(document.getElementById(described.find((id) => id !== 'note')!)).toHaveAttribute(
      'hidden',
    )
    expect(screen.getByTestId('move')).toHaveAttribute('aria-label', 'Down a')
    expect(screen.getByTestId('up')).toHaveAttribute('aria-labelledby', 'note')
    expect(screen.getByTestId('up')).not.toHaveAttribute('aria-label')
  })

  it('emits valueChange with its payload, lets details.cancel() refuse and keeps the status region', async () => {
    const values = vi.fn()
    @Component({
      imports: [SortableList],
      template: `<div
        hamurSortableListRoot
        [defaultValue]="['a', 'b']"
        name="letters"
        (valueChange)="
          values($event.value, $event.details.reason); refuse && $event.details.cancel()
        "
        data-testid="root"
      >
        <ol hamurSortableListList #l="hamurSortableListList" aria-label="Letters">
          @for (item of l.items(); track item) {
            <li hamurSortableListItem [value]="item">
              <button hamurSortableListMoveButton to="next" [attr.data-testid]="'down-' + item">
                v
              </button>
            </li>
          }
        </ol>
      </div>`,
    })
    class Host {
      values = values
      refuse = true
    }
    const { component } = await render(Host)
    const root = screen.getByTestId('root')
    const entries = () =>
      Array.from(root.querySelectorAll<HTMLInputElement>(':scope > input[type="hidden"]')).map(
        (input) => input.value,
      )
    expect(root.querySelector(':scope > [role="status"]')).not.toBeNull()
    expect(entries()).toEqual(['a', 'b'])
    screen.getByTestId('down-a').click()
    await flush()
    expect(values).toHaveBeenCalledTimes(1)
    expect(values.mock.calls[0][0]).toEqual(['b', 'a'])
    expect(entries()).toEqual(['a', 'b'])
    component.refuse = false
    screen.getByTestId('down-a').click()
    await flush()
    expect(values).toHaveBeenCalledTimes(2)
    expect(entries()).toEqual(['b', 'a'])
  })
})
