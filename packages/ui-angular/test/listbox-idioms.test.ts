import { Component, signal, viewChild } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Listbox, ListboxGroup, ListboxItem, ListboxRoot } from '../src/listbox'
import { render, screen } from './helpers'

describe('Listbox idioms', () => {
  it('exposes the state through exportAs and applies className and styleFn to every part', async () => {
    @Component({
      imports: [Listbox],
      template: `<div
        hamurListboxRoot
        #r="hamurListboxRoot"
        aria-label="List"
        multiple
        readOnly
        required
        class="own"
        [className]="cls"
        [styleFn]="style"
        data-testid="root"
      >
        <div hamurListboxGroup [className]="cls" data-testid="group">
          <div hamurListboxGroupLabel [className]="cls" data-testid="label">Group</div>
          <div hamurListboxItem value="a" [className]="itemCls" data-testid="item">
            <div hamurListboxItemText [className]="cls" data-testid="text">A</div>
            <span hamurListboxItemIndicator [className]="cls" data-testid="indicator"></span>
          </div>
        </div>
        <div hamurListboxSeparator [className]="cls" orientation="vertical" data-testid="sep"></div>
        <span data-testid="state"
          >{{ r.state().multiple }}{{ r.state().readOnly }}{{ r.state().required
          }}{{ r.state().empty }}</span
        >
      </div>`,
    })
    class Host {
      cls = () => 'x'
      itemCls = (state: { selected: boolean }) => (state.selected ? 'sel' : 'unsel')
      style = (state: { multiple: boolean }) => ({ '--m': state.multiple ? '1' : '0' })
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveClass('own', 'x')
    expect(root.style.getPropertyValue('--m')).toBe('1')
    expect(root).toHaveAttribute('role', 'listbox')
    expect(root).toHaveAttribute('aria-multiselectable', 'true')
    expect(root).toHaveAttribute('aria-readonly', 'true')
    expect(root).toHaveAttribute('aria-required', 'true')
    expect(root).toHaveAttribute('data-multiple')
    expect(root).toHaveAttribute('data-readonly')
    expect(root).toHaveAttribute('data-required')
    expect(root).toHaveAttribute('data-orientation', 'vertical')
    expect(screen.getByTestId('state')).toHaveTextContent('truetruetruefalse')
    expect(screen.getByTestId('group')).toHaveClass('x')
    expect(screen.getByTestId('group')).toHaveAttribute('role', 'group')
    expect(screen.getByTestId('group').getAttribute('aria-labelledby')).toBe(
      screen.getByTestId('label').id,
    )
    expect(screen.getByTestId('label')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('item')).toHaveClass('unsel')
    expect(screen.getByTestId('item')).toHaveAttribute('role', 'option')
    expect(screen.getByTestId('text')).toHaveClass('x')
    expect(screen.getByTestId('sep')).toHaveClass('x')
    expect(screen.getByTestId('sep')).toHaveAttribute('role', 'presentation')
    expect(screen.getByTestId('sep')).toHaveAttribute('data-orientation', 'vertical')
  })

  it('commits a click through valueChange with the pointer reason, and keeps it controlled', async () => {
    const onChange = vi.fn()
    const value = signal<string | null>('b')
    @Component({
      imports: [Listbox],
      template: `<div
        hamurListboxRoot
        aria-label="List"
        [value]="value()"
        (valueChange)="onChange($event)"
        data-testid="root"
      >
        <div hamurListboxItem value="a" data-testid="a">A</div>
        <div hamurListboxItem value="b" data-testid="b">B</div>
      </div>`,
    })
    class Host {
      value = value
      onChange = onChange
    }
    const { user } = await render(Host)
    expect(screen.getByTestId('b')).toHaveAttribute('aria-selected', 'true')
    await user.click(screen.getByTestId('a'))
    expect(onChange).toHaveBeenCalledTimes(1)
    const event = onChange.mock.calls[0][0]
    expect(event.value).toBe('a')
    expect(event.details.reason).toBe('pointer')
    expect(screen.getByTestId('a')).toHaveAttribute('aria-selected', 'false')
    expect(screen.getByTestId('b')).toHaveAttribute('aria-selected', 'true')
  })

  it('selects and deselects with a defaultValue and a multiple value, and cancels a change', async () => {
    const canceled = signal(false)
    @Component({
      imports: [Listbox],
      template: `<div
        hamurListboxRoot
        aria-label="List"
        multiple
        [defaultValue]="['a']"
        (valueChange)="onChange($event)"
        data-testid="root"
      >
        <div hamurListboxItem value="a" data-testid="a">A</div>
        <div hamurListboxItem value="b" data-testid="b">B</div>
      </div>`,
    })
    class Host {
      onChange(event: { details: { cancel(): void } }) {
        if (canceled()) event.details.cancel()
      }
    }
    const { user } = await render(Host)
    expect(screen.getByTestId('a')).toHaveAttribute('aria-selected', 'true')
    await user.click(screen.getByTestId('b'))
    expect(screen.getByTestId('b')).toHaveAttribute('aria-selected', 'true')
    await user.click(screen.getByTestId('a'))
    expect(screen.getByTestId('a')).toHaveAttribute('aria-selected', 'false')
    canceled.set(true)
    await user.click(screen.getByTestId('a'))
    expect(screen.getByTestId('a')).toHaveAttribute('aria-selected', 'false')
  })

  it('navigates with the arrows, loops, and reports the highlight', async () => {
    const onHighlight = vi.fn()
    @Component({
      imports: [Listbox],
      template: `<div
        hamurListboxRoot
        aria-label="List"
        [loopFocus]="false"
        (highlightChange)="onHighlight($event)"
      >
        <div hamurListboxItem value="a" data-testid="a">A</div>
        <div hamurListboxItem value="b" data-testid="b" disabled>B</div>
        <div hamurListboxItem value="c" data-testid="c">C</div>
      </div>`,
    })
    class Host {
      onHighlight = onHighlight
    }
    const { user } = await render(Host)
    await user.tab()
    expect(screen.getByTestId('a')).toHaveFocus()
    expect(screen.getByTestId('a')).toHaveAttribute('data-highlighted')
    expect(onHighlight).toHaveBeenLastCalledWith('a')
    await user.keyboard('{ArrowDown}')
    expect(screen.getByTestId('c')).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByTestId('c')).toHaveFocus()
    await user.keyboard('{Home}')
    expect(screen.getByTestId('a')).toHaveFocus()
    expect(screen.getByTestId('c')).not.toHaveAttribute('data-highlighted')
  })

  it('moves focus to highlightedValue while focus is inside', async () => {
    const highlighted = signal<string | undefined>(undefined)
    @Component({
      imports: [Listbox],
      template: `<div hamurListboxRoot aria-label="List" [highlightedValue]="highlighted()">
        <div hamurListboxItem value="a" data-testid="a">A</div>
        <div hamurListboxItem value="b" data-testid="b">B</div>
      </div>`,
    })
    class Host {
      highlighted = highlighted
    }
    const { user, flush } = await render(Host)
    await user.tab()
    expect(screen.getByTestId('a')).toHaveFocus()
    highlighted.set('b')
    await flush()
    await flush()
    expect(screen.getByTestId('b')).toHaveFocus()
  })

  it('renders the hidden inputs next to the list: one named input, or one per value when multiple', async () => {
    const received = signal<HTMLInputElement | null | undefined>(undefined)
    @Component({
      imports: [Listbox],
      template: `<div>
        <div
          hamurListboxRoot
          aria-label="Single"
          name="single"
          form="f"
          [defaultValue]="'b'"
          [inputRef]="ref"
          data-testid="single"
        >
          <div hamurListboxItem value="a">A</div>
          <div hamurListboxItem value="b">B</div>
        </div>
        <div
          hamurListboxRoot
          aria-label="Multi"
          name="multi"
          multiple
          [defaultValue]="['a', 'b']"
          data-testid="multi"
        >
          <div hamurListboxItem value="a">A</div>
          <div hamurListboxItem value="b">B</div>
        </div>
      </div>`,
    })
    class Host {
      ref = (element: HTMLInputElement | null) => received.set(element)
    }
    const { container } = await render(Host)
    const single = container.querySelector<HTMLInputElement>('input[name="single"]')!
    expect(single).not.toBeNull()
    expect(single.value).toBe('b')
    expect(single.getAttribute('form')).toBe('f')
    expect(single.getAttribute('aria-hidden')).toBe('true')
    expect(single.tabIndex).toBe(-1)
    expect(screen.getByTestId('single').nextElementSibling).toBe(single)
    expect(received()).toBe(single)
    const entries = [...container.querySelectorAll<HTMLInputElement>('input[name="multi"]')]
    expect(entries.map((input) => input.value)).toEqual(['a', 'b'])
    expect(entries.every((input) => input.type === 'hidden')).toBe(true)
  })

  it('reads a label from the Field and takes the item props: label, disabled, id, index and count', async () => {
    @Component({
      imports: [Listbox, Field],
      template: `<div hamurFieldRoot name="pick">
        <label hamurFieldLabel>Pick</label>
        <div hamurListboxRoot data-testid="root">
          <div hamurListboxItem value="a" id="mine" [index]="2" [count]="9" data-testid="a">A</div>
          <div hamurListboxItem value="b" disabled data-testid="b">B</div>
          <div hamurListboxItem value="c" label="Zed" data-testid="c">C</div>
        </div>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    const root = screen.getByTestId('root')
    expect(root.getAttribute('aria-labelledby')).toBeTruthy()
    expect(document.getElementById(root.getAttribute('aria-labelledby')!)).toHaveTextContent('Pick')
    const a = screen.getByTestId('a')
    expect(a).toHaveAttribute('id', 'mine')
    expect(a).toHaveAttribute('aria-posinset', '3')
    expect(a).toHaveAttribute('aria-setsize', '9')
    expect(screen.getByTestId('b')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('b')).toHaveAttribute('data-disabled')
    await user.click(screen.getByTestId('b'))
    expect(screen.getByTestId('b')).toHaveAttribute('aria-selected', 'false')
    await user.click(a)
    expect(document.querySelector('input[name="pick"]')).toHaveValue('a')
    expect(root).toHaveAttribute('data-filled')
    await user.tab()
    await user.tab()
  })

  it('shows the indicator only when selected unless keepMounted, with a default mark and its own content', async () => {
    @Component({
      imports: [Listbox],
      template: `<div hamurListboxRoot aria-label="List" defaultValue="a">
        <div hamurListboxItem value="a" data-testid="a">
          <span hamurListboxItemIndicator data-testid="ia"></span>
        </div>
        <div hamurListboxItem value="b" data-testid="b">
          <span hamurListboxItemIndicator data-testid="ib"></span>
        </div>
        <div hamurListboxItem value="c" data-testid="c">
          <span hamurListboxItemIndicator keepMounted data-testid="ic">ok</span>
        </div>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    expect(screen.getByTestId('ia')).toHaveTextContent('✔️')
    expect(screen.getByTestId('ia')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.queryByTestId('ib')).toBeNull()
    expect(screen.getByTestId('ic')).toHaveTextContent('ok')
    await user.click(screen.getByTestId('b'))
    expect(screen.getByTestId('ib')).toBeInTheDocument()
    expect(screen.queryByTestId('ia')).toBeNull()
  })

  it('shows Empty only while the list has no items', async () => {
    const show = signal(false)
    @Component({
      imports: [Listbox],
      template: `<div hamurListboxRoot aria-label="List" data-testid="root">
        <div hamurListboxEmpty data-testid="empty">None</div>
        @if (show()) {
          <div hamurListboxItem value="a" data-testid="a">A</div>
        }
      </div>`,
    })
    class Host {
      show = show
    }
    const { flush } = await render(Host)
    expect(screen.getByTestId('empty')).toBeInTheDocument()
    expect(screen.getByTestId('root')).toHaveAttribute('data-empty')
    show.set(true)
    await flush()
    await flush()
    expect(screen.queryByTestId('empty')).toBeNull()
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-empty')
  })

  it('works on items by index when virtualized, and reports itemHighlighted', async () => {
    const onItemHighlighted = vi.fn()
    const items = Array.from({ length: 50 }, (_, index) => `item-${index}`)
    @Component({
      imports: [Listbox],
      template: `<div
        hamurListboxRoot
        aria-label="List"
        virtualized
        [items]="items"
        (itemHighlighted)="onItemHighlighted($event)"
        data-testid="root"
      >
        <div hamurListboxItem value="item-0" [index]="0" data-testid="first">0</div>
        <div hamurListboxItem value="item-1" [index]="1">1</div>
      </div>`,
    })
    class Host {
      items = items
      onItemHighlighted = onItemHighlighted
    }
    const { user } = await render(Host)
    expect(screen.getByTestId('first')).toHaveAttribute('aria-setsize', '50')
    await user.tab()
    await user.keyboard('{End}')
    expect(onItemHighlighted).toHaveBeenCalled()
    const event = onItemHighlighted.mock.calls.at(-1)![0]
    expect(event.value).toBe('item-49')
    expect(event.details.index).toBe(49)
  })

  it('throws upstream errors for a part outside its parent', async () => {
    @Component({
      imports: [Listbox],
      template: `<div hamurListboxItem value="a">A</div>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow('ListboxRootContext is missing')
  })

  it('keeps the controller and the contexts of the root, an item and a group', async () => {
    @Component({
      imports: [Listbox],
      template: `<div hamurListboxRoot aria-label="List" [value]="'b'" multiple>
        <div hamurListboxGroup>
          <div hamurListboxItem value="a" data-testid="a"></div>
          <div hamurListboxItem value="b" data-testid="b"></div>
        </div>
      </div>`,
    })
    class Host {
      readonly root = viewChild.required(ListboxRoot)
      readonly group = viewChild.required(ListboxGroup)
      readonly items = viewChild.required(ListboxItem)
    }
    const { component } = await render(Host)
    const { root, group, items } = component
    const context = root().context
    expect(context.value()).toBe('b')
    expect(context.multiple()).toBe(true)
    expect(context.disabled()).toBe(false)
    expect(context.readOnly()).toBe(false)
    expect(context.virtualized()).toBe(false)
    expect(context.empty()).toBe(false)
    expect(context.isItemEqualToValue()('a', 'a')).toBe(true)
    expect(context.controller).toBe(root().controller)
    expect(typeof root().controller.highlightValue).toBe('function')
    expect(items().context.selected()).toBe(false)
    expect(items().context.value()).toBe('a')
    expect(typeof group().context.setLabelId).toBe('function')
  })
})
