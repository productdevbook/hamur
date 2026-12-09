import { Component, Directive, TemplateRef, ViewContainerRef, input, signal } from '@angular/core'
import type { OnInit } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Fieldset } from '../src/fieldset'
import { Form } from '../src/form'
import { Radio } from '../src/radio'
import { RadioGroup } from '../src/radio-group'
import { isJSDOM, render, screen } from './helpers'

/** Renders its template in another container, like a portal: the injector stays the declaration's. */
@Directive({ selector: 'ng-template[testPortalTo]' })
class TestPortalTo implements OnInit {
  readonly testPortalTo = input.required<HTMLElement>()
  constructor(
    private readonly template: TemplateRef<unknown>,
    private readonly viewContainer: ViewContainerRef,
  ) {}
  ngOnInit() {
    const view = this.viewContainer.createEmbeddedView(this.template)
    for (const node of view.rootNodes) {
      this.testPortalTo().append(node)
    }
  }
}

describe('RadioGroup smoke', () => {
  it('keeps the hidden inputs of a read-only group on the checked radio after a click', async () => {
    @Component({
      imports: [Radio, RadioGroup],
      template: `<div hamurRadioGroup readOnly defaultValue="a">
        <span hamurRadioRoot value="a" data-testid="a"></span>
        <span hamurRadioRoot value="b" data-testid="b"></span>
      </div>`,
    })
    class Host {}
    const { container } = await render(Host)
    const inputs = () => Array.from(container.querySelectorAll<HTMLInputElement>('input'))
    expect(inputs().map((input) => input.checked)).toEqual([true, false])
    // What the browser does when the input of the second radio is activated.
    const second = inputs()[1]
    second.checked = true
    second.dispatchEvent(new Event('change', { bubbles: true }))
    await Promise.resolve()
    expect(screen.getByTestId('a')).toHaveAttribute('aria-checked', 'true')
    expect(inputs().map((input) => input.checked)).toEqual([true, false])
  })

  it('selects with a click, emits, and shares the state with its radios', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [Radio, RadioGroup],
      template: `<div
        hamurRadioGroup
        name="fruit"
        defaultValue="a"
        data-testid="group"
        (valueChange)="onChange($event.value, $event.details)"
      >
        <span hamurRadioRoot value="a" data-testid="a"
          ><span hamurRadioIndicator data-testid="indicator-a"></span
        ></span>
        <span hamurRadioRoot value="b" data-testid="b"></span>
      </div>`,
    })
    class Host {
      onChange = onChange
    }
    const { user, container } = await render(Host)
    const group = screen.getByTestId('group')
    expect(group).toHaveAttribute('role', 'radiogroup')
    expect(screen.getByTestId('a')).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByTestId('b')).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByTestId('indicator-a')).toHaveAttribute('data-checked')
    expect(container.querySelectorAll<HTMLInputElement>('input')[0].name).toBe('fruit')
    await user.click(screen.getByTestId('b'))
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0][0]).toBe('b')
    expect(screen.getByTestId('a')).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByTestId('b')).toHaveAttribute('aria-checked', 'true')
    expect(screen.queryByTestId('indicator-a')).toBe(null)
    expect(Array.from(container.querySelectorAll('input')).map((radio) => radio.checked)).toEqual([
      false,
      true,
    ])
  })

  it('keeps the previous value when the change is canceled', async () => {
    @Component({
      imports: [Radio, RadioGroup],
      template: `<div
        hamurRadioGroup
        name="x"
        defaultValue="a"
        (valueChange)="$event.details.cancel()"
      >
        <span hamurRadioRoot value="a" data-testid="a"></span>
        <span hamurRadioRoot value="b" data-testid="b"></span>
      </div>`,
    })
    class Host {}
    const { user, container } = await render(Host)
    await user.click(screen.getByTestId('b'))
    expect(screen.getByTestId('a')).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByTestId('b')).toHaveAttribute('aria-checked', 'false')
    expect(Array.from(container.querySelectorAll('input')).map((radio) => radio.checked)).toEqual([
      true,
      false,
    ])
  })

  it('moves the roving tab stop to the checked radio, and selects with the arrow keys', async () => {
    @Component({
      imports: [Radio, RadioGroup],
      template: `<button data-testid="before"></button>
        <div hamurRadioGroup defaultValue="b">
          <span hamurRadioRoot value="a" data-testid="a"></span>
          <span hamurRadioRoot value="b" data-testid="b"></span>
          <span hamurRadioRoot value="c" data-testid="c"></span>
        </div>
        <button data-testid="after"></button>`,
    })
    class Host {}
    const { user } = await render(Host)
    expect(screen.getByTestId('a')).toHaveAttribute('tabindex', '-1')
    expect(screen.getByTestId('b')).toHaveAttribute('tabindex', '0')
    await user.tab()
    await user.tab()
    expect(screen.getByTestId('b')).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByTestId('c')).toHaveFocus()
    expect(screen.getByTestId('c')).toHaveAttribute('aria-checked', 'true')
    await user.keyboard('{ArrowDown}')
    expect(screen.getByTestId('a')).toHaveFocus()
    expect(screen.getByTestId('a')).toHaveAttribute('aria-checked', 'true')
    await user.tab()
    expect(screen.getByTestId('after')).toHaveFocus()
    await user.tab({ shift: true })
    expect(screen.getByTestId('a')).toHaveFocus()
  })

  it('does not select when focus returns after an arrow key that moved nothing', async () => {
    @Component({
      imports: [Radio, RadioGroup],
      template: `<div hamurRadioGroup>
          <span hamurRadioRoot value="a" data-testid="a"></span>
          <span hamurRadioRoot value="b" disabled data-testid="b"></span>
        </div>
        <button data-testid="after"></button>`,
    })
    class Host {}
    const { user } = await render(Host)
    const a = screen.getByTestId('a')
    a.focus()
    a.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    expect(a).toHaveFocus()
    await user.tab()
    expect(screen.getByTestId('after')).toHaveFocus()
    await user.tab({ shift: true })
    expect(a).toHaveFocus()
    expect(a).toHaveAttribute('aria-checked', 'false')
  })

  it('forwards the checked radio input to inputRef, and moves it when the ref changes', async () => {
    @Component({
      imports: [Radio, RadioGroup],
      template: `<div hamurRadioGroup defaultValue="b" [inputRef]="ref()">
        <span hamurRadioRoot value="a"></span>
        <span hamurRadioRoot value="b"></span>
      </div>`,
    })
    class Host {
      oldRef = { current: null as HTMLInputElement | null }
      newRef = { current: null as HTMLInputElement | null }
      ref = signal<{ current: HTMLInputElement | null } | undefined>(this.oldRef)
    }
    const { component, flush } = await render(Host)
    const forwarded = component.oldRef.current
    expect(forwarded).toHaveAttribute('value', 'b')
    component.ref.set(component.newRef)
    await flush()
    expect(component.oldRef.current).toBe(null)
    expect(component.newRef.current).toBe(forwarded)
    component.ref.set(undefined)
    await flush()
    expect(component.newRef.current).toBe(null)
  })

  it('calls a callback inputRef and detaches the previous one when it changes', async () => {
    const cleanup = vi.fn()
    const oldRef = vi.fn((element: HTMLInputElement | null) => (element ? cleanup : undefined))
    const newRef = vi.fn()
    @Component({
      imports: [Radio, RadioGroup],
      template: `<div hamurRadioGroup defaultValue="a" [inputRef]="ref()">
        <span hamurRadioRoot value="a"></span>
      </div>`,
    })
    class Host {
      ref = signal<(element: HTMLInputElement | null) => unknown>(oldRef)
    }
    const { component, flush } = await render(Host)
    const forwarded = oldRef.mock.lastCall?.[0]
    expect(forwarded).toHaveAttribute('value', 'a')
    oldRef.mockClear()
    component.ref.set(newRef)
    await flush()
    expect(newRef).toHaveBeenLastCalledWith(forwarded)
    expect(cleanup).toHaveBeenCalledTimes(1)
    expect(oldRef).not.toHaveBeenCalled()
  })
})

describe('Radio back-to-back events (zoneless)', () => {
  it('starts each click from the value the previous one set, for a controlled group', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [Radio, RadioGroup],
      template: `<div
        hamurRadioGroup
        [value]="value()"
        (valueChange)="value.set($event.value); onChange($event.value)"
      >
        <span hamurRadioRoot value="a" data-testid="a"></span>
        <span hamurRadioRoot value="b" data-testid="b"></span>
        <span hamurRadioRoot value="c" data-testid="c"></span>
      </div>`,
    })
    class Host {
      value = signal('a')
      onChange = onChange
    }
    const { component, flush, container } = await render(Host)
    screen.getByTestId('b').click()
    // Checked by the first click, so a native radio does not change again.
    screen.getByTestId('b').click()
    screen.getByTestId('c').click()
    screen.getByTestId('b').click()
    await flush()
    expect(onChange.mock.calls.map((call) => call[0])).toEqual(['b', 'c', 'b'])
    expect(component.value()).toBe('b')
    expect(screen.getByTestId('b')).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByTestId('a')).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByTestId('c')).toHaveAttribute('aria-checked', 'false')
    expect(Array.from(container.querySelectorAll('input')).map((radio) => radio.checked)).toEqual([
      false,
      true,
      false,
    ])
  })

  it('goes back to the prop when a controlled group does not take the change', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [Radio, RadioGroup],
      template: `<div hamurRadioGroup value="a" (valueChange)="onChange($event.value)">
        <span hamurRadioRoot value="a" data-testid="a"></span>
        <span hamurRadioRoot value="b" data-testid="b"></span>
      </div>`,
    })
    class Host {
      onChange = onChange
    }
    const { flush, container } = await render(Host)
    screen.getByTestId('b').click()
    await flush()
    expect(screen.getByTestId('a')).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByTestId('b')).toHaveAttribute('aria-checked', 'false')
    expect(Array.from(container.querySelectorAll('input')).map((radio) => radio.checked)).toEqual([
      true,
      false,
    ])
    screen.getByTestId('b').click()
    await flush()
    expect(onChange.mock.calls.map((call) => call[0])).toEqual(['b', 'b'])
  })
})

describe('RadioGroup in a Field and a Fieldset', () => {
  it('marks the field filled and dirty from the group value, and passes its name on', async () => {
    @Component({
      imports: [Radio, RadioGroup, Field],
      template: `<div hamurFieldRoot name="choice" data-testid="field">
        <div hamurRadioGroup>
          <span hamurRadioRoot value="a" data-testid="a"></span>
        </div>
      </div>`,
    })
    class Host {}
    const { user, container } = await render(Host)
    const field = screen.getByTestId('field')
    expect(field).not.toHaveAttribute('data-filled')
    expect(container.querySelector('input')!.name).toBe('choice')
    await user.click(screen.getByTestId('a'))
    expect(field).toHaveAttribute('data-filled')
    expect(field).toHaveAttribute('data-dirty')
  })

  // Translated: upstream renders `<Fieldset.Root render={<RadioGroup />}>`.
  it('labels the radio group from the fieldset legend', async () => {
    @Component({
      imports: [Radio, RadioGroup, Field, Fieldset],
      template: `<div hamurFieldRoot name="test">
        <fieldset hamurFieldsetRoot hamurRadioGroup>
          <legend hamurFieldsetLegend>Legend</legend>
          <div hamurFieldItem><span hamurRadioRoot value="a"></span></div>
        </fieldset>
      </div>`,
    })
    class Host {}
    await render(Host)
    const legend = screen.getByText('Legend')
    expect(screen.getByRole('radiogroup').getAttribute('aria-labelledby')).toBe(legend.id)
  })

  // Translated: upstream also toggles a static `aria-labelledby` attribute, which a part reads once.
  it('updates label precedence without retaining replaced or unmounted ids', async () => {
    @Component({
      imports: [Radio, RadioGroup, Field, Fieldset],
      template: `
        <div hamurFieldRoot name="choice">
          @if (showFieldLabel()) {
            @for (id of [fieldLabel()]; track id) {
              <span hamurFieldLabel nativeLabel="false" [id]="id">Field label</span>
            }
          }
          <fieldset hamurFieldsetRoot>
            @if (showLegend()) {
              @for (id of [legend()]; track id) {
                <legend hamurFieldsetLegend [id]="id">Legend</legend>
              }
            }
            <div hamurRadioGroup><span hamurRadioRoot value="a"></span></div>
          </fieldset>
        </div>
      `,
    })
    class Host {
      fieldLabel = signal('field-label-a')
      showFieldLabel = signal(true)
      legend = signal('legend-a')
      showLegend = signal(true)
    }
    const { component, flush } = await render(Host)
    const group = screen.getByRole('radiogroup')
    expect(group).toHaveAttribute('aria-labelledby', 'field-label-a')
    component.showFieldLabel.set(false)
    await flush()
    expect(group).toHaveAttribute('aria-labelledby', 'legend-a')
    component.fieldLabel.set('field-label-b')
    component.showFieldLabel.set(true)
    await flush()
    expect(group).toHaveAttribute('aria-labelledby', 'field-label-b')
    component.showFieldLabel.set(false)
    await flush()
    expect(group).toHaveAttribute('aria-labelledby', 'legend-a')
    component.showLegend.set(false)
    await flush()
    expect(group).not.toHaveAttribute('aria-labelledby')
    component.legend.set('legend-b')
    component.showLegend.set(true)
    await flush()
    expect(group).toHaveAttribute('aria-labelledby', 'legend-b')
    component.showLegend.set(false)
    await flush()
    expect(group).not.toHaveAttribute('aria-labelledby')
  })
})

describe('RadioGroup form values (translated portals)', () => {
  it('includes a group fully portaled outside the form element in formSubmit', async () => {
    const onSubmit = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    @Component({
      imports: [Radio, RadioGroup, Field, Form, TestPortalTo],
      template: `<form hamurForm (formSubmit)="onSubmit($event.values)">
        <ng-template [testPortalTo]="container">
          <div hamurFieldRoot name="choice">
            <div hamurRadioGroup defaultValue="a">
              <span hamurRadioRoot value="a"></span>
              <span hamurRadioRoot value="b"></span>
            </div>
          </div>
        </ng-template>
        <button type="submit">Submit</button>
      </form>`,
    })
    class Host {
      container = container
      onSubmit = onSubmit
    }
    const { user } = await render(Host)
    await user.click(screen.getByText('Submit'))
    expect(onSubmit.mock.calls[0][0]).toEqual({ choice: 'a' })
    container.remove()
  })

  it.skipIf(isJSDOM)(
    'includes a context-portaled radio without native form association in formSubmit',
    async () => {
      const onSubmit = vi.fn()
      const container = document.createElement('div')
      document.body.append(container)
      @Component({
        imports: [Radio, RadioGroup, Field, Form, TestPortalTo],
        template: `<form hamurForm (formSubmit)="onSubmit($event.values)" data-testid="form">
          <div hamurFieldRoot name="choice">
            <div hamurRadioGroup defaultValue="a">
              <ng-template [testPortalTo]="container"
                ><span hamurRadioRoot value="a"></span
              ></ng-template>
            </div>
          </div>
          <button type="submit">Submit</button>
        </form>`,
      })
      class Host {
        container = container
        onSubmit = onSubmit
      }
      const { user } = await render(Host)
      const form = screen.getByTestId('form') as HTMLFormElement
      // Native submission omits the portaled radio since it has no DOM form association.
      expect(new FormData(form).getAll('choice')).toEqual([])
      await user.click(screen.getByText('Submit'))
      expect(onSubmit.mock.calls[0][0]).toEqual({ choice: 'a' })
      container.remove()
    },
  )
})
