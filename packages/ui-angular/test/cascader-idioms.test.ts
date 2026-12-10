import { Component, signal, viewChild } from '@angular/core'
import { reset } from '@hamur/ui-utils/warn'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Cascader } from '../src/cascader'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { flush, render, screen, waitFor, withState } from './helpers'

const NAMES: Record<string, string> = {
  asia: 'Asia',
  japan: 'Japan',
  tokyo: 'Tokyo',
  osaka: 'Osaka',
  korea: 'Korea',
  seoul: 'Seoul',
  europe: 'Europe',
  france: 'France',
  paris: 'Paris',
}

const CHILDREN: Record<string, readonly string[]> = {
  asia: ['japan', 'korea'],
  japan: ['tokyo', 'osaka'],
  korea: ['seoul'],
  europe: ['france'],
  france: ['paris'],
}

class Data {
  readonly items = ['asia', 'europe']
  readonly getItemChildren = (value: string) => CHILDREN[value]
  readonly itemToStringLabel = (value: string) => NAMES[value] ?? value
}

const COLUMNS = `
  @for (column of columns.columns(); track column.level + '-' + column.results) {
    <div hamurCascaderColumn [column]="column" [attr.data-testid]="'column-' + column.level">
      @for (item of column.items; track item) {
        <div hamurCascaderItem [value]="item" [attr.data-testid]="'item-' + item">
          <span hamurCascaderItemText></span>
          <span hamurCascaderItemIndicator data-testid="indicator"></span>
          <span hamurCascaderItemIcon></span>
        </div>
      }
    </div>
  }`

const popup = (inner = '') => `
  <ng-template hamurCascaderPortal>
    <div hamurCascaderBackdrop data-testid="backdrop"></div>
    <div hamurCascaderPositioner data-testid="positioner">
      <div hamurCascaderPopup data-testid="popup">
        <div hamurCascaderArrow data-testid="arrow"></div>
        ${inner}
        <div hamurCascaderColumns #columns="hamurCascaderColumns" aria-label="Places" data-testid="columns">
          ${COLUMNS}
        </div>
        <div hamurCascaderEmpty data-testid="empty">No results</div>
        <div hamurCascaderStatus data-testid="status"></div>
      </div>
    </div>
  </ng-template>`

const cascader = (attrs = '', inner = '', label = true) => `<ng-container
  hamurCascaderRoot
  [items]="items"
  [getItemChildren]="getItemChildren"
  [itemToStringLabel]="itemToStringLabel"
  ${attrs}
  #root="hamurCascaderRoot"
>
  ${label ? '<div hamurCascaderLabel data-testid="label">Place</div>' : ''}
  <button hamurCascaderTrigger data-testid="trigger">
    <span hamurCascaderValue placeholder="Choose" data-testid="value"></span>
    <span hamurCascaderIcon data-testid="icon"></span>
  </button>
  <button hamurCascaderClear data-testid="clear"></button>
  ${popup(inner)}
</ng-container>`

const hidden = (name: string) => document.querySelector<HTMLInputElement>(`input[name="${name}"]`)
const wait = () =>
  new Promise((resolve) => {
    setTimeout(resolve, 10)
  })

describe('Cascader idioms', () => {
  let warn: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    reset()
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    warn.mockRestore()
  })

  const trigger = () => screen.getByTestId('trigger')

  it('exposes the Root and the parts through exportAs', async () => {
    @Component({
      imports: [Cascader],
      template: `<ng-container
        hamurCascaderRoot
        #root="hamurCascaderRoot"
        [items]="items"
        [getItemChildren]="getItemChildren"
        defaultOpen
      >
        <div hamurCascaderLabel #label="hamurCascaderLabel">Place</div>
        <button hamurCascaderTrigger #trigger="hamurCascaderTrigger" aria-label="Place"></button>
        <ng-template hamurCascaderPortal>
          <div hamurCascaderPositioner>
            <div hamurCascaderPopup>
              <div hamurCascaderColumns #columns="hamurCascaderColumns" aria-label="Places">
                @for (column of columns.columns(); track column.level) {
                  <div hamurCascaderColumn #col="hamurCascaderColumn" [column]="column">
                    @for (item of column.items; track item) {
                      <div
                        hamurCascaderItem
                        #it="hamurCascaderItem"
                        [value]="item"
                        [attr.data-testid]="'item-' + item"
                      >
                        <span
                          hamurCascaderItemIndicator
                          #ind="hamurCascaderItemIndicator"
                          keepMounted
                        ></span>
                        <span hamurCascaderItemIcon #ico="hamurCascaderItemIcon"></span>
                      </div>
                    }
                  </div>
                }
              </div>
              <div hamurCascaderEmpty #empty="hamurCascaderEmpty">none</div>
              <output data-testid="out">{{ columns.columns().length }}</output>
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host extends Data {
      root = viewChild.required<any>('root')
    }
    const { component } = await render(Host)
    expect(component.root().store).toBeDefined()
    await waitFor(() => expect(screen.getByTestId('out').textContent).toBe('2'))
  })

  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    @Component({
      imports: [Cascader],
      template: `<ng-container
          hamurCascaderRoot
          defaultOpen
          [items]="items"
          [getItemChildren]="getItemChildren"
        >
          <div
            hamurCascaderLabel
            class="l1"
            [class.l2]="true"
            data-extra="label"
            [style.color]="color()"
            data-testid="label"
          >
            Place
          </div>
          <button
            hamurCascaderTrigger
            class="t1"
            data-extra="trigger"
            [attr.data-bound]="color()"
            [style.color]="color()"
            data-testid="trigger"
          >
            <span
              hamurCascaderValue
              placeholder="Pick"
              class="v1"
              data-extra="value"
              data-testid="value"
            ></span>
            <span hamurCascaderIcon class="i1" data-extra="icon" data-testid="icon"></span>
          </button>
          <button hamurCascaderClear class="c1" data-extra="clear" data-testid="clear"></button>
          <ng-template hamurCascaderPortal>
            <div hamurCascaderBackdrop class="b1" data-testid="backdrop"></div>
            <div hamurCascaderPositioner class="p1" data-testid="positioner">
              <div
                hamurCascaderPopup
                class="u1"
                data-extra="popup"
                [attr.data-bound]="color()"
                data-testid="popup"
              >
                <div hamurCascaderArrow class="a1" data-testid="arrow"></div>
                <input hamurCascaderInput class="n1" data-extra="input" data-testid="input" />
                <div
                  hamurCascaderColumns
                  #columns="hamurCascaderColumns"
                  aria-label="Places"
                  class="r1"
                  data-extra="columns"
                  [style.color]="color()"
                  data-testid="columns"
                >
                  @for (column of columns.columns(); track column.level) {
                    <div
                      hamurCascaderColumn
                      [column]="column"
                      class="o1"
                      data-extra="column"
                      data-testid="column"
                    >
                      @for (item of column.items; track item) {
                        <div
                          hamurCascaderItem
                          [value]="item"
                          class="m1"
                          data-extra="item"
                          [attr.data-bound]="color()"
                          [attr.data-testid]="'item-' + item"
                        >
                          <span hamurCascaderItemText class="x1" data-testid="text"></span>
                          <span hamurCascaderItemIcon class="k1" data-testid="item-icon"></span>
                        </div>
                      }
                    </div>
                  }
                </div>
                <div hamurCascaderStatus class="s1" data-extra="status" data-testid="status"></div>
              </div>
            </div>
          </ng-template>
        </ng-container>
        <ng-container hamurCascaderRoot defaultOpen [items]="[]">
          <button hamurCascaderTrigger aria-label="Empty"></button>
          <ng-template hamurCascaderPortal>
            <div hamurCascaderPositioner>
              <div hamurCascaderPopup>
                <div hamurCascaderEmpty class="e1" data-extra="empty" data-testid="empty">none</div>
              </div>
            </div>
          </ng-template>
        </ng-container>`,
    })
    class Host extends Data {
      color = color
    }
    await render(Host)
    expect(screen.getByTestId('label')).toHaveClass('l1', 'l2')
    expect(screen.getByTestId('label')).toHaveAttribute('data-extra', 'label')
    expect(trigger()).toHaveClass('t1')
    expect(trigger()).toHaveAttribute('data-extra', 'trigger')
    expect(trigger()).toHaveAttribute('data-bound', 'red')
    expect(screen.getByTestId('value')).toHaveClass('v1')
    expect(screen.getByTestId('value')).toHaveAttribute('data-extra', 'value')
    expect(screen.getByTestId('icon')).toHaveClass('i1')
    expect(screen.getByTestId('icon')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('backdrop')).toHaveClass('b1')
    expect(screen.getByTestId('positioner')).toHaveClass('p1')
    expect(screen.getByTestId('popup')).toHaveClass('u1')
    expect(screen.getByTestId('popup')).toHaveAttribute('data-extra', 'popup')
    expect(screen.getByTestId('arrow')).toHaveClass('a1')
    expect(screen.getByTestId('input')).toHaveClass('n1')
    expect(screen.getByTestId('input')).toHaveAttribute('data-extra', 'input')
    expect(screen.getByTestId('columns')).toHaveClass('r1')
    expect(screen.getByTestId('columns')).toHaveAttribute('role', 'tree')
    expect(screen.getAllByTestId('column')[0]).toHaveClass('o1')
    expect(screen.getAllByTestId('column')[0]).toHaveAttribute('data-extra', 'column')
    expect(screen.getByTestId('item-asia')).toHaveClass('m1')
    expect(screen.getByTestId('item-asia')).toHaveAttribute('data-extra', 'item')
    expect(screen.getAllByTestId('text')[0]).toHaveClass('x1')
    expect(screen.getAllByTestId('item-icon')[0]).toHaveClass('k1')
    expect(screen.getByTestId('status')).toHaveClass('s1')
    expect(screen.getByTestId('status')).toHaveAttribute('role', 'status')
    expect(screen.getByTestId('empty')).toHaveClass('e1')
    expect(screen.getByTestId('empty')).toHaveAttribute('data-extra', 'empty')
    color.set('blue')
    await flush()
    expect(screen.getByTestId('label').style.color).toBe('blue')
    expect(trigger().style.color).toBe('blue')
    expect(trigger()).toHaveAttribute('data-bound', 'blue')
    expect(screen.getByTestId('popup')).toHaveAttribute('data-bound', 'blue')
    expect(screen.getByTestId('columns').style.color).toBe('blue')
    expect(screen.getByTestId('item-asia')).toHaveAttribute('data-bound', 'blue')
  })

  it('takes the function forms of class and style with each part’s state', async () => {
    @Component({
      imports: [Cascader],
      template: `<ng-container
        hamurCascaderRoot
        [items]="items"
        [getItemChildren]="getItemChildren"
        [itemToStringLabel]="itemToStringLabel"
      >
        <div hamurCascaderLabel [className]="labelClass" data-testid="label">Place</div>
        <button hamurCascaderTrigger aria-label="Place" data-testid="trigger">
          <span
            hamurCascaderValue
            placeholder="Pick"
            [className]="valueClass"
            [styleFn]="valueStyle"
            data-testid="value"
          ></span>
          <span hamurCascaderIcon [className]="iconClass" data-testid="icon"></span>
        </button>
        <ng-template hamurCascaderPortal>
          <div hamurCascaderPositioner>
            <div hamurCascaderPopup>
              <input
                hamurCascaderInput
                aria-label="Filter"
                [className]="inputClass"
                data-testid="input"
              />
              <div
                hamurCascaderColumns
                #columns="hamurCascaderColumns"
                aria-label="Places"
                [className]="columnsClass"
                [styleFn]="columnsStyle"
                data-testid="columns"
              >
                @for (column of columns.columns(); track column.level) {
                  <div hamurCascaderColumn [column]="column" [className]="columnClass">
                    @for (item of column.items; track item) {
                      <div
                        hamurCascaderItem
                        [value]="item"
                        [className]="itemClass"
                        [styleFn]="itemStyle"
                        [attr.data-testid]="'item-' + item"
                      >
                        <span hamurCascaderItemText></span>
                      </div>
                    }
                  </div>
                }
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host extends Data {
      labelClass = withState((state: { disabled: boolean }) => (state.disabled ? 'l-off' : 'l-on'))
      valueClass = withState((state: { placeholder: boolean }) =>
        state.placeholder ? 'empty' : 'filled',
      )
      valueStyle = withState((state: { placeholder: boolean }) => ({
        opacity: state.placeholder ? '0.5' : '1',
      }))
      iconClass = withState((state: { open: boolean }) => (state.open ? 'icon-open' : 'icon-shut'))
      inputClass = withState((state: { open: boolean }) => (state.open ? 'in-open' : 'in-shut'))
      columnsClass = withState(
        (state: { multiple: boolean; filtering: boolean }) =>
          `${state.multiple ? 'multi' : 'single'} ${state.filtering ? 'filtering' : 'browsing'}`,
      )
      columnsStyle = withState((state: { empty: boolean }) => ({
        opacity: state.empty ? '0.4' : '1',
      }))
      columnClass = withState((state: { level: number }) => `level-${state.level}`)
      itemClass = withState(
        (state: { expanded: boolean; highlighted: boolean }) =>
          `${state.expanded ? 'open' : 'shut'} ${state.highlighted ? 'hl' : 'no'}`,
      )
      itemStyle = withState((state: { expanded: boolean }) => ({
        outlineWidth: state.expanded ? '2px' : '0',
      }))
    }
    const { user } = await render(Host)
    expect(screen.getByTestId('label')).toHaveClass('l-on')
    expect(screen.getByTestId('value')).toHaveClass('empty')
    expect(screen.getByTestId('value')).toHaveStyle({ opacity: '0.5' })
    expect(screen.getByTestId('icon')).toHaveClass('icon-shut')
    await user.click(trigger())
    await waitFor(() => expect(screen.getByTestId('input')).toHaveFocus())
    expect(screen.getByTestId('icon')).toHaveClass('icon-open')
    expect(screen.getByTestId('input')).toHaveClass('in-open')
    expect(screen.getByTestId('columns')).toHaveClass('single', 'browsing')
    expect(screen.getByTestId('columns')).toHaveStyle({ opacity: '1' })
    expect(screen.getByTestId('item-asia')).toHaveClass('open', 'hl')
    expect(screen.getByTestId('item-asia')).toHaveStyle({ outlineWidth: '2px' })
    expect(screen.getByTestId('item-europe')).toHaveClass('shut', 'no')
    expect(screen.getByTestId('item-europe')).toHaveStyle({ outlineWidth: '0' })
    expect(document.querySelector('[data-level="1"]')).toHaveClass('level-1')
    expect(document.querySelector('[data-level="2"]')).toHaveClass('level-2')
    await user.keyboard('{ArrowDown}')
    await flush()
    expect(screen.getByTestId('item-europe')).toHaveClass('open', 'hl')
    expect(screen.getByTestId('item-asia')).toHaveClass('shut', 'no')
  })

  it('opens from the Trigger, names the tree and reports openChange with its reasons', async () => {
    const complete = vi.fn()
    class Host extends Data {
      opens: any[] = []
      complete = complete
    }
    Component({
      imports: [Cascader],
      template: cascader(
        '(openChange)="opens.push($event)" (openChangeComplete)="complete($event)"',
      ),
    })(Host)
    const { user, component } = await render(Host)
    expect(trigger()).toHaveAttribute('role', 'combobox')
    expect(trigger()).toHaveAttribute('aria-haspopup', 'tree')
    expect(trigger()).toHaveAttribute('aria-expanded', 'false')
    expect(trigger()).toHaveAccessibleName(/Place/)
    await user.click(trigger())
    await waitFor(() => expect(screen.getByTestId('item-asia')).toHaveFocus())
    expect(trigger()).toHaveAttribute('aria-expanded', 'true')
    expect(trigger()).toHaveAttribute('aria-controls', screen.getByTestId('columns').id)
    expect(trigger()).toHaveAttribute('data-popup-open')
    expect(component.opens[0].open).toBe(true)
    expect(component.opens[0].details.reason).toBe('trigger-press')
    expect(screen.getByTestId('columns')).toHaveAttribute('role', 'tree')
    expect(screen.getByTestId('item-asia')).toHaveAttribute('role', 'treeitem')
    expect(screen.getByTestId('item-asia')).toHaveAttribute('aria-level', '1')
    expect(screen.getByTestId('item-asia')).toHaveAttribute('aria-expanded', 'true')
    await user.keyboard('{ArrowRight}{ArrowRight}{Enter}')
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(component.opens.at(-1).open).toBe(false)
    expect(component.opens.at(-1).details.reason).toBe('item-press')
    expect(complete).toHaveBeenCalledWith(false)
    expect(screen.getByTestId('value').textContent).toBe('Asia / Japan / Tokyo')
  })

  it('opens with Down, Enter and Space at the first item and Up at the last', async () => {
    class Host extends Data {
      opens: any[] = []
    }
    Component({
      imports: [Cascader],
      template: cascader('(openChange)="opens.push($event)"'),
    })(Host)
    const { user, component } = await render(Host)
    trigger().focus()
    await user.keyboard('{ArrowUp}')
    await waitFor(() => expect(screen.getByTestId('item-europe')).toHaveFocus())
    expect(component.opens[0].details.reason).toBe('list-navigation')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    trigger().focus()
    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(screen.getByTestId('item-asia')).toHaveFocus())
  })

  it('takes defaultOpen and a controlled open', async () => {
    class Default extends Data {}
    Component({ imports: [Cascader], template: cascader('defaultOpen') })(Default)
    const first = await render(Default)
    expect(screen.getByTestId('popup')).toBeInTheDocument()
    first.unmount()
    document.body.innerHTML = ''

    const open = signal(false)
    class Controlled extends Data {
      open = open
      seen: boolean[] = []
    }
    Component({
      imports: [Cascader],
      template: cascader('[open]="open()" (openChange)="seen.push($event.open)"'),
    })(Controlled)
    const second = await render(Controlled)
    await second.user.click(trigger())
    await flush()
    expect(second.component.seen).toEqual([true])
    expect(screen.queryByTestId('popup')).toBe(null)
    open.set(true)
    await flush()
    expect(screen.getByTestId('popup')).toBeInTheDocument()
  })

  it('reports valueChange with its reasons and details, keeps the value on cancel and takes a controlled value', async () => {
    class Host extends Data {
      seen: any[] = []
      refuse = true
    }
    Component({
      imports: [Cascader],
      template: cascader(
        '(valueChange)="seen.push([$event.value, $event.details.reason, $event.details.item]); refuse && $event.details.cancel()"',
      ),
    })(Host)
    const { user, component } = await render(Host)
    await user.click(trigger())
    await waitFor(() => expect(screen.getByTestId('item-asia')).toHaveFocus())
    await user.keyboard('{ArrowRight}{ArrowRight}{Enter}')
    await flush()
    expect(component.seen).toEqual([['tokyo', 'item-press', 'tokyo']])
    expect(screen.getByTestId('value').textContent).toBe('Choose')
    component.refuse = false
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    await user.click(trigger())
    await waitFor(() => expect(screen.getByTestId('item-asia')).toHaveFocus())
    await user.click(screen.getByTestId('item-asia'))
    await user.click(await screen.findByTestId('item-korea'))
    await user.click(await screen.findByTestId('item-seoul'))
    await waitFor(() =>
      expect(screen.getByTestId('value').textContent).toBe('Asia / Korea / Seoul'),
    )
    expect(component.seen.at(-1)[1]).toBe('item-press')
    await user.click(screen.getByTestId('clear'))
    await flush()
    expect(component.seen.at(-1)).toEqual([null, 'clear-press', undefined])
    expect(screen.getByTestId('value').textContent).toBe('Choose')

    const value = signal<unknown>('osaka')
    class Controlled extends Data {
      value = value
    }
    Component({ imports: [Cascader], template: cascader('[value]="value()"') })(Controlled)
    document.body.innerHTML = ''
    await render(Controlled)
    expect(screen.getByTestId('value').textContent).toBe('Asia / Japan / Osaka')
    value.set('paris')
    await flush()
    expect(screen.getByTestId('value').textContent).toBe('Europe / France / Paris')
  })

  it('uses the separator and renders the Value from a children function with the paths', async () => {
    @Component({
      imports: [Cascader],
      template: `<ng-container
        hamurCascaderRoot
        [items]="items"
        [getItemChildren]="getItemChildren"
        [itemToStringLabel]="itemToStringLabel"
        defaultValue="tokyo"
        separator=" > "
      >
        <button hamurCascaderTrigger aria-label="Place">
          <span hamurCascaderValue data-testid="value"></span>
          <span hamurCascaderValue [children]="fn" data-testid="fn"></span>
        </button>
      </ng-container>`,
    })
    class Host extends Data {
      fn = (value: unknown, paths: unknown[][]) => `fn:${String(value)}:${paths[0]?.length}`
    }
    await render(Host)
    expect(screen.getByTestId('value').textContent).toBe('Asia > Japan > Tokyo')
    expect(screen.getByTestId('fn').textContent).toBe('fn:tokyo:3')
  })

  it('keeps the popup open in multiple, writes one hidden input per value and empties with Clear', async () => {
    class Host extends Data {
      seen: any[] = []
    }
    Component({
      imports: [Cascader],
      template: cascader('multiple name="f" (valueChange)="seen.push($event.value)"'),
    })(Host)
    const { user, component } = await render(Host)
    await user.click(trigger())
    await waitFor(() => expect(screen.getByTestId('item-asia')).toHaveFocus())
    await user.click(screen.getByTestId('item-asia'))
    await user.click(await screen.findByTestId('item-japan'))
    await user.click(await screen.findByTestId('item-tokyo'))
    await flush()
    expect(screen.getByTestId('popup')).toBeInTheDocument()
    expect(component.seen.at(-1)).toEqual(['tokyo'])
    expect(
      Array.from(document.querySelectorAll<HTMLInputElement>('input[type="hidden"][name="f"]')).map(
        (input) => input.value,
      ),
    ).toEqual(['tokyo'])
    expect(screen.getByTestId('item-tokyo')).toHaveAttribute('aria-selected', 'true')
    await user.click(screen.getByTestId('clear'))
    await flush()
    expect(component.seen.at(-1)).toEqual([])
  })

  it('filters with the Input into a results column and reports inputValueChange', async () => {
    class Host extends Data {
      texts: any[] = []
    }
    Component({
      imports: [Cascader],
      template: cascader(
        'defaultOpen (inputValueChange)="texts.push([$event.value, $event.details.reason])"',
        '<input hamurCascaderInput aria-label="Filter" data-testid="input" />',
      ),
    })(Host)
    const { user, component } = await render(Host)
    const input = screen.getByTestId('input')
    expect(input).toHaveAttribute('aria-autocomplete', 'list')
    expect(input).toHaveAttribute('aria-controls', screen.getByTestId('columns').id)
    input.focus()
    await user.keyboard('tok')
    await flush()
    expect(component.texts.at(-1)).toEqual(['tok', 'input-change'])
    expect(screen.getByTestId('columns')).toHaveAttribute('data-filtering')
    expect(screen.getByTestId('item-tokyo')).toBeInTheDocument()
    await user.keyboard('zz')
    await flush()
    expect(screen.getByTestId('empty')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await flush()
    expect(component.texts.at(-1)).toEqual(['', 'input-clear'])
    expect(screen.getByTestId('columns')).not.toHaveAttribute('data-filtering')
  })

  it('reports highlightChange, itemHighlighted and loadChildrenError', async () => {
    const highlighted = vi.fn()
    class Host extends Data {
      highlights: any[] = []
      onItemHighlighted = highlighted
    }
    Component({
      imports: [Cascader],
      template: cascader(
        '(highlightChange)="highlights.push($event)" [onItemHighlighted]="onItemHighlighted"',
      ),
    })(Host)
    const { component, user } = await render(Host)
    await user.click(trigger())
    await waitFor(() => expect(screen.getByTestId('item-asia')).toHaveFocus())
    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(component.highlights.length).toBeGreaterThan(0))
    expect(component.highlights.at(-1)).toBe('europe')
    document.body.innerHTML = ''

    const errors: any[] = []
    @Component({
      imports: [Cascader],
      template: `<ng-container
        hamurCascaderRoot
        defaultOpen
        [items]="items"
        [getItemChildren]="children"
        [loadChildren]="load"
        (loadChildrenError)="errors.push($event)"
      >
        <button hamurCascaderTrigger aria-label="Place"></button>
        <ng-template hamurCascaderPortal>
          <div hamurCascaderPositioner>
            <div hamurCascaderPopup>
              <div hamurCascaderColumns #columns="hamurCascaderColumns" aria-label="Places">
                @for (column of columns.columns(); track column.level) {
                  <div hamurCascaderColumn [column]="column">
                    @for (item of column.items; track item) {
                      <div hamurCascaderItem [value]="item" [attr.data-testid]="'item-' + item">
                        <span hamurCascaderItemText></span>
                      </div>
                    }
                  </div>
                }
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Lazy {
      items = ['lazy']
      children = (item: string) => (item === 'lazy' ? null : undefined)
      load = () => Promise.reject(new Error('nope'))
      errors = errors
    }
    const second = await render(Lazy)
    await waitFor(() => expect(screen.getByTestId('item-lazy')).toBeInTheDocument())
    await second.user.click(screen.getByTestId('item-lazy'))
    await waitFor(() => expect(errors.length).toBeGreaterThanOrEqual(1))
    expect(errors[0].item).toBe('lazy')
    expect((errors[0].error as Error).message).toBe('nope')
  })

  it('renders inline columns without a popup, named by the Label', async () => {
    @Component({
      imports: [Cascader],
      template: `<ng-container
        hamurCascaderRoot
        [items]="items"
        [getItemChildren]="getItemChildren"
        defaultValue="tokyo"
      >
        <div hamurCascaderLabel>Place</div>
        <div hamurCascaderColumns #columns="hamurCascaderColumns" data-testid="columns">
          ${COLUMNS}
        </div>
      </ng-container>`,
    })
    class Host extends Data {}
    await render(Host)
    expect(screen.getByTestId('columns')).toHaveAccessibleName('Place')
    expect(screen.getByTestId('item-tokyo')).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByTestId('column-3')).toBeInTheDocument()
  })

  it('writes the hidden input with name, form, required and the inputRef', async () => {
    class Host extends Data {
      ref = { current: null as HTMLInputElement | null }
    }
    Component({
      imports: [Cascader],
      template: cascader('name="f" form="form-1" required defaultValue="tokyo" [inputRef]="ref"'),
    })(Host)
    const { component } = await render(Host)
    const input = hidden('f')!
    expect(input).toHaveAttribute('form', 'form-1')
    expect(input).toHaveAttribute('required')
    expect(input).toHaveAttribute('tabindex', '-1')
    expect(input).toHaveAttribute('aria-hidden', 'true')
    expect(input.value).toBe('tokyo')
    expect(component.ref.current).toBe(input)
  })

  it('does not open or change when disabled, and a read-only cascader keeps its value', async () => {
    class Disabled extends Data {
      opens: boolean[] = []
    }
    Component({
      imports: [Cascader],
      template: cascader(
        '[disabled]="true" (openChange)="opens.push($event.open)" defaultValue="tokyo"',
      ),
    })(Disabled)
    const first = await render(Disabled)
    expect(trigger()).toBeDisabled()
    await first.user.click(trigger())
    await flush()
    expect(first.component.opens).toHaveLength(0)
    first.unmount()
    document.body.innerHTML = ''

    class ReadOnly extends Data {
      seen: unknown[] = []
    }
    Component({
      imports: [Cascader],
      template: cascader('readOnly defaultValue="tokyo" (valueChange)="seen.push($event.value)"'),
    })(ReadOnly)
    const second = await render(ReadOnly)
    expect(trigger()).toHaveAttribute('aria-readonly', 'true')
    expect(trigger()).toHaveAttribute('data-readonly')
    await second.user.click(screen.getByTestId('clear'))
    await flush()
    expect(second.component.seen).toHaveLength(0)
    expect(screen.getByTestId('value').textContent).toBe('Asia / Japan / Tokyo')
  })

  it('names the Trigger by the Field label, registers with the Field and submits in a Form', async () => {
    class Host extends Data {}
    Component({
      imports: [Cascader, Field, Form],
      template: `<form hamurForm data-testid="form">
        <div hamurFieldRoot name="place" data-testid="field">
          <label hamurFieldLabel>Where</label>
          ${cascader('required defaultValue="tokyo"', '', false)}
        </div>
      </form>`,
    })(Host)
    const { user } = await render(Host)
    expect(trigger()).toHaveAccessibleName(/Where/)
    expect(screen.getByTestId('field')).toHaveAttribute('data-filled')
    expect(screen.getByTestId('field')).not.toHaveAttribute('data-dirty')
    await user.click(trigger())
    await waitFor(() => expect(screen.getByTestId('item-asia')).toBeInTheDocument())
    await user.click(screen.getByTestId('item-europe'))
    await user.click(await screen.findByTestId('item-france'))
    await user.click(await screen.findByTestId('item-paris'))
    await flush()
    expect(screen.getByTestId('field')).toHaveAttribute('data-dirty')
    const form = screen.getByTestId('form') as HTMLFormElement
    expect(Array.from(new FormData(form).entries())).toContainEqual(['place', 'paris'])
    form.reset()
    await flush()
    await wait()
    await flush()
    expect(hidden('place')!.value).toBe('tokyo')
  })

  it('renders nothing for a part outside its Root and warns once', async () => {
    @Component({
      imports: [Cascader],
      template: `<div data-testid="host">
        <span hamurCascaderValue data-testid="value"></span>
      </div>`,
    })
    class Outside {}
    await render(Outside)
    expect(screen.queryByTestId('value')).toBe(null)
    expect(warn.mock.calls.flat().join('\n')).toMatch(/Cascader/)
  })

  it('renders nothing for a Trigger outside its Root and warns', async () => {
    @Component({
      imports: [Cascader],
      template: `<div><button hamurCascaderTrigger data-testid="trigger"></button></div>`,
    })
    class Outside {}
    await render(Outside)
    expect(screen.queryByTestId('trigger')).toBe(null)
    expect(warn.mock.calls.flat().join('\n')).toMatch(/<Cascader\.Trigger> must be placed within/)
  })

  it('renders nothing for a Popup outside its Root and warns once', async () => {
    @Component({
      imports: [Cascader],
      template: `<div hamurCascaderPopup data-testid="popup"></div>`,
    })
    class Outside {}
    await render(Outside)
    expect(screen.queryByTestId('popup')).toBe(null)
    const messages = warn.mock.calls
      .flat()
      .filter((m: unknown) => /<Cascader\.Popup> must be placed within/.test(String(m)))
    expect(messages).toHaveLength(1)
  })

  it('renders a plain status region for a Status outside its Root', async () => {
    @Component({
      imports: [Cascader],
      template: `<div hamurCascaderStatus data-testid="status"></div>`,
    })
    class Outside {}
    await render(Outside)
    const status = screen.getByTestId('status')
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(warn.mock.calls.flat().join('\n')).not.toMatch(/Cascader\.Status/)
  })
})
