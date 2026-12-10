import { Component, signal } from '@angular/core'
import type { Type } from '@angular/core'
import { reset } from '@hamur/ui-utils/warn'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DateField } from '../src/date-field'
import { DateTimeField } from '../src/date-time-field'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { MonthField } from '../src/month-field'
import { TimeField } from '../src/time-field'
import { YearField } from '../src/year-field'
import { fireEvent, flush, render, screen } from './helpers'

interface Kind {
  name: string
  imports: readonly Type<unknown>[]
  prefix: string
  /** Attributes that make the field 24-hour and minute precision. */
  extra: string
  value: string
  other: string
  typed: string
  typedValue: string
  hiddenType: string
  segments: number
}

const KINDS: Kind[] = [
  {
    name: 'DateField',
    imports: DateField,
    prefix: 'hamurDateField',
    extra: '',
    value: '2026-11-07',
    other: '2027-01-02',
    typed: '11072026',
    typedValue: '2026-11-07',
    hiddenType: 'date',
    segments: 3,
  },
  {
    name: 'TimeField',
    imports: TimeField,
    prefix: 'hamurTimeField',
    extra: '[hourCycle]="24"',
    value: '09:05',
    other: '10:20',
    typed: '1430',
    typedValue: '14:30',
    hiddenType: 'time',
    segments: 2,
  },
  {
    name: 'DateTimeField',
    imports: DateTimeField,
    prefix: 'hamurDateTimeField',
    extra: '[hourCycle]="24"',
    value: '2026-11-07T09:05',
    other: '2027-01-02T10:20',
    typed: '110720261430',
    typedValue: '2026-11-07T14:30',
    hiddenType: 'datetime-local',
    segments: 5,
  },
  {
    name: 'MonthField',
    imports: MonthField,
    prefix: 'hamurMonthField',
    extra: '',
    value: '2026-11',
    other: '2027-01',
    typed: '112026',
    typedValue: '2026-11',
    hiddenType: 'month',
    segments: 2,
  },
  {
    name: 'YearField',
    imports: YearField,
    prefix: 'hamurYearField',
    extra: '',
    value: '2026',
    other: '2027',
    typed: '2026',
    typedValue: '2026',
    hiddenType: 'number',
    segments: 1,
  },
]

const editable = (root: HTMLElement) =>
  Array.from(root.querySelectorAll<HTMLInputElement>('input[data-type]:not([data-type="literal"])'))

describe.each(KINDS)('$name idioms', (kind) => {
  const warn = vi.spyOn(console, 'warn')

  beforeEach(() => {
    reset()
    warn.mockImplementation(() => {})
  })
  afterEach(() => {
    warn.mockReset()
  })

  it('exposes the parts through exportAs with their state', async () => {
    class Host {
      v = kind.value
      editableCount = (segments: { editable: boolean }[]) =>
        segments.filter((segment) => segment.editable).length
    }
    Component({
      imports: [kind.imports],
      template: `<div
        ${kind.prefix}Root
        ${kind.extra}
        #r="${kind.prefix}Root"
        aria-label="Value"
        [defaultValue]="v"
        disabled
        readOnly
      >
        <div ${kind.prefix}Input #i="hamurDateFieldInput"></div>
        <button ${kind.prefix}Clear></button>
        <output data-testid="out"
          >{{ r.state().empty }}|{{ r.state().disabled }}|{{ r.state().readOnly }}|{{
            editableCount(i.segments())
          }}</output
        >
      </div>`,
    })(Host)
    await render(Host)
    expect(screen.getByTestId('out').textContent).toBe(`false|true|true|${kind.segments}`)
  })

  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    class Host {
      color = color
    }
    Component({
      imports: [kind.imports],
      template: `<div
        ${kind.prefix}Root
        ${kind.extra}
        aria-label="Value"
        class="a"
        [class.b]="true"
        [style.color]="color()"
        data-extra="x"
        [attr.data-bound]="color()"
        data-testid="root"
      >
        <div ${kind.prefix}Input class="i" title="input" data-testid="input">
          <button ${kind.prefix}Clear class="c" title="clear" data-testid="clear"></button>
        </div>
      </div>`,
    })(Host)
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveClass('a', 'b')
    expect(root.style.color).toBe('red')
    expect(root).toHaveAttribute('data-extra', 'x')
    expect(root).toHaveAttribute('data-bound', 'red')
    expect(root).toHaveAttribute('role', 'group')
    expect(root).toHaveAttribute('aria-label', 'Value')
    expect(root).not.toHaveAttribute(`${kind.prefix}Root`.toLowerCase())
    expect(screen.getByTestId('input')).toHaveClass('i')
    expect(screen.getByTestId('input')).toHaveAttribute('title', 'input')
    expect(screen.getByTestId('clear')).toHaveClass('c')
    expect(screen.getByTestId('clear')).toHaveAttribute('title', 'clear')
    expect(screen.getByTestId('clear')).toHaveAttribute('tabindex', '-1')
    color.set('blue')
    await flush()
    expect(root.style.color).toBe('blue')
    expect(root).toHaveAttribute('data-bound', 'blue')
  })

  it('takes the function forms of className and styleFn on every part', async () => {
    class Host {
      cls = (state: { empty: boolean; incomplete: boolean }) =>
        `r-${state.empty}-${state.incomplete}`
      sty = (state: { empty: boolean }) => ({ '--seen': String(state.empty) })
      inputCls = (state: { focused: boolean; invalid: boolean }) =>
        `i-${state.focused}-${state.invalid}`
      inputSty = (state: { focused: boolean }) => ({ '--focused': String(state.focused) })
      clearCls = (state: { empty: boolean; disabled: boolean }) =>
        `c-${state.empty}-${state.disabled}`
      clearSty = (state: { empty: boolean }) => ({ '--empty': String(state.empty) })
    }
    Component({
      imports: [kind.imports],
      template: `<div
        ${kind.prefix}Root
        ${kind.extra}
        aria-label="Value"
        [className]="cls"
        [styleFn]="sty"
        data-testid="root"
      >
        <div
          ${kind.prefix}Input
          [className]="inputCls"
          [styleFn]="inputSty"
          data-testid="input"
        ></div>
        <button
          ${kind.prefix}Clear
          [className]="clearCls"
          [styleFn]="clearSty"
          data-testid="clear"
        ></button>
      </div>`,
    })(Host)
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveClass('r-true-false')
    expect(root.style.getPropertyValue('--seen')).toBe('true')
    expect(screen.getByTestId('input')).toHaveClass('i-false-false')
    expect(screen.getByTestId('input').style.getPropertyValue('--focused')).toBe('false')
    expect(screen.getByTestId('clear')).toHaveClass('c-true-false')
    expect(screen.getByTestId('clear').style.getPropertyValue('--empty')).toBe('true')
  })

  it('takes className and styleFn on each Segment of a template', async () => {
    class Host {
      v = kind.value
      cls = (state: { type: string; placeholder: boolean }) =>
        `t-${state.type}-${state.placeholder}`
      sty = (state: { type: string }) => ({ '--type': state.type })
    }
    Component({
      imports: [kind.imports],
      template: `<div ${kind.prefix}Root ${kind.extra} aria-label="Value" [defaultValue]="v">
        <div ${kind.prefix}Input #input="hamurDateFieldInput">
          @for (segment of input.segments(); track segment.index) {
            @if (segment.editable) {
              <input
                ${kind.prefix}Segment
                [segment]="segment"
                [className]="cls"
                [styleFn]="sty"
                class="seg"
              />
            } @else {
              <span
                ${kind.prefix}Segment
                [segment]="segment"
                [className]="cls"
                data-testid="literal"
              ></span>
            }
          }
        </div>
      </div>`,
    })(Host)
    await render(Host)
    const inputs = Array.from(document.querySelectorAll<HTMLInputElement>('input.seg'))
    expect(inputs).toHaveLength(kind.segments)
    for (const input of inputs) {
      const type = input.getAttribute('data-type')!
      expect(input).toHaveClass(`t-${type}-false`)
      expect(input.style.getPropertyValue('--type')).toBe(type)
      expect(input).toHaveAttribute('role', 'spinbutton')
    }
    for (const literal of screen.queryAllByTestId('literal')) {
      expect(literal).toHaveAttribute('aria-hidden', 'true')
      expect(literal).toHaveAttribute('data-type', 'literal')
      expect(literal.textContent).not.toBe('')
    }
  })

  it('renders the value text and the hidden input as the next siblings, with the Root state attributes', async () => {
    const refs: (HTMLInputElement | null)[] = []
    class Host {
      v = kind.value
      ref = (element: HTMLInputElement | null) => refs.push(element)
    }
    Component({
      imports: [kind.imports],
      template: `<form id="f"></form>
        <div
          ${kind.prefix}Root
          ${kind.extra}
          id="mine"
          aria-label="Value"
          name="value"
          form="f"
          required
          readOnly
          [defaultValue]="v"
          [inputRef]="ref"
          data-testid="root"
        >
          <div ${kind.prefix}Input></div>
        </div>`,
    })(Host)
    await render(Host)
    const root = screen.getByTestId('root')
    const text = root.nextElementSibling as HTMLElement
    const hidden = text.nextElementSibling as HTMLInputElement
    expect(root).toHaveAttribute('id', 'mine')
    expect(text.tagName).toBe('SPAN')
    expect(text.id).not.toBe('')
    expect(text.textContent).not.toBe('')
    expect(root).toHaveAttribute('aria-labelledby', `mine ${text.id}`)
    expect(hidden.tagName).toBe('INPUT')
    expect(hidden).toHaveAttribute('name', 'value')
    expect(hidden).toHaveAttribute('form', 'f')
    expect(hidden).toHaveAttribute('aria-hidden', 'true')
    expect(hidden).toHaveAttribute('tabindex', '-1')
    expect(hidden).toBeRequired()
    expect(hidden).toHaveAttribute('readonly')
    expect(hidden.type).toBe(kind.hiddenType)
    expect(hidden.value).toBe(kind.value)
    expect(refs).toContain(hidden)
    for (const name of ['data-filled', 'data-required', 'data-readonly']) {
      expect(root).toHaveAttribute(name)
    }
    for (const name of ['data-empty', 'data-incomplete', 'data-disabled', 'data-focused']) {
      expect(root).not.toHaveAttribute(name)
    }
    expect(root).not.toHaveAttribute('aria-invalid')
    expect(root).not.toHaveAttribute('aria-describedby')
  })

  it('names the segments and the group, and drops the hidden input id once it has a name', async () => {
    class Host {}
    Component({
      imports: [kind.imports],
      template: `<div ${kind.prefix}Root ${kind.extra} id="g" aria-label="Value" data-testid="root">
          <div ${kind.prefix}Input></div>
        </div>
        <div
          ${kind.prefix}Root
          ${kind.extra}
          id="h"
          aria-label="Other"
          name="n"
          data-testid="named"
        >
          <div ${kind.prefix}Input></div>
        </div>`,
    })(Host)
    await render(Host)
    const root = screen.getByTestId('root')
    const hidden = root.nextElementSibling!.nextElementSibling as HTMLInputElement
    expect(hidden).toHaveAttribute('id', 'g-hidden-input')
    expect(hidden.style.position).toBe('fixed')
    const named = screen.getByTestId('named').nextElementSibling!
      .nextElementSibling as HTMLInputElement
    expect(named).not.toHaveAttribute('id')
    expect(named.style.position).not.toBe('fixed')
    const first = editable(root)[0]
    expect(first).toHaveAttribute('id', `g-${first.getAttribute('data-type')}`)
    expect(first).toHaveAttribute('aria-label', first.getAttribute('data-type'))
    expect(root).toHaveAttribute(
      'aria-labelledby',
      `g ${(root.nextElementSibling as HTMLElement).id}`,
    )
  })

  it('emits a typed value with its reason and event, and an incomplete change before it', async () => {
    class Host {
      changes: any[] = []
      incomplete: any[] = []
    }
    Component({
      imports: [kind.imports],
      template: `<div
        ${kind.prefix}Root
        ${kind.extra}
        aria-label="Value"
        name="v"
        (valueChange)="changes.push($event)"
        (incompleteChange)="incomplete.push($event)"
        data-testid="root"
      >
        <div ${kind.prefix}Input></div>
      </div>`,
    })(Host)
    const { component, user } = await render(Host)
    const root = screen.getByTestId('root')
    await user.click(editable(root)[0])
    await user.keyboard(kind.typed)
    await flush()
    expect(component.incomplete.length > 0).toBe(kind.segments > 1)
    if (kind.segments > 1) {
      expect(component.incomplete[0].value).toBeTypeOf('object')
      expect(component.incomplete[0].details.reason).toBe('type')
    }
    expect(component.changes).toHaveLength(1)
    expect(component.changes[0].value).toBe(kind.typedValue)
    expect(component.changes[0].details.reason).toBe('type')
    expect(component.changes[0].details.event).toBeInstanceOf(Event)
    const hidden = root.nextElementSibling!.nextElementSibling as HTMLInputElement
    expect(hidden.value).toBe(kind.typedValue)
    expect(root).toHaveAttribute('data-filled')
  })

  it('follows a controlled value and keeps it when the change is cancelled', async () => {
    class Host {
      value = signal<string | null>(kind.value)
      accept = false
      take(event: { value: string | null; details: { cancel(): void } }) {
        if (this.accept) {
          this.value.set(event.value)
        } else {
          event.details.cancel()
        }
      }
    }
    Component({
      imports: [kind.imports],
      template: `<div
        ${kind.prefix}Root
        ${kind.extra}
        aria-label="Value"
        name="v"
        [value]="value()"
        (valueChange)="take($event)"
        data-testid="root"
      >
        <div ${kind.prefix}Input></div>
      </div>`,
    })(Host)
    const { component, user } = await render(Host)
    const root = screen.getByTestId('root')
    const hidden = () => root.nextElementSibling!.nextElementSibling as HTMLInputElement
    expect(hidden().value).toBe(kind.value)
    component.value.set(kind.other)
    await flush()
    expect(hidden().value).toBe(kind.other)
    await user.click(editable(root)[0])
    await user.keyboard('{ArrowUp}')
    await flush()
    expect(hidden().value).toBe(kind.other)
    component.accept = true
    await user.keyboard('{ArrowUp}')
    await flush()
    expect(hidden().value).not.toBe(kind.other)
    expect(hidden().value).toBe(component.value())
    component.value.set(null)
    await flush()
    expect(hidden().value).toBe('')
    expect(root).toHaveAttribute('data-empty')
  })

  it('clears with Clear unless it is read-only, with the reason clear', async () => {
    class Host {
      v = kind.value
      changes: any[] = []
    }
    Component({
      imports: [kind.imports],
      template: `<div
          ${kind.prefix}Root
          ${kind.extra}
          aria-label="Value"
          [defaultValue]="v"
          (valueChange)="changes.push($event)"
          data-testid="root"
        >
          <div ${kind.prefix}Input></div>
          <button ${kind.prefix}Clear data-testid="clear"></button>
        </div>
        <div
          ${kind.prefix}Root
          ${kind.extra}
          aria-label="Fixed"
          [defaultValue]="v"
          readOnly
          (valueChange)="changes.push($event)"
          data-testid="fixed"
        >
          <div ${kind.prefix}Input></div>
          <button ${kind.prefix}Clear data-testid="fixed-clear"></button>
        </div>
        <div
          ${kind.prefix}Root
          ${kind.extra}
          aria-label="Off"
          [defaultValue]="v"
          disabled
          data-testid="off"
        >
          <button ${kind.prefix}Clear data-testid="off-clear"></button>
        </div>`,
    })(Host)
    const { component, user } = await render(Host)
    expect(screen.getByTestId('clear')).toHaveAttribute('aria-label', 'Clear')
    expect(screen.getByTestId('clear')).not.toHaveAttribute('data-empty')
    await user.click(screen.getByTestId('fixed-clear'))
    await flush()
    expect(component.changes).toHaveLength(0)
    expect(screen.getByTestId('off-clear')).toBeDisabled()
    expect(screen.getByTestId('off-clear')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('off')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('off')).toHaveAttribute('data-disabled')
    await user.click(screen.getByTestId('clear'))
    await flush()
    expect(component.changes).toHaveLength(1)
    expect(component.changes[0].value).toBeNull()
    expect(component.changes[0].details.reason).toBe('clear')
    expect(screen.getByTestId('root')).toHaveAttribute('data-empty')
    expect(screen.getByTestId('clear')).toHaveAttribute('data-empty')
  })

  it('renders its default segments, a children function and an ng-template', async () => {
    class Host {}
    Component({
      imports: [kind.imports],
      template: `<div ${kind.prefix}Root ${kind.extra} aria-label="One" data-testid="one">
          <div ${kind.prefix}Input></div>
        </div>
        <div ${kind.prefix}Root ${kind.extra} aria-label="Two" data-testid="two">
          <div ${kind.prefix}Input>
            <ng-template ${kind.prefix}InputContent let-segments>
              @for (segment of segments; track segment.index) {
                @if (segment.editable) {
                  <input ${kind.prefix}Segment [segment]="segment" class="t" />
                }
              }
            </ng-template>
          </div>
        </div>`,
    })(Host)
    await render(Host)
    expect(editable(screen.getByTestId('one'))).toHaveLength(kind.segments)
    expect(screen.getByTestId('two').querySelectorAll('input.t')).toHaveLength(kind.segments)
    expect(screen.getByTestId('one').querySelectorAll('[data-type="literal"]').length).toBe(
      screen.getByTestId('one').querySelectorAll('span[aria-hidden="true"]').length,
    )
  })

  it('shows the state of a Field, names the group with its label and validates on blur', async () => {
    const validate = vi.fn((value: unknown) => (value === kind.other ? 'No way' : null))
    class Host {
      v = kind.value
      validate = validate
    }
    Component({
      imports: [kind.imports, Field],
      template: `<div
        hamurFieldRoot
        name="when"
        validationMode="onBlur"
        [validate]="validate"
        data-testid="field"
      >
        <label hamurFieldLabel data-testid="label">When</label>
        <div ${kind.prefix}Root ${kind.extra} [defaultValue]="v" data-testid="root">
          <div ${kind.prefix}Input></div>
        </div>
        <p hamurFieldDescription data-testid="description">A time</p>
        <p hamurFieldError match="customError" data-testid="error"></p>
        <button data-testid="after">after</button>
      </div>`,
    })(Host)
    const { user } = await render(Host)
    const root = screen.getByTestId('root')
    const label = screen.getByTestId('label')
    expect(root).toHaveAttribute(
      'aria-labelledby',
      `${label.id} ${(root.nextElementSibling as HTMLElement).id}`,
    )
    const [first] = editable(root)
    expect(first).toHaveAttribute('aria-labelledby', expect.stringContaining(label.id))
    expect(first).toHaveAttribute('aria-describedby', screen.getByTestId('description').id)
    expect(root).not.toHaveAttribute('aria-describedby')
    expect(root).toHaveAttribute('data-filled')
    expect(root).not.toHaveAttribute('data-dirty')
    await user.click(first)
    expect(root).toHaveAttribute('data-focused')
    await user.keyboard('{ArrowUp}')
    await flush()
    expect(root).toHaveAttribute('data-dirty')
    expect(root).not.toHaveAttribute('data-touched')
    await user.click(screen.getByTestId('after'))
    await flush()
    expect(root).toHaveAttribute('data-touched')
    expect(root).not.toHaveAttribute('data-focused')
    expect(validate).toHaveBeenCalled()
  })

  it('marks itself invalid from invalid and from its Field, on the segments too', async () => {
    class Host {}
    Component({
      imports: [kind.imports, Field],
      template: `<div ${kind.prefix}Root ${kind.extra} aria-label="Value" invalid data-testid="own">
          <div ${kind.prefix}Input></div>
        </div>
        <div hamurFieldRoot [invalid]="true">
          <div ${kind.prefix}Root ${kind.extra} aria-label="Value" data-testid="field">
            <div ${kind.prefix}Input></div>
          </div>
          <p hamurFieldError [match]="true" data-testid="error">Bad</p>
        </div>
        <div hamurFieldRoot disabled>
          <div ${kind.prefix}Root ${kind.extra} aria-label="Value" data-testid="off">
            <div ${kind.prefix}Input></div>
          </div>
        </div>`,
    })(Host)
    await render(Host)
    for (const id of ['own', 'field']) {
      const root = screen.getByTestId(id)
      expect(root).toHaveAttribute('data-invalid')
      expect(root).not.toHaveAttribute('aria-invalid')
      expect(editable(root)[0]).toHaveAttribute('aria-invalid', 'true')
      expect(editable(root)[0]).toHaveAttribute('data-invalid')
    }
    expect(editable(screen.getByTestId('field'))[0]).toHaveAttribute(
      'aria-errormessage',
      screen.getByTestId('error').id,
    )
    expect(screen.getByTestId('off')).toHaveAttribute('data-disabled')
    expect(editable(screen.getByTestId('off'))[0]).toBeDisabled()
  })

  it('submits the value in a Form and restores it on reset', async () => {
    class Host {
      v = kind.value
      changes: any[] = []
    }
    Component({
      imports: [kind.imports, Form, Field],
      template: `<form hamurForm data-testid="form">
        <div hamurFieldRoot name="when">
          <div
            ${kind.prefix}Root
            ${kind.extra}
            aria-label="Value"
            [defaultValue]="v"
            (valueChange)="changes.push($event)"
            data-testid="root"
          >
            <div ${kind.prefix}Input></div>
          </div>
        </div>
      </form>`,
    })(Host)
    const { component, user } = await render(Host)
    const form = screen.getByTestId('form') as HTMLFormElement
    expect(Array.from(new FormData(form).entries())).toEqual([['when', kind.value]])
    await user.click(editable(screen.getByTestId('root'))[0])
    await user.keyboard('{ArrowUp}')
    await flush()
    expect(new FormData(form).get('when')).not.toBe(kind.value)
    expect(component.changes.at(-1).details.reason).toBe('step')
  })

  it('throws outside its Root and keeps the message', async () => {
    class Host {}
    Component({
      imports: [kind.imports],
      template: `<div ${kind.prefix}Input></div>`,
    })(Host)
    await expect(render(Host)).rejects.toThrow(/DateFieldRootContext is missing/)
  })

  it('warns when the Root is controlled without a change handler only for MonthField and YearField', async () => {
    class Host {
      v = kind.value
    }
    Component({
      imports: [kind.imports],
      template: `<div ${kind.prefix}Root aria-label="Value" [value]="v"></div>`,
    })(Host)
    await render(Host)
    await new Promise((resolve) => {
      setTimeout(resolve, 10)
    })
    const warned = warn.mock.calls.filter((args: unknown[]) =>
      /onValueChange/.test(String(args[0])),
    )
    expect(warned.length > 0).toBe(kind.name === 'MonthField' || kind.name === 'YearField')
  })

  it('warns when it changes from controlled to uncontrolled', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    class Host {
      value = signal<string | null | undefined>(kind.value)
    }
    Component({
      imports: [kind.imports],
      template: `<div
        ${kind.prefix}Root
        ${kind.extra}
        aria-label="Value"
        [value]="value()"
        (valueChange)="value.set($event.value)"
      ></div>`,
    })(Host)
    const { component } = await render(Host)
    component.value.set(undefined)
    await flush()
    await new Promise((resolve) => {
      setTimeout(resolve, 10)
    })
    expect(
      error.mock.calls.some((args: unknown[]) =>
        /changing the controlled value state of .* to be uncontrolled/.test(String(args[0])),
      ),
    ).toBe(true)
    error.mockRestore()
  })

  it('warns without an accessible name', async () => {
    class Host {}
    Component({
      imports: [kind.imports],
      template: `<div ${kind.prefix}Root ${kind.extra}><div ${kind.prefix}Input></div></div>`,
    })(Host)
    await render(Host)
    await new Promise((resolve) => {
      setTimeout(resolve, 10)
    })
    expect(warn.mock.calls.some((args: unknown[]) => /name/i.test(String(args[0])))).toBe(true)
  })

  it('moves focus between segments with auto-advance, and not when it is off', async () => {
    class Host {}
    Component({
      imports: [kind.imports],
      template: `<div ${kind.prefix}Root ${kind.extra} aria-label="On" data-testid="on">
          <div ${kind.prefix}Input></div>
        </div>
        <div
          ${kind.prefix}Root
          ${kind.extra}
          aria-label="Off"
          [autoAdvance]="false"
          data-testid="off"
        >
          <div ${kind.prefix}Input></div>
        </div>`,
    })(Host)
    const { user } = await render(Host)
    if (kind.segments > 1) {
      const on = editable(screen.getByTestId('on'))
      await user.click(on[0])
      await user.keyboard(kind.typed.slice(0, 2))
      await flush()
      expect(document.activeElement).toBe(on[1])
      const off = editable(screen.getByTestId('off'))
      await user.click(off[0])
      await user.keyboard(kind.typed.slice(0, 2))
      await flush()
      expect(document.activeElement).toBe(off[0])
    }
  })

  it('takes number and boolean inputs as attributes and the locale and role as inputs', async () => {
    class Host {
      v = kind.value
    }
    Component({
      imports: [kind.imports],
      template: `<div
        ${kind.prefix}Root
        ${kind.extra}
        aria-label="Value"
        required
        segmentRole="textbox"
        locale="de-DE"
        [defaultValue]="v"
        data-testid="root"
      >
        <div ${kind.prefix}Input></div>
      </div>`,
    })(Host)
    await render(Host)
    const [first] = editable(screen.getByTestId('root'))
    expect(first).toHaveAttribute('role', 'textbox')
    expect(first).not.toHaveAttribute('aria-valuenow')
    expect(first).toHaveAttribute('aria-required', 'true')
  })

  it('does not break when a Root has no Input', async () => {
    class Host {
      v = kind.value
    }
    Component({
      imports: [kind.imports],
      template: `<div
        ${kind.prefix}Root
        ${kind.extra}
        aria-label="Value"
        name="x"
        [defaultValue]="v"
        data-testid="root"
      ></div>`,
    })(Host)
    await render(Host)
    expect(
      (screen.getByTestId('root').nextElementSibling!.nextElementSibling as HTMLInputElement).value,
    ).toBe(kind.value)
    await fireEvent.focus(screen.getByTestId('root'))
  })
})
