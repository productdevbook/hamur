import { Component, Directive, signal, viewChild } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Spotlight, SpotlightRoot, SpotlightStatus, createSpotlightHandle } from '../src/spotlight'
import type { SpotlightOpenChangeEvent } from '../src/spotlight'
import { flush, render, screen, waitFor } from './helpers'

interface Command {
  id: string
  label: string
}

const COMMANDS = [
  {
    value: 'Navigation',
    items: [
      { id: 'go-dashboard', label: 'Go to Dashboard' },
      { id: 'go-projects', label: 'Go to Projects' },
    ],
  },
  {
    value: 'Actions',
    items: [
      { id: 'invite', label: 'Invite teammate' },
      { id: 'copy-link', label: 'Copy link' },
    ],
  },
]

const palette = (root = '', popup = '', status = '', item = '') => `
  <ng-container hamurSpotlightRoot #root="hamurSpotlightRoot" [items]="commands" ${root}>
    <button hamurSpotlightTrigger data-testid="trigger" [className]="triggerClass">Open</button>
    <ng-template hamurSpotlightPortal>
      <div hamurSpotlightBackdrop data-testid="backdrop" class="own-backdrop"></div>
      <div hamurSpotlightViewport data-testid="viewport">
        <div hamurSpotlightPopup #popup="hamurSpotlightPopup" data-testid="popup" ${popup}>
          <h2 hamurSpotlightTitle data-testid="title">Command palette</h2>
          <p hamurSpotlightDescription data-testid="description">Type to filter.</p>
          <label>
            Search commands
            <input hamurSpotlightInput data-testid="input" [className]="inputClass" />
          </label>
          <div hamurSpotlightEmpty data-testid="empty">No commands match.</div>
          <div hamurSpotlightStatus #status="hamurSpotlightStatus" data-testid="status" ${status}>
            Results
          </div>
          <div hamurSpotlightList data-testid="list">
            <ng-template hamurSpotlightCollection let-group>
              <div hamurSpotlightGroup [items]="group.items" data-testid="group">
                <div hamurSpotlightGroupLabel data-testid="group-label">{{ group.value }}</div>
                <ng-template hamurSpotlightCollection let-command>
                  <div
                    hamurSpotlightItem
                    [value]="command"
                    [className]="itemClass"
                    [styleFn]="itemStyle"
                    [closeOnClick]="command.id !== 'invite'"
                    (click)="run(command)"
                    ${item}
                  >
                    {{ command.label }}
                  </div>
                </ng-template>
              </div>
            </ng-template>
            <div hamurSpotlightSeparator data-testid="separator"></div>
          </div>
          <button hamurSpotlightClose data-testid="close">Close</button>
        </div>
      </div>
    </ng-template>
  </ng-container>`

class Base {
  commands = COMMANDS
  triggerClass = (state: { open: boolean }) => (state.open ? 'trigger-open' : 'trigger-closed')
  inputClass = (state: { focused: boolean }) => (state.focused ? 'input-focused' : 'input')
  itemClass = (state: { highlighted: boolean }) => (state.highlighted ? 'item-on' : 'item-off')
  itemStyle = (state: { highlighted: boolean }) => ({ '--on': state.highlighted ? 'yes' : 'no' })
  ran = vi.fn()
  run(command: Command) {
    this.ran(command.id)
  }
}

@Directive()
abstract class QueryBase extends Base {
  readonly root = viewChild.required(SpotlightRoot)
  readonly stateOf = viewChild.required('status', { read: SpotlightStatus })
}

const trigger = () => screen.getByTestId('trigger')
const input = () => screen.getByTestId('input') as HTMLInputElement
const options = () => screen.queryAllByRole('option')
const activeOption = () => {
  const id = input().getAttribute('aria-activedescendant')
  return id ? document.getElementById(id) : null
}

async function open(user: { click(element: Element): Promise<void> }) {
  await user.click(trigger())
  await waitFor(() => expect(screen.getByTestId('popup')).toHaveAttribute('data-open'))
  await waitFor(() => expect(input()).toHaveFocus())
}

describe('Spotlight idioms', () => {
  it('exposes the Root and the parts through exportAs, with the state of each part', async () => {
    class Host extends QueryBase {}
    Component({
      imports: [Spotlight],
      template: palette('defaultOpen'),
    })(Host)
    const { component, user } = await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveAttribute('data-open'))
    expect(component.root().payload()).toBeUndefined()
    expect(component.root().store.state.open).toBe(true)
    expect(component.stateOf().state()).toEqual({ count: 4, settled: false })
    await user.keyboard('go')
    await waitFor(() => expect(component.stateOf().state().count).toBe(2))
  })

  it('writes the roles, names and the template attributes, classes and styles of each part', async () => {
    class Host extends Base {}
    Component({
      imports: [Spotlight],
      template: palette('defaultOpen', 'class="own-popup" style="color: red" aria-label="Palette"'),
    })(Host)
    await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveAttribute('data-open'))
    const popup = screen.getByTestId('popup')
    expect(popup).toHaveAttribute('role', 'dialog')
    expect(popup).toHaveClass('own-popup')
    expect(popup.style.color).toBe('red')
    expect(popup).toHaveAttribute('aria-labelledby', screen.getByTestId('title').id)
    expect(popup).toHaveAttribute('aria-describedby', screen.getByTestId('description').id)
    expect(screen.getByTestId('backdrop')).toHaveClass('own-backdrop')
    expect(trigger()).toHaveAttribute('aria-haspopup', 'dialog')
    expect(trigger()).toHaveClass('trigger-open')
    expect(input()).toHaveAttribute('role', 'combobox')
    expect(input()).toHaveAttribute('aria-expanded', 'true')
    expect(input()).toHaveAttribute('aria-autocomplete', 'list')
    expect(input()).toHaveAccessibleName('Search commands')
    expect(input().getAttribute('aria-controls')).toBe(screen.getByRole('listbox').id)
    const groups = screen.getAllByTestId('group')
    expect(groups.map((group) => group.getAttribute('aria-labelledby'))).toEqual(
      screen.getAllByTestId('group-label').map((label) => label.id),
    )
    expect(options()).toHaveLength(4)
    expect(screen.getByTestId('separator')).toHaveAttribute('role', 'presentation')
    expect(screen.getByTestId('list')).toHaveAttribute('role', 'listbox')
    expect(screen.getByTestId('status')).toHaveAttribute('role', 'status')
  })

  it('writes aria-selected on the highlighted item only and applies the function forms of className and styleFn', async () => {
    class Host extends Base {}
    Component({ imports: [Spotlight], template: palette('defaultOpen') })(Host)
    const { user } = await render(Host)
    await waitFor(() => expect(activeOption()).toHaveTextContent('Go to Dashboard'))
    const [first, second] = options()
    expect(first).toHaveAttribute('aria-selected', 'true')
    expect(first).toHaveClass('item-on')
    expect(first.style.getPropertyValue('--on')).toBe('yes')
    expect(second).not.toHaveAttribute('aria-selected')
    expect(second).toHaveClass('item-off')
    await user.keyboard('[ArrowDown]')
    await waitFor(() => expect(activeOption()).toHaveTextContent('Go to Projects'))
    expect(options()[1]).toHaveAttribute('aria-selected', 'true')
    expect(options()[0]).not.toHaveAttribute('aria-selected')
  })

  it('filters while typing, highlights the first match and shows Empty only without a match', async () => {
    class Host extends Base {}
    Component({ imports: [Spotlight], template: palette() })(Host)
    const { user } = await render(Host)
    await open(user)
    expect(screen.getByTestId('empty')).toBeEmptyDOMElement()
    await user.keyboard('invite')
    await waitFor(() => expect(options()).toHaveLength(1))
    expect(input()).toHaveValue('invite')
    await waitFor(() => expect(activeOption()).toHaveTextContent('Invite teammate'))
    await user.keyboard('zzz')
    await waitFor(() => expect(options()).toHaveLength(0))
    expect(screen.getByTestId('empty')).toHaveTextContent('No commands match.')
  })

  it('runs the item, closes with item-press, keeps open with closeOnClick false and starts empty again', async () => {
    const onOpenChange = vi.fn()
    class Host extends Base {
      opened = (event: SpotlightOpenChangeEvent) => onOpenChange(event.open, event.details.reason)
    }
    Component({
      imports: [Spotlight],
      template: palette('(openChange)="opened($event)"'),
    })(Host)
    const { component, user } = await render(Host)
    await open(user)
    await user.keyboard('inv')
    await waitFor(() => expect(options()).toHaveLength(1))
    await user.click(options()[0]!)
    expect(component.ran).toHaveBeenCalledWith('invite')
    expect(screen.getByTestId('popup')).toBeInTheDocument()
    expect(input()).toHaveValue('inv')
    await user.clear(input())
    await waitFor(() => expect(options()).toHaveLength(4))
    await user.keyboard('[ArrowDown]')
    await user.keyboard('[Enter]')
    expect(component.ran).toHaveBeenLastCalledWith('go-projects')
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(onOpenChange).toHaveBeenLastCalledWith(false, 'item-press')
    await open(user)
    expect(input()).toHaveValue('')
  })

  it('takes a controlled value and tells each change, and clears it when the palette opens', async () => {
    const value = signal('')
    const onValue = vi.fn()
    class Host extends Base {
      value = value
      changed = (event: { value: string; details: { reason: string } }) => {
        onValue(event.value, event.details.reason)
        value.set(event.value)
      }
    }
    Component({
      imports: [Spotlight],
      template: palette('[value]="value()" (valueChange)="changed($event)"'),
    })(Host)
    const { user } = await render(Host)
    value.set('co')
    await flush()
    await open(user)
    expect(onValue).toHaveBeenLastCalledWith('', 'none')
    await waitFor(() => expect(input()).toHaveValue(''))
    await user.keyboard('copy')
    await waitFor(() => expect(options()).toHaveLength(1))
    expect(value()).toBe('copy')
    expect(onValue).toHaveBeenLastCalledWith('copy', 'input-change')
    value.set('go')
    await waitFor(() => expect(input()).toHaveValue('go'))
    await waitFor(() => expect(options()).toHaveLength(2))
  })

  it('renders the Status children once the query has held for delay', async () => {
    class Host extends Base {}
    Component({
      imports: [Spotlight],
      template: palette('', '', 'delay="30"'),
    })(Host)
    const { user } = await render(Host)
    await open(user)
    expect(screen.getByTestId('status')).toBeEmptyDOMElement()
    await user.keyboard('go')
    expect(screen.getByTestId('status')).toBeEmptyDOMElement()
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('Results'))
    await user.keyboard('zzz')
    await waitFor(() => expect(screen.getByTestId('status')).toBeEmptyDOMElement())
  })

  it('opens and closes by a handle and by actionsRef, and cancels a close', async () => {
    const handle = createSpotlightHandle()
    const actions: { current: { close(): void; unmount(): void } | null } = { current: null }
    const cancel = signal(false)
    class Host extends Base {
      handle = handle
      actions = actions
      opened = (event: SpotlightOpenChangeEvent) => {
        if (!event.open && cancel()) event.details.cancel()
      }
    }
    Component({
      imports: [Spotlight],
      template: palette('[handle]="handle" [actionsRef]="actions" (openChange)="opened($event)"'),
    })(Host)
    await render(Host)
    expect(handle.isOpen).toBe(false)
    handle.open(null)
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveAttribute('data-open'))
    expect(handle.isOpen).toBe(true)
    cancel.set(true)
    actions.current?.close()
    await flush()
    expect(screen.getByTestId('popup')).toHaveAttribute('data-open')
    cancel.set(false)
    handle.close()
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(handle.isOpen).toBe(false)
  })

  it('opens and closes by the hotkey and writes it on the Trigger', async () => {
    class Host extends Base {}
    Component({ imports: [Spotlight], template: palette('hotkey="Mod+K"') })(Host)
    const { user } = await render(Host)
    await waitFor(() => expect(trigger()).toHaveAttribute('aria-keyshortcuts'))
    await user.keyboard('{Control>}k{/Control}')
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveAttribute('data-open'))
    await user.keyboard('{Control>}k{/Control}')
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('throws outside the Root and in a Trigger with neither a Root nor a handle, not outside the Portal', async () => {
    @Component({
      imports: [Spotlight],
      template: `<ng-template hamurSpotlightPortal><div hamurSpotlightPopup></div></ng-template>
        <div hamurSpotlightClose></div>`,
    })
    class Outside extends Base {}
    await expect(render(Outside)).rejects.toThrow('Base UI: SpotlightRootContext is missing.')
    @Component({
      imports: [Spotlight],
      template: `<ng-container hamurSpotlightRoot><div hamurSpotlightPopup></div></ng-container>`,
    })
    class Bare extends Base {}
    // Decision 91: a Popup without its Portal renders in place.
    await expect(render(Bare)).resolves.toBeDefined()
    @Component({
      imports: [Spotlight],
      template: `<button hamurSpotlightTrigger></button>`,
    })
    class Lone extends Base {}
    await expect(render(Lone)).rejects.toThrow(/Trigger> must be/)
  })

  it('throws Spotlight’s error for a Collection outside the Popup', async () => {
    @Component({
      imports: [Spotlight],
      template: `<ng-template hamurSpotlightCollection let-command>{{ command }}</ng-template>`,
    })
    class LoneCollection extends Base {}
    await expect(render(LoneCollection)).rejects.toThrow(
      'Base UI: SpotlightRootContext is missing. ' +
        'Spotlight parts must be placed within <Spotlight.Root>.',
    )
  })
})
