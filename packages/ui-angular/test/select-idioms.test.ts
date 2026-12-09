import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Select } from '../src/select'
import { render, screen, waitFor } from './helpers'

const open = async (user: { click(element: Element): Promise<void> }, id = 'trigger') => {
  await user.click(screen.getByTestId(id))
  await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
}

describe('Select idioms', () => {
  it('exposes the state through exportAs and applies className and styleFn to the parts', async () => {
    @Component({
      imports: [Select],
      template: `<ng-container
        hamurSelectRoot
        #r="hamurSelectRoot"
        defaultValue="a"
        readOnly
        required
      >
        <button
          hamurSelectTrigger
          #t="hamurSelectTrigger"
          [className]="cls"
          [styleFn]="style"
          data-testid="trigger"
        >
          <span hamurSelectValue #v="hamurSelectValue" [className]="cls" data-testid="value"></span>
          <span hamurSelectIcon [className]="cls" data-testid="icon"></span>
        </button>
        <span data-testid="state"
          >{{ t.state().open }}{{ v.state().value }}{{ v.state().placeholder }}</span
        >
        <ng-template hamurSelectPortal>
          <div hamurSelectPositioner [className]="cls" data-testid="positioner">
            <div hamurSelectPopup [className]="cls" data-testid="popup">
              <div hamurSelectList [className]="cls" data-testid="list">
                <div hamurSelectItem value="a" [className]="itemCls" data-testid="a">
                  <span hamurSelectItemText [className]="cls" data-testid="text">A</span>
                  <span hamurSelectItemIndicator [className]="cls" data-testid="indicator"></span>
                </div>
                <div hamurSelectItem value="b" [className]="itemCls" data-testid="b">B</div>
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {
      cls = () => 'x'
      itemCls = (state: { selected: boolean }) => (state.selected ? 'sel' : 'unsel')
      style = (state: { readOnly: boolean }) => ({ '--r': state.readOnly ? '1' : '0' })
    }
    const { user } = await render(Host)
    const trigger = screen.getByTestId('trigger')
    expect(trigger).toHaveClass('x')
    expect(trigger.style.getPropertyValue('--r')).toBe('1')
    expect(trigger).toHaveAttribute('aria-readonly', 'true')
    expect(trigger).toHaveAttribute('aria-required', 'true')
    expect(screen.getByTestId('state')).toHaveTextContent('falseafalse')
    expect(screen.getByTestId('value')).toHaveClass('x')
    expect(screen.getByTestId('icon')).toHaveClass('x')
    await user.click(trigger)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    for (const id of ['positioner', 'popup', 'list', 'text']) {
      expect(screen.getByTestId(id)).toHaveClass('x')
    }
    expect(screen.getByTestId('a')).toHaveClass('sel')
    expect(screen.getByTestId('b')).toHaveClass('unsel')
  })

  it('formats the value with children, a placeholder, or the content of the element', async () => {
    @Component({
      imports: [Select],
      template: `<ng-container hamurSelectRoot [items]="items" [value]="value()">
        <button hamurSelectTrigger data-testid="trigger">
          <span hamurSelectValue placeholder="Pick" data-testid="placeholder"></span>
          <span hamurSelectValue [children]="format" data-testid="format"></span>
          <span hamurSelectValue data-testid="own">Own text</span>
        </button>
      </ng-container>`,
    })
    class Host {
      items = { a: 'Alpha', b: 'Beta' }
      value = signal<string | null>(null)
      format = (value: string | null) => `<${value}>`
    }
    const { component, flush } = await render(Host)
    expect(screen.getByTestId('placeholder')).toHaveTextContent('Pick')
    expect(screen.getByTestId('placeholder')).toHaveAttribute('data-placeholder')
    expect(screen.getByTestId('format')).toHaveTextContent('<null>')
    expect(screen.getByTestId('own')).toHaveTextContent('Own text')
    component.value.set('b')
    await flush()
    expect(screen.getByTestId('placeholder')).toHaveTextContent('Beta')
    expect(screen.getByTestId('placeholder')).not.toHaveAttribute('data-placeholder')
    expect(screen.getByTestId('format')).toHaveTextContent('<b>')
    expect(screen.getByTestId('own')).toHaveTextContent('Own text')
  })

  it('reports the open change with its reason, a cancel, and the completion', async () => {
    const onOpen = vi.fn()
    const onComplete = vi.fn()
    const cancel = signal(false)
    @Component({
      imports: [Select],
      template: `<ng-container
        hamurSelectRoot
        (openChange)="change($event)"
        (openChangeComplete)="onComplete($event)"
      >
        <button hamurSelectTrigger data-testid="trigger">Open</button>
        <ng-template hamurSelectPortal>
          <div hamurSelectPositioner>
            <div hamurSelectPopup data-testid="popup">
              <div hamurSelectList><div hamurSelectItem value="a" data-testid="a">A</div></div>
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {
      onComplete = onComplete
      change(event: { open: boolean; details: { reason: string; cancel(): void } }) {
        onOpen(event.open, event.details.reason)
        if (cancel()) event.details.cancel()
      }
    }
    const { user } = await render(Host)
    cancel.set(true)
    await user.click(screen.getByTestId('trigger'))
    expect(onOpen).toHaveBeenLastCalledWith(true, 'trigger-press')
    const canceled = screen.queryByTestId('popup')
    if (canceled) expect(canceled).not.toBeVisible()
    cancel.set(false)
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    await waitFor(() => expect(onComplete).toHaveBeenCalledWith(true))
    await user.keyboard('{Escape}')
    expect(onOpen).toHaveBeenLastCalledWith(false, 'escape-key')
  })

  it('keeps a controlled open and closes through actionsRef', async () => {
    const actions = { current: null as null | { close(): void; unmount(): void } }
    const isOpen = signal(true)
    @Component({
      imports: [Select],
      template: `<ng-container hamurSelectRoot [open]="isOpen()" [actionsRef]="actions">
        <button hamurSelectTrigger data-testid="trigger">Open</button>
        <ng-template hamurSelectPortal>
          <div hamurSelectPositioner>
            <div hamurSelectPopup data-testid="popup">
              <div hamurSelectList><div hamurSelectItem value="a">A</div></div>
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {
      isOpen = isOpen
      actions = actions
    }
    const { flush } = await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    expect(actions.current).not.toBeNull()
    expect(typeof actions.current!.close).toBe('function')
    isOpen.set(false)
    await flush()
    await waitFor(() => expect(screen.getByTestId('popup')).not.toBeVisible())
  })

  it('submits the value through hidden inputs: one named input, or one per value when multiple', async () => {
    const received = signal<HTMLInputElement | null | undefined>(undefined)
    @Component({
      imports: [Select],
      template: `<div>
        <ng-container
          hamurSelectRoot
          name="single"
          form="f"
          autoComplete="country"
          required
          defaultValue="b"
          [inputRef]="ref"
        >
          <button hamurSelectTrigger>T</button>
        </ng-container>
        <ng-container hamurSelectRoot name="multi" multiple [defaultValue]="['a', 'b']">
          <button hamurSelectTrigger>T</button>
        </ng-container>
      </div>`,
    })
    class Host {
      ref = (element: HTMLInputElement | null) => received.set(element)
    }
    const { container } = await render(Host)
    const single = container.querySelector<HTMLInputElement>('input[name="single"]')!
    expect(single.value).toBe('b')
    expect(single.getAttribute('form')).toBe('f')
    expect(single.getAttribute('autocomplete')).toBe('country')
    expect(single.required).toBe(true)
    expect(single.getAttribute('aria-hidden')).toBe('true')
    expect(single.tabIndex).toBe(-1)
    expect(received()).toBe(single)
    const entries = [...container.querySelectorAll<HTMLInputElement>('input[name="multi"]')]
    expect(entries.map((input) => input.value)).toEqual(['a', 'b'])
    expect(entries.every((input) => input.type === 'hidden')).toBe(true)
  })

  it('labels the trigger from the Label and from a Field, and registers the value with the Field', async () => {
    @Component({
      imports: [Select, Field],
      template: `<div hamurFieldRoot name="pick">
        <label hamurFieldLabel data-testid="field-label">Pick</label>
        <ng-container hamurSelectRoot>
          <button hamurSelectTrigger data-testid="trigger">T</button>
          <ng-template hamurSelectPortal>
            <div hamurSelectPositioner>
              <div hamurSelectPopup data-testid="popup">
                <div hamurSelectList><div hamurSelectItem value="a" data-testid="a">A</div></div>
              </div>
            </div>
          </ng-template>
        </ng-container>
      </div>`,
    })
    class Host {}
    const { user, container } = await render(Host)
    const trigger = screen.getByTestId('trigger')
    expect(trigger.getAttribute('aria-labelledby')).toBe(screen.getByTestId('field-label').id)
    await open(user)
    await user.click(screen.getByTestId('a'))
    expect(container.querySelector<HTMLInputElement>('input[name="pick"]')).toHaveValue('a')
    expect(trigger).toHaveAttribute('data-filled')
  })

  it('compares and labels objects with isItemEqualToValue, itemToStringLabel and itemToStringValue', async () => {
    const onValue = vi.fn()
    @Component({
      imports: [Select],
      template: `<ng-container
        hamurSelectRoot
        name="obj"
        [defaultValue]="{ id: 2 }"
        [isItemEqualToValue]="same"
        [itemToStringLabel]="label"
        [itemToStringValue]="str"
        (valueChange)="onValue($event)"
      >
        <button hamurSelectTrigger data-testid="trigger">
          <span hamurSelectValue data-testid="value"></span>
        </button>
        <ng-template hamurSelectPortal>
          <div hamurSelectPositioner>
            <div hamurSelectPopup data-testid="popup">
              <div hamurSelectList>
                @for (item of items; track item.id) {
                  <div hamurSelectItem [value]="item" [attr.data-testid]="'item-' + item.id">
                    {{ item.name }}
                  </div>
                }
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {
      items = [
        { id: 1, name: 'One' },
        { id: 2, name: 'Two' },
      ]
      same = (a: { id: number }, b: { id: number }) => a?.id === b?.id
      label = (item: { name: string }) => item.name
      str = (item: { id: number }) => `id:${item.id}`
      onValue = onValue
    }
    const { user, container } = await render(Host)
    expect(container.querySelector<HTMLInputElement>('input[name="obj"]')).toHaveValue('id:2')
    await open(user)
    expect(screen.getByTestId('item-2')).toHaveAttribute('aria-selected', 'true')
    await user.click(screen.getByTestId('item-1'))
    expect(onValue.mock.calls[0][0].value).toEqual({ id: 1, name: 'One' })
    expect(onValue.mock.calls[0][0].details.reason).toBe('item-press')
  })

  it('skips a disabled item, takes the item label for typeahead, and opens and moves with the keyboard', async () => {
    const onValue = vi.fn()
    @Component({
      imports: [Select],
      template: `<ng-container hamurSelectRoot (valueChange)="onValue($event)">
        <button hamurSelectTrigger data-testid="trigger">T</button>
        <ng-template hamurSelectPortal>
          <div hamurSelectPositioner [alignItemWithTrigger]="false">
            <div hamurSelectPopup data-testid="popup">
              <div hamurSelectList>
                <div hamurSelectItem value="a" data-testid="a">Apple</div>
                <div hamurSelectItem value="b" disabled data-testid="b">Banana</div>
                <div hamurSelectItem value="c" label="Zed" data-testid="c">Cherry</div>
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {
      onValue = onValue
    }
    const { user } = await render(Host)
    screen.getByTestId('trigger').focus()
    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    expect(screen.getByTestId('b')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('b')).toHaveAttribute('aria-disabled', 'true')
    await user.keyboard('z')
    await waitFor(() => expect(screen.getByTestId('c')).toHaveAttribute('data-highlighted'))
    await user.keyboard('{Enter}')
    expect(onValue.mock.calls.at(-1)![0].value).toBe('c')
    expect(onValue.mock.calls.at(-1)![0].details.reason).toBe('item-press')
  })

  it('labels a group and shows the indicator and positioner inputs', async () => {
    @Component({
      imports: [Select],
      template: `<ng-container hamurSelectRoot defaultOpen defaultValue="a">
        <button hamurSelectTrigger>T</button>
        <ng-template hamurSelectPortal>
          <div
            hamurSelectPositioner
            side="top"
            [sideOffset]="12"
            [alignItemWithTrigger]="false"
            data-testid="positioner"
          >
            <div hamurSelectPopup data-testid="popup">
              <div hamurSelectList>
                <div hamurSelectGroup data-testid="group">
                  <div hamurSelectGroupLabel data-testid="label">Letters</div>
                  <div hamurSelectItem value="a">
                    <span hamurSelectItemIndicator keepMounted data-testid="ia"></span>
                  </div>
                  <div hamurSelectItem value="b">
                    <span hamurSelectItemIndicator keepMounted data-testid="ib"></span>
                  </div>
                </div>
                <div hamurSelectSeparator orientation="vertical" data-testid="sep"></div>
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {}
    await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    expect(screen.getByTestId('group').getAttribute('aria-labelledby')).toBe(
      screen.getByTestId('label').id,
    )
    expect(screen.getByTestId('ia')).toHaveAttribute('data-selected')
    expect(screen.getByTestId('ib')).not.toHaveAttribute('data-selected')
    expect(screen.getByTestId('ib')).toBeInTheDocument()
    expect(screen.getByTestId('sep')).toHaveAttribute('data-orientation', 'vertical')
    expect(screen.getByTestId('positioner')).toHaveAttribute('data-side')
  })

  it('throws upstream errors for a part outside its parent', async () => {
    @Component({ imports: [Select], template: `<button hamurSelectTrigger>T</button>` })
    class Host {}
    await expect(render(Host)).rejects.toThrow('SelectRootContext is missing')
  })

  it('keeps the contexts of the root, an item and a group', async () => {
    @Component({
      imports: [Select],
      template: `<ng-container
        hamurSelectRoot
        #r="hamurSelectRoot"
        [defaultValue]="'a'"
        [defaultOpen]="true"
      >
        <button hamurSelectTrigger data-testid="trigger">T</button>
        <ng-template hamurSelectPortal>
          <div hamurSelectPositioner data-testid="positioner">
            <div hamurSelectPopup data-testid="popup">
              <div hamurSelectList>
                <div hamurSelectGroup #g="hamurSelectGroup">
                  <div hamurSelectItem value="a" #a="hamurSelectItem">
                    <span data-testid="a">{{ a.context.selected() }}{{ a.context.value() }}</span>
                  </div>
                  <div hamurSelectItem value="b" #b="hamurSelectItem">
                    <span data-testid="b"
                      >{{ b.context.selected() }}{{ b.context.disabled() }}</span
                    >
                  </div>
                  <span data-testid="group">{{ typeof g.context.setLabelId }}</span>
                </div>
              </div>
            </div>
          </div>
        </ng-template>
        <span data-testid="root"
          >{{ r.context.selection.value }}{{ r.context.selection.multiple }}</span
        >
      </ng-container>`,
    })
    class Host {}
    await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    expect(screen.getByTestId('root')).toHaveTextContent('afalse')
    expect(screen.getByTestId('a')).toHaveTextContent('truea')
    expect(screen.getByTestId('b')).toHaveTextContent('falsefalse')
    expect(screen.getByTestId('group')).toHaveTextContent('function')
  })
})
