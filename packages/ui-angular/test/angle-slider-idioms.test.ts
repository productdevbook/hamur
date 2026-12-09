import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { AngleSlider } from '../src/angle-slider'
import { Field } from '../src/field'
import { fireEvent, flush, render, screen } from './helpers'

// jsdom has no pointer capture.
Element.prototype.setPointerCapture ??= () => {}
Element.prototype.hasPointerCapture ??= () => false
Element.prototype.releasePointerCapture ??= () => {}

const box = (element: Element) => {
  element.getBoundingClientRect = () =>
    ({ x: 0, y: 0, left: 0, top: 0, right: 100, bottom: 100, width: 100, height: 100 }) as DOMRect
}

describe('AngleSlider idioms', () => {
  it('exposes the parts through exportAs with their state', async () => {
    @Component({
      imports: [AngleSlider],
      template: `<div hamurAngleSliderRoot #r="hamurAngleSliderRoot" [defaultValue]="90" disabled>
        <div hamurAngleSliderControl #c="hamurAngleSliderControl">
          <div hamurAngleSliderThumb #t="hamurAngleSliderThumb"></div>
        </div>
        <output data-testid="out"
          >{{ r.state().value }}|{{ r.state().dragging }}|{{ r.state().disabled }}</output
        >
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('out').textContent).toBe('90|false|true')
  })

  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    @Component({
      imports: [AngleSlider],
      template: `<div
        hamurAngleSliderRoot
        class="a"
        [class.b]="true"
        [style.color]="color()"
        data-extra="x"
        [attr.data-bound]="color()"
        data-testid="root"
      >
        <div hamurAngleSliderLabel class="l" title="label" data-testid="label">Angle</div>
        <div hamurAngleSliderControl class="c" title="control" data-testid="control">
          <div hamurAngleSliderIndicator class="i" title="indicator" data-testid="indicator"></div>
          <div
            hamurAngleSliderMarker
            [value]="45"
            class="m"
            title="marker"
            data-testid="marker"
          ></div>
          <div hamurAngleSliderThumb class="t" title="thumb" data-testid="thumb"></div>
        </div>
        <output hamurAngleSliderValue class="v" title="value" data-testid="value"></output>
      </div>`,
    })
    class Host {
      color = color
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveClass('a', 'b')
    expect(root.style.color).toBe('red')
    expect(root).toHaveAttribute('data-extra', 'x')
    expect(root).toHaveAttribute('data-bound', 'red')
    expect(root).toHaveAttribute('role', 'group')
    expect(root.style.getPropertyValue('--angle-slider-angle')).toBe('0deg')
    color.set('blue')
    await flush()
    expect(root.style.color).toBe('blue')
    expect(root).toHaveAttribute('data-bound', 'blue')
    for (const [id, name] of [
      ['label', 'l'],
      ['control', 'c'],
      ['indicator', 'i'],
      ['marker', 'm'],
      ['thumb', 't'],
      ['value', 'v'],
    ]) {
      expect(screen.getByTestId(id)).toHaveClass(name!)
      expect(screen.getByTestId(id)).toHaveAttribute('title', id)
    }
    expect(screen.getByTestId('marker')).toHaveAttribute('aria-hidden', 'true')
    expect(root).not.toHaveAttribute('hamurAngleSliderRoot')
  })

  it('takes the function forms of className and styleFn on every part', async () => {
    @Component({
      imports: [AngleSlider],
      template: `<div
        hamurAngleSliderRoot
        [defaultValue]="30"
        [className]="cls"
        [styleFn]="sty"
        data-testid="root"
      >
        <div hamurAngleSliderLabel [className]="cls" [styleFn]="sty" data-testid="label"></div>
        <div hamurAngleSliderControl [className]="cls" [styleFn]="sty" data-testid="control">
          <div hamurAngleSliderIndicator [className]="cls" [styleFn]="sty" data-testid="ind"></div>
          <div
            hamurAngleSliderMarker
            [value]="30"
            [className]="markerCls"
            data-testid="marker"
          ></div>
          <div hamurAngleSliderThumb [className]="cls" [styleFn]="sty" data-testid="thumb"></div>
        </div>
        <output
          hamurAngleSliderValue
          [className]="cls"
          [styleFn]="sty"
          data-testid="value"
        ></output>
      </div>`,
    })
    class Host {
      cls = (state: { value: number; dragging: boolean }) => `v${state.value}-${state.dragging}`
      sty = (state: { value: number }) => ({ '--seen': String(state.value) })
      markerCls = (state: { active: boolean; filled: boolean }) => `${state.active}-${state.filled}`
    }
    await render(Host)
    for (const id of ['root', 'label', 'control', 'ind', 'thumb', 'value']) {
      expect(screen.getByTestId(id)).toHaveClass('v30-false')
      expect(screen.getByTestId(id).style.getPropertyValue('--seen')).toBe('30')
    }
    expect(screen.getByTestId('marker')).toHaveClass('true-true')
  })

  it('reads the number and boolean inputs as attributes, and normalises the value', async () => {
    @Component({
      imports: [AngleSlider],
      template: `<div
          hamurAngleSliderRoot
          defaultValue="95"
          step="15"
          largeStep="45"
          disabled
          data-testid="root"
        >
          <div hamurAngleSliderControl><div hamurAngleSliderThumb></div></div>
        </div>
        <div hamurAngleSliderRoot [value]="-90" aria-label="wrapped" data-testid="wrapped">
          <div hamurAngleSliderControl><div hamurAngleSliderThumb></div></div>
        </div>
        <div hamurAngleSliderRoot [defaultValue]="null" data-testid="empty">
          <div hamurAngleSliderControl><div hamurAngleSliderThumb></div></div>
        </div>`,
    })
    class Host {}
    await render(Host)
    const [first, second, third] = screen.getAllByRole('slider') as HTMLInputElement[]
    expect(first).toHaveAttribute('step', '15')
    expect(first).toHaveAttribute('max', '345')
    expect(first.value).toBe('90')
    expect(first).toBeDisabled()
    expect(screen.getByTestId('root')).toHaveAttribute('data-disabled')
    expect(second!.value).toBe('270')
    expect(third!.value).toBe('0')
  })

  it('reports each change with its reason and event, commits it, and keeps a controlled value', async () => {
    const changes: any[] = []
    const commits: any[] = []
    @Component({
      imports: [AngleSlider],
      template: `<div
        hamurAngleSliderRoot
        [value]="value()"
        name="angle"
        (valueChange)="changes.push($event)"
        (valueCommitted)="commits.push($event)"
      >
        <div hamurAngleSliderControl><div hamurAngleSliderThumb></div></div>
      </div>`,
    })
    class Host {
      value = signal(10)
      changes = changes
      commits = commits
    }
    const { user, component } = await render(Host)
    const input = screen.getByRole('slider') as HTMLInputElement
    await user.click(input)
    await user.keyboard('{ArrowRight}')
    expect(changes).toHaveLength(1)
    expect(changes[0].value).toBe(11)
    expect(changes[0].details.reason).toBe('keyboard')
    expect(changes[0].details.event).toBeInstanceOf(Event)
    expect(commits).toHaveLength(1)
    expect(commits[0].value).toBe(11)
    expect(commits[0].details.reason).toBe('keyboard')
    expect(input.value).toBe('10')
    component.value.set(40)
    await flush()
    expect(input.value).toBe('40')
    await user.keyboard('{PageUp}')
    expect(changes.at(-1).value).toBe(55)
    await user.keyboard('{Home}')
    expect(changes.at(-1).value).toBe(0)
  })

  it('does not report a change the parent cancels, and an uncontrolled slider takes the rest', async () => {
    const changes: any[] = []
    @Component({
      imports: [AngleSlider],
      template: `<div
        hamurAngleSliderRoot
        [defaultValue]="20"
        (valueChange)="changes.push($event); $event.details.cancel()"
        (valueCommitted)="commits.push($event)"
      >
        <div hamurAngleSliderControl><div hamurAngleSliderThumb></div></div>
      </div>`,
    })
    class Host {
      changes = changes
      commits: unknown[] = []
    }
    const { user, component } = await render(Host)
    const input = screen.getByRole('slider') as HTMLInputElement
    await user.click(input)
    await user.keyboard('{ArrowRight}')
    expect(changes).toHaveLength(1)
    expect(input.value).toBe('20')
    expect(component.commits).toHaveLength(0)
  })

  it('treats a native input event on the range as a change and gives the input to inputRef', async () => {
    const changes: any[] = []
    const refs: (HTMLInputElement | null)[] = []
    @Component({
      imports: [AngleSlider],
      template: `<div hamurAngleSliderRoot [defaultValue]="20" (valueChange)="changes.push($event)">
        <div hamurAngleSliderControl>
          <div hamurAngleSliderThumb [inputRef]="ref"></div>
        </div>
      </div>`,
    })
    class Host {
      changes = changes
      ref = (element: HTMLInputElement | null) => refs.push(element)
    }
    await render(Host)
    const input = screen.getByRole('slider') as HTMLInputElement
    expect(refs[0]).toBe(input)
    input.value = '45'
    await fireEvent.input(input)
    expect(changes).toHaveLength(1)
    expect(changes[0].value).toBe(45)
    expect(changes[0].details.reason).toBe('input-change')
    expect(input).toHaveAttribute('aria-valuenow', '45')
  })

  it('moves the value to a press and a drag on the control, and commits on release', async () => {
    const changes: any[] = []
    const commits: any[] = []
    @Component({
      imports: [AngleSlider],
      template: `<div
        hamurAngleSliderRoot
        [defaultValue]="0"
        (valueChange)="changes.push($event)"
        (valueCommitted)="commits.push($event)"
        data-testid="root"
      >
        <div hamurAngleSliderControl data-testid="control">
          <div hamurAngleSliderThumb data-testid="thumb"></div>
        </div>
      </div>`,
    })
    class Host {
      changes = changes
      commits = commits
    }
    await render(Host)
    const control = screen.getByTestId('control')
    box(control)
    const press = { clientX: 100, clientY: 50, button: 0, pointerId: 1, isPrimary: true }
    await fireEvent.pointerDown(control, press)
    expect(changes.at(-1).value).toBe(90)
    expect(changes.at(-1).details.reason).toBe('track-press')
    expect(screen.getByTestId('root')).toHaveAttribute('data-dragging')
    await fireEvent.pointerMove(document, { ...press, buttons: 1, clientX: 50, clientY: 100 })
    expect(changes.at(-1).value).toBe(180)
    expect(changes.at(-1).details.reason).toBe('drag')
    await fireEvent.pointerUp(document, { ...press, clientX: 50, clientY: 100 })
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-dragging')
    expect(commits.at(-1).value).toBe(180)
    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuenow', '180')
  })

  it('ignores a press on the control while disabled', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [AngleSlider],
      template: `<div hamurAngleSliderRoot disabled (valueChange)="onChange($event)">
        <div hamurAngleSliderControl data-testid="control">
          <div hamurAngleSliderThumb></div>
        </div>
      </div>`,
    })
    class Host {
      onChange = onChange
    }
    await render(Host)
    const control = screen.getByTestId('control')
    box(control)
    await fireEvent.pointerDown(control, {
      clientX: 100,
      clientY: 50,
      button: 0,
      pointerId: 1,
      isPrimary: true,
    })
    expect(onChange).not.toHaveBeenCalled()
  })

  it('puts the thumb attributes on the nested input and gives it the host events', async () => {
    const keydowns: string[] = []
    @Component({
      imports: [AngleSlider],
      template: `<div hamurAngleSliderRoot [defaultValue]="90" name="a" form="f">
          <div hamurAngleSliderControl>
            <div
              hamurAngleSliderThumb
              data-testid="thumb"
              aria-label="Angle"
              aria-describedby="hint"
              aria-valuetext="ninety"
              [tabIndex]="-1"
              (keydown)="keydowns.push($event.key); $event.preventDefault()"
            >
              <span data-testid="content">·</span>
            </div>
          </div>
        </div>
        <p id="hint">Hint</p>`,
    })
    class Host {
      keydowns = keydowns
    }
    const { user } = await render(Host)
    const input = screen.getByRole('slider') as HTMLInputElement
    const thumb = screen.getByTestId('thumb')
    expect(thumb).not.toHaveAttribute('aria-label')
    expect(thumb).not.toHaveAttribute('tabindex')
    expect(input.parentElement).toBe(thumb)
    expect(input.previousElementSibling).toBe(screen.getByTestId('content'))
    expect(input).toHaveAttribute('aria-label', 'Angle')
    expect(input).toHaveAttribute('aria-describedby', 'hint')
    expect(input).toHaveAttribute('aria-valuetext', 'ninety')
    expect(input).toHaveAttribute('tabindex', '-1')
    expect(input).toHaveAttribute('type', 'range')
    expect(input).toHaveAttribute('min', '0')
    expect(input).toHaveAttribute('max', '359')
    expect(input).toHaveAttribute('name', 'a')
    expect(input).toHaveAttribute('form', 'f')
    input.focus()
    await user.keyboard('{ArrowRight}')
    expect(keydowns).toEqual(['ArrowRight'])
    expect(input.value).toBe('90')
  })

  it('spells the value text with the long unit, or with getAriaValueText', async () => {
    @Component({
      imports: [AngleSlider],
      template: `<div hamurAngleSliderRoot [defaultValue]="90" locale="en-US">
          <div hamurAngleSliderControl>
            <div hamurAngleSliderThumb aria-label="a"></div>
          </div>
        </div>
        <div hamurAngleSliderRoot [defaultValue]="45" locale="en-US">
          <div hamurAngleSliderControl>
            <div hamurAngleSliderThumb aria-label="b" [getAriaValueText]="text"></div>
          </div>
        </div>`,
    })
    class Host {
      text = (formatted: string, value: number) => `${value}/${formatted}`
    }
    await render(Host)
    const [a, b] = screen.getAllByRole('slider')
    expect(a).toHaveAttribute('aria-valuetext', '90 degrees')
    expect(b).toHaveAttribute('aria-valuetext', '45/45°')
  })

  it('shows the value as text, with format, locale and a children function', async () => {
    @Component({
      imports: [AngleSlider],
      template: `<div
        hamurAngleSliderRoot
        [defaultValue]="90.5"
        [step]="0.5"
        locale="de-DE"
        [format]="format"
      >
        <output hamurAngleSliderValue data-testid="value"></output>
        <output hamurAngleSliderValue aria-live="polite" data-testid="live"></output>
        <output hamurAngleSliderValue [children]="children" data-testid="custom"></output>
        <div hamurAngleSliderControl><div hamurAngleSliderThumb aria-label="a"></div></div>
      </div>`,
    })
    class Host {
      format = { maximumFractionDigits: 1 }
      children = (formatted: string, value: number) => `${value}=${formatted}`
    }
    await render(Host)
    const expected = new Intl.NumberFormat('de-DE', {
      style: 'unit',
      unit: 'degree',
      unitDisplay: 'narrow',
      maximumFractionDigits: 1,
    }).format(90.5)
    const value = screen.getByTestId('value')
    expect(value.textContent).toBe(expected)
    expect(value).toHaveAttribute('aria-live', 'off')
    expect(screen.getByTestId('live')).toHaveAttribute('aria-live', 'polite')
    expect(screen.getByTestId('custom').textContent).toBe(`90.5=${expected}`)
    expect(value).toHaveAttribute('for', screen.getByRole('slider').id)
  })

  it('names the group and the input with the label, whose id is derived from the root', async () => {
    @Component({
      imports: [AngleSlider],
      template: `<div hamurAngleSliderRoot id="ang" data-testid="root">
          <div hamurAngleSliderLabel id="mine" data-testid="label">Rotation</div>
          <div hamurAngleSliderControl><div hamurAngleSliderThumb></div></div>
        </div>
        <div hamurAngleSliderRoot aria-labelledby="outside" data-testid="other">
          <div hamurAngleSliderControl><div hamurAngleSliderThumb></div></div>
        </div>
        <p id="outside">Outside</p>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('root')).toHaveAttribute('id', 'ang')
    expect(screen.getByTestId('label')).toHaveAttribute('id', 'ang-label')
    expect(screen.getByTestId('root')).toHaveAttribute('aria-labelledby', 'ang-label')
    expect(screen.getByRole('slider', { name: 'Rotation' })).toBeInTheDocument()
    expect(screen.getByTestId('other')).toHaveAttribute('aria-labelledby', 'outside')
    expect(screen.getByRole('slider', { name: 'Outside' })).toBeInTheDocument()
  })

  it('focuses the input when the label is clicked, and keeps the press from selecting text', async () => {
    @Component({
      imports: [AngleSlider],
      template: `<div hamurAngleSliderRoot>
        <div hamurAngleSliderLabel data-testid="label">Rotation</div>
        <div hamurAngleSliderControl><div hamurAngleSliderThumb></div></div>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    const input = screen.getByRole('slider')
    expect(document.activeElement).not.toBe(input)
    await user.click(screen.getByTestId('label'))
    expect(document.activeElement).toBe(input)
    const prevented = await fireEvent.pointerDown(screen.getByTestId('label'))
    expect(prevented).toBe(false)
  })

  it('lays the parts out from the value: indicator, markers and thumb', async () => {
    @Component({
      imports: [AngleSlider],
      template: `<div hamurAngleSliderRoot [defaultValue]="90" data-testid="root">
        <div hamurAngleSliderControl>
          <div hamurAngleSliderIndicator data-testid="indicator"></div>
          <div hamurAngleSliderMarker [value]="45" data-testid="before"></div>
          <div hamurAngleSliderMarker value="90" data-testid="at"></div>
          <div hamurAngleSliderMarker [value]="-90" data-testid="after"></div>
          <div hamurAngleSliderThumb data-testid="thumb"></div>
        </div>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('indicator').style.position).toBe('absolute')
    expect(screen.getByTestId('thumb').style.position).toBe('absolute')
    expect(screen.getByTestId('root').style.getPropertyValue('--angle-slider-angle')).toBe('90deg')
    expect(screen.getByTestId('before')).toHaveAttribute('data-filled')
    expect(screen.getByTestId('before')).not.toHaveAttribute('data-active')
    expect(screen.getByTestId('at')).toHaveAttribute('data-active')
    expect(screen.getByTestId('at')).toHaveAttribute('data-filled')
    expect(screen.getByTestId('after')).not.toHaveAttribute('data-filled')
    expect(screen.getByTestId('after').style.getPropertyValue('--angle-slider-marker-angle')).toBe(
      '270deg',
    )
  })

  it('shows the state of a Field and names the control with its label', async () => {
    const validate = vi.fn((value: unknown) => ((value as number) > 50 ? 'Too far' : null))
    @Component({
      imports: [Field, AngleSlider],
      template: `<div
        hamurFieldRoot
        name="turn"
        validationMode="onBlur"
        [validate]="validate"
        data-testid="field"
      >
        <div hamurAngleSliderRoot [defaultValue]="40" data-testid="slider">
          <div hamurAngleSliderLabel data-testid="label">Turn</div>
          <div hamurAngleSliderControl><div hamurAngleSliderThumb></div></div>
        </div>
        <p hamurFieldDescription data-testid="description">Quarter turn</p>
      </div>`,
    })
    class Host {
      validate = validate
    }
    const { user } = await render(Host)
    const slider = screen.getByTestId('slider')
    const input = screen.getByRole('slider') as HTMLInputElement
    expect(input).toHaveAttribute('name', 'turn')
    expect(input).toHaveAttribute('aria-labelledby', screen.getByTestId('label').id)
    expect(input).toHaveAttribute('aria-describedby', screen.getByTestId('description').id)
    await user.click(input)
    expect(slider).toHaveAttribute('data-focused')
    await user.keyboard('{PageUp}')
    expect(slider).toHaveAttribute('data-dirty')
    expect(input.value).toBe('55')
    await user.tab()
    expect(slider).toHaveAttribute('data-touched')
    expect(slider).not.toHaveAttribute('data-focused')
    expect(validate).toHaveBeenCalledWith(55, expect.anything())
    expect(slider).toHaveAttribute('data-invalid')
    expect(input).toHaveAttribute('aria-invalid', 'true')
  })

  it('is disabled by its Field, and blurs the input when it becomes disabled', async () => {
    @Component({
      imports: [Field, AngleSlider],
      template: `<div hamurFieldRoot disabled>
          <div hamurAngleSliderRoot data-testid="in-field">
            <div hamurAngleSliderControl><div hamurAngleSliderThumb></div></div>
          </div>
        </div>
        <div hamurAngleSliderRoot [disabled]="off()">
          <div hamurAngleSliderControl><div hamurAngleSliderThumb aria-label="x"></div></div>
        </div>`,
    })
    class Host {
      off = signal(false)
    }
    const { component, flush: settle } = await render(Host)
    const [inField, other] = screen.getAllByRole('slider') as HTMLInputElement[]
    expect(inField).toBeDisabled()
    expect(screen.getByTestId('in-field')).toHaveAttribute('data-disabled')
    other!.focus()
    expect(document.activeElement).toBe(other)
    component.off.set(true)
    await settle()
    expect(other).toBeDisabled()
    expect(document.activeElement).not.toBe(other)
  })

  it('throws for a part outside a Root', async () => {
    @Component({
      imports: [AngleSlider],
      template: `<div hamurAngleSliderThumb></div>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(/AngleSlider parts must be placed within/)
  })
})
