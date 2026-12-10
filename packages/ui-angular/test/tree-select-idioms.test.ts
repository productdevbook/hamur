import { Component, signal, viewChild } from '@angular/core'
import { reset } from '@hamur/ui-utils/warn'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { TreeSelect } from '../src/tree-select'
import { flush, render, screen, waitFor, withState } from './helpers'

const ITEMS = `
  <div hamurTreeSelectItem value="src" data-testid="src">
    <div hamurTreeSelectItemContent data-testid="src-content">
      <span hamurTreeSelectItemToggle data-testid="src-toggle"></span>
      <span hamurTreeSelectItemIndicator keepMounted data-testid="src-indicator"></span>
      <span hamurTreeSelectItemText>src</span>
    </div>
    <div hamurTreeSelectGroup data-testid="src-group">
      <div hamurTreeSelectItem value="index" data-testid="index">
        <div hamurTreeSelectItemContent><span hamurTreeSelectItemText>index</span></div>
      </div>
    </div>
  </div>
  <div hamurTreeSelectItem value="docs" data-testid="docs">
    <div hamurTreeSelectItemContent><span hamurTreeSelectItemText>docs</span></div>
  </div>
  <div hamurTreeSelectItem value="readme" data-testid="readme">
    <div hamurTreeSelectItemContent><span hamurTreeSelectItemText>readme</span></div>
  </div>`

const popup = (extra = '', inner = '') => `
  <ng-template hamurTreeSelectPortal>
    <div hamurTreeSelectBackdrop data-testid="backdrop"></div>
    <div hamurTreeSelectPositioner data-testid="positioner">
      <div hamurTreeSelectPopup data-testid="popup" ${extra}>
        <div hamurTreeSelectArrow data-testid="arrow"></div>
        ${inner}
        <div hamurTreeSelectTree aria-label="Folders" data-testid="tree">${ITEMS}</div>
        <div hamurTreeSelectEmpty data-testid="empty">No results</div>
        <div hamurTreeSelectStatus data-testid="status"></div>
      </div>
    </div>
  </ng-template>`

const select = (
  attrs = '',
  inner = '',
  trigger = '',
  value = '',
) => `<ng-container hamurTreeSelectRoot ${attrs} #root="hamurTreeSelectRoot">
  <button hamurTreeSelectTrigger data-testid="trigger" ${trigger}>
    <span hamurTreeSelectValue placeholder="Choose" data-testid="value" ${value}></span>
    <span hamurTreeSelectIcon data-testid="icon"></span>
  </button>
  <button hamurTreeSelectClear data-testid="clear"></button>
  ${popup('', inner)}
</ng-container>`

class Data {
  readonly items = ['src', 'docs', 'readme']
  readonly children = (value: string) => (value === 'src' ? ['index'] : undefined)
  readonly label = (value: string) => value
}
const DATA = '[items]="items" [getItemChildren]="children" [itemToStringLabel]="label"'

const visible = () =>
  screen.queryAllByRole('treeitem').map((element) => element.getAttribute('data-testid'))

const hidden = (name: string) => document.querySelector<HTMLInputElement>(`input[name="${name}"]`)
const wait = () =>
  new Promise((resolve) => {
    setTimeout(resolve, 10)
  })

describe('TreeSelect idioms', () => {
  let warn: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    reset()
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    warn.mockRestore()
  })

  const trigger = () => screen.getByTestId('trigger')

  it('exposes the Root and the tree parts through exportAs', async () => {
    @Component({
      imports: [TreeSelect],
      template: `<ng-container hamurTreeSelectRoot #root="hamurTreeSelectRoot" multiple defaultOpen>
        <button hamurTreeSelectTrigger aria-label="Folder">Open</button>
        <ng-template hamurTreeSelectPortal>
          <div hamurTreeSelectPositioner>
            <div hamurTreeSelectPopup>
              <div hamurTreeSelectTree #tree="hamurTreeSelectTree" aria-label="Folders">
                <div hamurTreeSelectItem #item="hamurTreeSelectItem" value="src" data-testid="src">
                  <div hamurTreeSelectItemContent #content="hamurTreeSelectItemContent">
                    <span hamurTreeSelectItemToggle #toggle="hamurTreeSelectItemToggle"></span>
                    <span
                      hamurTreeSelectItemIndicator
                      #indicator="hamurTreeSelectItemIndicator"
                      keepMounted
                    ></span>
                    <span hamurTreeSelectItemText>src</span>
                  </div>
                </div>
              </div>
              <div hamurTreeSelectEmpty #empty="hamurTreeSelectEmpty">none</div>
              <output data-testid="out"
                >{{ tree.state().multiple }}|{{ item.state().selected }}|{{
                  indicator.state().selected
                }}</output
              >
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {
      root = viewChild.required<any>('root')
    }
    const { user, component } = await render(Host)
    expect(component.root().store).toBeDefined()
    await waitFor(() => expect(screen.getByTestId('out').textContent).toBe('true|false|false'))
    await user.click(screen.getByTestId('src'))
    await flush()
    expect(screen.getByTestId('out').textContent).toBe('true|true|true')
  })

  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    @Component({
      imports: [TreeSelect],
      template: `<ng-container hamurTreeSelectRoot defaultOpen>
          <button
            hamurTreeSelectTrigger
            class="t1"
            [class.t2]="true"
            [style.color]="color()"
            data-extra="trigger"
            [attr.data-bound]="color()"
            data-testid="trigger"
          >
            <span
              hamurTreeSelectValue
              placeholder="Pick"
              class="v1"
              data-extra="value"
              [style.color]="color()"
              data-testid="value"
            ></span>
            <span hamurTreeSelectIcon class="i1" data-extra="icon" data-testid="icon"></span>
          </button>
          <button hamurTreeSelectClear class="c1" data-extra="clear" data-testid="clear"></button>
          <ng-template hamurTreeSelectPortal>
            <div
              hamurTreeSelectBackdrop
              class="b1"
              data-extra="backdrop"
              data-testid="backdrop"
            ></div>
            <div
              hamurTreeSelectPositioner
              class="p1"
              data-extra="positioner"
              data-testid="positioner"
            >
              <div
                hamurTreeSelectPopup
                class="u1"
                [class.u2]="true"
                data-extra="popup"
                [attr.data-bound]="color()"
                data-testid="popup"
              >
                <div hamurTreeSelectArrow class="a1" data-extra="arrow" data-testid="arrow"></div>
                <input hamurTreeSelectInput class="n1" data-extra="input" data-testid="input" />
                <div
                  hamurTreeSelectTree
                  aria-label="Folders"
                  class="r1"
                  data-extra="tree"
                  [style.color]="color()"
                  data-testid="tree"
                >
                  <div hamurTreeSelectItem value="a" class="m1" data-extra="item" data-testid="a">
                    <div hamurTreeSelectItemContent class="k1" data-testid="a-content">
                      <span hamurTreeSelectItemText class="x1" data-testid="a-text">A</span>
                    </div>
                  </div>
                </div>
                <div
                  hamurTreeSelectStatus
                  class="s1"
                  data-extra="status"
                  data-testid="status"
                ></div>
              </div>
            </div>
          </ng-template>
        </ng-container>
        <ng-container hamurTreeSelectRoot defaultOpen [items]="[]">
          <button hamurTreeSelectTrigger aria-label="Empty"></button>
          <ng-template hamurTreeSelectPortal>
            <div hamurTreeSelectPositioner>
              <div hamurTreeSelectPopup>
                <div hamurTreeSelectTree aria-label="None"></div>
                <div
                  hamurTreeSelectEmpty
                  class="e1"
                  data-extra="empty"
                  [style.color]="color()"
                  data-testid="empty"
                >
                  none
                </div>
              </div>
            </div>
          </ng-template>
        </ng-container>`,
    })
    class Host {
      color = color
    }
    await render(Host)
    const t = trigger()
    expect(t).toHaveClass('t1', 't2')
    expect(t.style.color).toBe('red')
    expect(t).toHaveAttribute('data-extra', 'trigger')
    expect(t).toHaveAttribute('data-bound', 'red')
    expect(screen.getByTestId('value')).toHaveClass('v1')
    expect(screen.getByTestId('value')).toHaveAttribute('data-extra', 'value')
    expect(screen.getByTestId('icon')).toHaveClass('i1')
    expect(screen.getByTestId('icon')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('clear')).toHaveClass('c1')
    expect(screen.getByTestId('backdrop')).toHaveClass('b1')
    expect(screen.getByTestId('positioner')).toHaveClass('p1')
    expect(screen.getByTestId('popup')).toHaveClass('u1', 'u2')
    expect(screen.getByTestId('popup')).toHaveAttribute('data-extra', 'popup')
    expect(screen.getByTestId('arrow')).toHaveClass('a1')
    expect(screen.getByTestId('input')).toHaveClass('n1')
    expect(screen.getByTestId('input')).toHaveAttribute('data-extra', 'input')
    expect(screen.getByTestId('tree')).toHaveClass('r1')
    expect(screen.getByTestId('tree')).toHaveAttribute('data-extra', 'tree')
    expect(screen.getByTestId('a')).toHaveClass('m1')
    expect(screen.getByTestId('a')).toHaveAttribute('data-extra', 'item')
    expect(screen.getByTestId('a-content')).toHaveClass('k1')
    expect(screen.getByTestId('a-text')).toHaveClass('x1')
    expect(screen.getByTestId('status')).toHaveClass('s1')
    expect(screen.getByTestId('status')).toHaveAttribute('role', 'status')
    expect(screen.getByTestId('empty')).toHaveClass('e1')
    expect(screen.getByTestId('empty')).toHaveAttribute('data-extra', 'empty')
    color.set('blue')
    await flush()
    expect(t.style.color).toBe('blue')
    expect(t).toHaveAttribute('data-bound', 'blue')
    expect(screen.getByTestId('value').style.color).toBe('blue')
    expect(screen.getByTestId('popup')).toHaveAttribute('data-bound', 'blue')
    expect(screen.getByTestId('tree').style.color).toBe('blue')
    expect(screen.getByTestId('empty').style.color).toBe('blue')
  })

  it('takes the function forms of class and style with each part’s state', async () => {
    @Component({
      imports: [TreeSelect],
      template: `<ng-container hamurTreeSelectRoot multiple>
        <button hamurTreeSelectTrigger data-testid="trigger" aria-label="Folder">
          <span
            hamurTreeSelectValue
            placeholder="Pick"
            [className]="valueClass"
            [styleFn]="valueStyle"
            data-testid="value"
          ></span>
          <span hamurTreeSelectIcon [className]="iconClass" data-testid="icon"></span>
        </button>
        <button
          hamurTreeSelectClear
          [className]="clearClass"
          [styleFn]="clearStyle"
          data-testid="clear"
        ></button>
        <ng-template hamurTreeSelectPortal>
          <div hamurTreeSelectPositioner>
            <div hamurTreeSelectPopup>
              <input
                hamurTreeSelectInput
                [className]="inputClass"
                [styleFn]="inputStyle"
                data-testid="input"
              />
              <div
                hamurTreeSelectTree
                aria-label="Folders"
                [className]="treeClass"
                [styleFn]="treeStyle"
                data-testid="tree"
              >
                <div hamurTreeSelectItem value="a" data-testid="a">
                  <div hamurTreeSelectItemContent><span hamurTreeSelectItemText>A</span></div>
                </div>
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {
      valueClass = withState((state: { placeholder: boolean }) =>
        state.placeholder ? 'empty' : 'filled',
      )
      valueStyle = withState((state: { placeholder: boolean }) => ({
        opacity: state.placeholder ? '0.5' : '1',
      }))
      iconClass = withState((state: { open: boolean }) => (state.open ? 'icon-open' : 'icon-shut'))
      clearClass = withState((state: { disabled: boolean }) =>
        state.disabled ? 'clear-off' : 'clear-on',
      )
      clearStyle = withState((state: { disabled: boolean }) => ({
        opacity: state.disabled ? '0.2' : '1',
      }))
      inputClass = withState(
        (state: { open: boolean; disabled: boolean }) =>
          `${state.open ? 'in-open' : 'in-shut'} ${state.disabled ? 'in-off' : 'in-on'}`,
      )
      inputStyle = withState((state: { open: boolean }) => ({
        outlineWidth: state.open ? '3px' : '0',
      }))
      treeClass = withState((state: { multiple: boolean }) => (state.multiple ? 'multi' : 'single'))
      treeStyle = withState((state: { empty: boolean }) => ({ opacity: state.empty ? '0.4' : '1' }))
    }
    const { user } = await render(Host)
    expect(screen.getByTestId('value')).toHaveClass('empty')
    expect(screen.getByTestId('value')).toHaveStyle({ opacity: '0.5' })
    expect(screen.getByTestId('icon')).toHaveClass('icon-shut')
    expect(screen.getByTestId('clear')).toHaveClass('clear-on')
    await user.click(trigger())
    await flush()
    expect(screen.getByTestId('icon')).toHaveClass('icon-open')
    expect(screen.getByTestId('input')).toHaveClass('in-open', 'in-on')
    expect(screen.getByTestId('input')).toHaveStyle({ outlineWidth: '3px' })
    expect(screen.getByTestId('tree')).toHaveClass('multi')
    expect(screen.getByTestId('tree')).toHaveStyle({ opacity: '1' })
    await user.click(screen.getByTestId('a'))
    await flush()
    expect(screen.getByTestId('value')).toHaveClass('filled')
    expect(screen.getByTestId('value')).toHaveStyle({ opacity: '1' })
  })

  it('shows the placeholder, then the label, and takes a children function or template content', async () => {
    class Host {
      fn = (value: unknown) => `picked:${JSON.stringify(value)}`
    }
    Component({
      imports: [TreeSelect],
      template: `${select('[defaultValue]="[]" multiple', '', '', '[children]="fn"')}`,
    })(Host)
    const first = await render(Host)
    expect(screen.getByTestId('value').textContent).toBe('picked:[]')
    first.unmount()
    document.body.innerHTML = ''

    @Component({
      imports: [TreeSelect],
      template: `<ng-container hamurTreeSelectRoot>
        <button hamurTreeSelectTrigger aria-label="Folder">
          <span hamurTreeSelectValue placeholder="Pick" data-testid="value">own</span>
        </button>
      </ng-container>`,
    })
    class Own {}
    const second = await render(Own)
    expect(screen.getByTestId('value').textContent).toBe('own')
    second.unmount()
    document.body.innerHTML = ''

    class Plain {}
    Component({ imports: [TreeSelect], template: select() })(Plain)
    const third = await render(Plain)
    expect(screen.getByTestId('value').textContent).toBe('Choose')
    expect(screen.getByTestId('value')).toHaveAttribute('data-placeholder')
    expect(screen.getByTestId('icon').textContent).toBe('▼')
    await third.user.click(trigger())
    await flush()
    await third.user.click(screen.getByTestId('docs'))
    await flush()
    expect(screen.getByTestId('value').textContent).toBe('docs')
    expect(screen.getByTestId('value')).not.toHaveAttribute('data-placeholder')
  })

  it('marks the Trigger and reports openChange with its reasons', async () => {
    const complete = vi.fn()
    class Host {
      opens: any[] = []
      complete = complete
    }
    Component({
      imports: [TreeSelect],
      template: select(
        '(openChange)="opens.push($event)" (openChangeComplete)="complete($event)" name="f"',
      ),
    })(Host)
    const { user, component } = await render(Host)
    expect(trigger()).toHaveAttribute('role', 'combobox')
    expect(trigger()).toHaveAttribute('aria-haspopup', 'tree')
    expect(trigger()).toHaveAttribute('aria-expanded', 'false')
    expect(trigger()).not.toHaveAttribute('aria-controls')
    await user.click(trigger())
    await flush()
    expect(trigger()).toHaveAttribute('aria-expanded', 'true')
    expect(trigger()).toHaveAttribute('data-popup-open')
    expect(trigger()).toHaveAttribute('aria-controls', screen.getByTestId('tree').id)
    expect(component.opens[0].open).toBe(true)
    expect(component.opens[0].details.reason).toBe('trigger-press')
    expect(screen.getByTestId('icon')).toHaveAttribute('data-popup-open')
    await user.click(screen.getByTestId('docs'))
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(component.opens.at(-1).open).toBe(false)
    expect(component.opens.at(-1).details.reason).toBe('item-press')
    expect(complete).toHaveBeenCalledWith(false)
    expect(trigger()).toHaveFocus()
  })

  it('opens with Down and Up on the Trigger, and with defaultOpen or a controlled open', async () => {
    class Keys {
      opens: any[] = []
    }
    Component({ imports: [TreeSelect], template: select('(openChange)="opens.push($event)"') })(
      Keys,
    )
    const first = await render(Keys)
    trigger().focus()
    await first.user.keyboard('{ArrowDown}')
    await flush()
    expect(first.component.opens[0].details.reason).toBe('trigger-press')
    expect(trigger()).toHaveAttribute('aria-expanded', 'true')
    first.unmount()
    document.body.innerHTML = ''

    class Default {}
    Component({ imports: [TreeSelect], template: select('defaultOpen') })(Default)
    const second = await render(Default)
    expect(screen.getByTestId('popup')).toBeInTheDocument()
    second.unmount()
    document.body.innerHTML = ''

    const open = signal(false)
    class Controlled {
      open = open
      seen: boolean[] = []
    }
    Component({
      imports: [TreeSelect],
      template: select('[open]="open()" (openChange)="seen.push($event.open)"'),
    })(Controlled)
    const third = await render(Controlled)
    await third.user.click(trigger())
    await flush()
    expect(third.component.seen).toEqual([true])
    expect(screen.queryByTestId('popup')).toBe(null)
    open.set(true)
    await flush()
    expect(screen.getByTestId('popup')).toBeInTheDocument()
  })

  it('reports valueChange with its reasons, keeps the value on cancel and takes a controlled value', async () => {
    class Host {
      seen: any[] = []
      refuse = true
    }
    Component({
      imports: [TreeSelect],
      template: select(
        '(valueChange)="seen.push([$event.value, $event.details.reason]); refuse && $event.details.cancel()"',
      ),
    })(Host)
    const { user, component } = await render(Host)
    await user.click(trigger())
    await flush()
    await user.click(screen.getByTestId('docs'))
    await flush()
    expect(component.seen).toEqual([['docs', 'item-press']])
    expect(screen.getByTestId('value').textContent).toBe('Choose')
    component.refuse = false
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    await user.click(trigger())
    await flush()
    await user.click(screen.getByTestId('readme'))
    await flush()
    expect(component.seen.at(-1)).toEqual(['readme', 'item-press'])
    await waitFor(() => expect(screen.getByTestId('value').textContent).toBe('readme'))
    await user.click(screen.getByTestId('clear'))
    await flush()
    expect(component.seen.at(-1)).toEqual([null, 'clear-press'])
    expect(screen.getByTestId('value').textContent).toBe('Choose')

    const value = signal<unknown>('docs')
    class Controlled {
      value = value
    }
    Component({ imports: [TreeSelect], template: select('[value]="value()"') })(Controlled)
    document.body.innerHTML = ''
    await render(Controlled)
    expect(screen.getByTestId('value').textContent).toBe('docs')
    value.set('readme')
    await flush()
    expect(screen.getByTestId('value').textContent).toBe('readme')
  })

  it('keeps the popup open in multiple, joins the labels and empties with Clear', async () => {
    class Host {
      seen: any[] = []
    }
    Component({
      imports: [TreeSelect],
      template: select('multiple name="f" (valueChange)="seen.push($event.value)"'),
    })(Host)
    const { user, component } = await render(Host)
    await user.click(trigger())
    await flush()
    await user.click(screen.getByTestId('docs'))
    await user.click(screen.getByTestId('readme'))
    await flush()
    expect(screen.getByTestId('popup')).toBeInTheDocument()
    expect(component.seen.at(-1)).toEqual(['docs', 'readme'])
    expect(screen.getByTestId('value').textContent).toBe('docs, readme')
    expect(
      Array.from(document.querySelectorAll<HTMLInputElement>('input[type="hidden"][name="f"]')).map(
        (input) => input.value,
      ),
    ).toEqual(['docs', 'readme'])
    await user.click(screen.getByTestId('clear'))
    await flush()
    expect(component.seen.at(-1)).toEqual([])
    expect(screen.getByTestId('value').textContent).toBe('Choose')
  })

  it('filters with the Input, reports inputValueChange and clears it with Escape', async () => {
    class Host extends Data {
      texts: any[] = []
    }
    Component({
      imports: [TreeSelect],
      template: select(
        `${DATA} (inputValueChange)="texts.push([$event.value, $event.details.reason])"`,
        '<input hamurTreeSelectInput aria-label="Filter" data-testid="input" />',
      ),
    })(Host)
    const { user, component } = await render(Host)
    await user.click(trigger())
    await flush()
    const input = screen.getByTestId('input')
    expect(input).toHaveAttribute('aria-autocomplete', 'list')
    expect(input).toHaveAttribute('aria-controls', screen.getByTestId('tree').id)
    expect(input).toHaveAttribute('data-open')
    await user.type(input, 'rea')
    await flush()
    expect(component.texts.at(-1)).toEqual(['rea', 'input-change'])
    expect(visible()).toEqual(['readme'])
    await user.keyboard('x')
    await flush()
    expect(visible()).toEqual([])
    await user.keyboard('{Escape}')
    await flush()
    expect(component.texts.at(-1)).toEqual(['', 'input-clear'])
    expect(screen.getByTestId('popup')).toBeInTheDocument()
    expect(visible()).toEqual(['src', 'docs', 'readme'])
  })

  it('takes a controlled inputValue, defaultInputValue and a null filter', async () => {
    class Default extends Data {}
    Component({
      imports: [TreeSelect],
      template: select(
        `${DATA} defaultOpen defaultInputValue="doc"`,
        '<input hamurTreeSelectInput aria-label="Filter" data-testid="input" />',
      ),
    })(Default)
    const first = await render(Default)
    expect((screen.getByTestId('input') as HTMLInputElement).value).toBe('doc')
    expect(visible()).toEqual(['docs'])
    first.unmount()
    document.body.innerHTML = ''

    class NoFilter extends Data {}
    Component({
      imports: [TreeSelect],
      template: select(
        `${DATA} defaultOpen [filter]="null" inputValue="zzz"`,
        '<input hamurTreeSelectInput aria-label="Filter" data-testid="input" />',
      ),
    })(NoFilter)
    await render(NoFilter)
    expect((screen.getByTestId('input') as HTMLInputElement).value).toBe('zzz')
    expect(visible()).toEqual(['src', 'docs', 'readme'])
  })

  it('reports expandedChange and highlightChange', async () => {
    class Host {
      expands: any[] = []
      highlights: any[] = []
      errors: any[] = []
    }
    Component({
      imports: [TreeSelect],
      template: select(
        'defaultOpen (expandedChange)="expands.push([$event.value, $event.details.reason])" (highlightChange)="highlights.push($event)" (loadChildrenError)="errors.push($event)" (itemHighlighted)="errors.push($event)"',
      ),
    })(Host)
    const { user, component } = await render(Host)
    screen.getByTestId('src').focus()
    await user.keyboard('{ArrowRight}')
    await flush()
    expect(component.expands.at(-1)[0]).toEqual(['src'])
    expect(component.expands.at(-1)[1]).toBe('keyboard')
    expect(component.highlights.length).toBeGreaterThan(0)
  })

  it('writes the hidden inputs with name, form, required and the inputRef, after the Root', async () => {
    class Host {
      ref = { current: null as HTMLInputElement | null }
    }
    Component({
      imports: [TreeSelect],
      template: `<div data-testid="wrap">
        ${select('name="f" form="form-1" required [defaultValue]="\'docs\'" [inputRef]="ref"')}
      </div>`,
    })(Host)
    const { component } = await render(Host)
    const input = hidden('f')!
    expect(input).toHaveAttribute('form', 'form-1')
    expect(input).toHaveAttribute('required')
    expect(input).toHaveAttribute('tabindex', '-1')
    expect(input).toHaveAttribute('aria-hidden', 'true')
    expect(input.value).toBe('docs')
    expect(component.ref.current).toBe(input)
    expect(trigger().parentElement!.contains(input)).toBe(true)
  })

  it('does not open or change when disabled, and a read-only picker opens but keeps its value', async () => {
    class Disabled {
      opens: boolean[] = []
    }
    Component({
      imports: [TreeSelect],
      template: select(
        '[disabled]="true" (openChange)="opens.push($event.open)" [defaultValue]="\'docs\'"',
      ),
    })(Disabled)
    const first = await render(Disabled)
    expect(trigger()).toBeDisabled()
    expect(screen.getByTestId('clear')).toHaveAttribute('data-disabled')
    await first.user.click(trigger())
    await flush()
    expect(first.component.opens).toHaveLength(0)
    expect(screen.queryByTestId('popup')).toBe(null)
    first.unmount()
    document.body.innerHTML = ''

    class ReadOnly {
      seen: unknown[] = []
    }
    Component({
      imports: [TreeSelect],
      template: select(
        'readOnly [defaultValue]="\'docs\'" (valueChange)="seen.push($event.value)"',
      ),
    })(ReadOnly)
    const second = await render(ReadOnly)
    expect(trigger()).toHaveAttribute('aria-readonly', 'true')
    expect(screen.getByTestId('clear')).toHaveAttribute('data-disabled')
    await second.user.click(screen.getByTestId('clear'))
    await flush()
    expect(second.component.seen).toHaveLength(0)
    expect(screen.getByTestId('value').textContent).toBe('docs')
  })

  it('names the Trigger by the Field label, registers with the Field and submits in a Form', async () => {
    class Host {}
    Component({
      imports: [TreeSelect, Field, Form],
      template: `<form hamurForm data-testid="form">
        <div hamurFieldRoot name="folder" data-testid="field">
          <label hamurFieldLabel>Folder</label>
          ${select('required [defaultValue]="\'docs\'"')}
        </div>
      </form>`,
    })(Host)
    const { user } = await render(Host)
    expect(trigger()).toHaveAccessibleName('Folder')
    expect(screen.getByTestId('field')).toHaveAttribute('data-filled')
    expect(screen.getByTestId('field')).not.toHaveAttribute('data-dirty')
    await user.click(trigger())
    await flush()
    expect(screen.getByTestId('tree')).toHaveAccessibleName('Folder')
    await user.click(screen.getByTestId('readme'))
    await flush()
    expect(screen.getByTestId('field')).toHaveAttribute('data-dirty')
    const form = screen.getByTestId('form') as HTMLFormElement
    expect(Array.from(new FormData(form).entries())).toContainEqual(['folder', 'readme'])
    form.reset()
    await flush()
    await wait()
    await flush()
    expect(hidden('folder')!.value).toBe('docs')
  })

  it('throws outside its Root with the message it had', async () => {
    @Component({ imports: [TreeSelect], template: `<button hamurTreeSelectTrigger></button>` })
    class Outside {}
    await expect(render(Outside)).rejects.toThrow(/TreeSelectRootContext is missing/)
  })
})
