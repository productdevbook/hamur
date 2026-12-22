import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { ColorPicker } from '../src/color-picker'
import { ColorSwatchPicker } from '../src/color-swatch-picker'
import { DirectionProvider } from '../src/direction-provider'
import { Field } from '../src/field'
import { fireEvent, flush, render, screen } from './helpers'

const ITEMS = `<span hamurColorSwatchPickerItem value="#ff0000" aria-label="Red" data-testid="red"></span>
  <span hamurColorSwatchPickerItem value="#00ff00" aria-label="Green" data-testid="green"></span>
  <span hamurColorSwatchPickerItem value="#0000ff" aria-label="Blue" data-testid="blue"></span>`

describe('ColorSwatchPicker idioms', () => {
  it('exposes the parts through exportAs and applies className and styleFn to the Root', async () => {
    @Component({
      imports: [ColorSwatchPicker],
      template: `<div
        hamurColorSwatchPickerRoot
        #g="hamurColorSwatchPickerRoot"
        aria-label="Presets"
        disabled
        readOnly
        required
        class="own"
        [className]="className"
        [styleFn]="styleFn"
        data-testid="group"
      >
        <span hamurColorSwatchPickerItem #i="hamurColorSwatchPickerItem" value="#ff0000"></span>
        <output data-testid="out">{{ g && i ? 'both' : 'none' }}</output>
      </div>`,
    })
    class Host {
      className = (state: { required: boolean }) => (state.required ? 'req' : 'opt')
      styleFn = (state: { readOnly: boolean }) => ({ '--r': state.readOnly ? '1' : '0' })
    }
    await render(Host)
    const group = screen.getByTestId('group')
    expect(group).toHaveClass('own', 'req')
    expect(group.style.getPropertyValue('--r')).toBe('1')
    expect(group).toHaveAttribute('role', 'radiogroup')
    expect(group).toHaveAttribute('aria-required', 'true')
    expect(group).toHaveAttribute('aria-readonly', 'true')
    expect(group).toHaveAttribute('aria-disabled', 'true')
    expect(group).toHaveAttribute('data-disabled')
    expect(group).toHaveAttribute('data-readonly')
    expect(group).toHaveAttribute('data-required')
    expect(screen.getByTestId('out').textContent).toBe('both')
  })

  it('keeps what the template wrote on the items and names them from their color', async () => {
    @Component({
      imports: [ColorSwatchPicker],
      template: `<div hamurColorSwatchPickerRoot aria-label="Presets" [defaultValue]="'#00ff00'">
        <span
          hamurColorSwatchPickerItem
          value="#ff0000"
          class="item"
          [class.extra]="true"
          title="first"
          data-testid="first"
          [className]="className"
          [styleFn]="styleFn"
        ></span>
        <span hamurColorSwatchPickerItem value="#00ff00" data-testid="second"></span>
        <button
          hamurColorSwatchPickerItem
          value="#0000ff"
          nativeButton
          data-testid="third"
        ></button>
        <span
          hamurColorSwatchPickerItem
          value="#ffff00"
          aria-labelledby="outside"
          data-testid="fourth"
        ></span>
        <p id="outside">Outside</p>
      </div>`,
    })
    class Host {
      className = (state: { checked: boolean }) => (state.checked ? 'on' : 'off')
      styleFn = (state: { disabled: boolean }) => ({ '--d': state.disabled ? '1' : '0' })
    }
    await render(Host)
    const first = screen.getByTestId('first')
    expect(first).toHaveClass('item', 'extra', 'off')
    expect(first).toHaveAttribute('title', 'first')
    expect(first.style.getPropertyValue('--d')).toBe('0')
    expect(first.style.getPropertyValue('--color')).toBe('rgb(255 0 0)')
    expect(first).toHaveAttribute('role', 'radio')
    expect(first).toHaveAttribute('aria-checked', 'false')
    expect(first).toHaveAttribute('data-unchecked')
    expect(first.getAttribute('aria-label')).toBeTruthy()
    const second = screen.getByTestId('second')
    expect(second).toHaveAttribute('aria-checked', 'true')
    expect(second).toHaveAttribute('data-checked')
    expect(second).toHaveAttribute('tabindex', '0')
    expect(first).toHaveAttribute('tabindex', '-1')
    expect(screen.getByTestId('third')).toHaveAttribute('type', 'button')
    expect(first).not.toHaveAttribute('type')
    expect(screen.getByTestId('fourth')).not.toHaveAttribute('aria-label')
    expect(screen.getByTestId('fourth')).toHaveAttribute('aria-labelledby', 'outside')
  })

  it('names the items with labels, getColorName and locale', async () => {
    @Component({
      imports: [ColorSwatchPicker],
      template: `<div
          hamurColorSwatchPickerRoot
          aria-label="a"
          [getColorName]="name"
          data-testid="a"
        >
          <span hamurColorSwatchPickerItem value="#ff0000" data-testid="a1"></span>
        </div>
        <div
          hamurColorSwatchPickerRoot
          aria-label="b"
          locale="de-DE"
          [labels]="labels"
          data-testid="b"
        >
          <span hamurColorSwatchPickerItem value="#ff000080" data-testid="b1"></span>
        </div>`,
    })
    class Host {
      name = () => 'Mine'
      labels = { transparentColorName: 'Durchsichtig {color} {percent}' }
    }
    await render(Host)
    expect(screen.getByTestId('a1')).toHaveAttribute('aria-label', 'Mine')
    const text = screen.getByTestId('b1').getAttribute('aria-label')!
    expect(text).toContain('Durchsichtig')
    expect(text.replace(/\s/g, ' ')).toContain(
      new Intl.NumberFormat('de-DE', { style: 'percent' }).format(0.5).replace(/\s/g, ' '),
    )
  })

  it('checks an item with a press or the arrow keys, reports it, and wraps with loopFocus', async () => {
    const changes: any[] = []
    @Component({
      imports: [ColorSwatchPicker],
      template: `<div
        hamurColorSwatchPickerRoot
        aria-label="Presets"
        defaultValue="#ff0000"
        [loopFocus]="loop()"
        (valueChange)="changes.push($event)"
      >
        ${ITEMS}
      </div>`,
    })
    class Host {
      changes = changes
      loop = signal(true)
    }
    const { user, component } = await render(Host)
    const red = screen.getByTestId('red')
    const green = screen.getByTestId('green')
    const blue = screen.getByTestId('blue')
    await user.click(blue)
    expect(changes.at(-1).value).toBe('#0000ff')
    expect(changes.at(-1).details.reason).toBe('item-press')
    expect(changes.at(-1).details.event).toBeInstanceOf(Event)
    expect(blue).toHaveAttribute('aria-checked', 'true')
    await user.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(red)
    expect(changes.at(-1).value).toBe('#ff0000')
    expect(changes.at(-1).details.reason).toBe('keyboard')
    await user.keyboard('{ArrowDown}')
    expect(document.activeElement).toBe(green)
    component.loop.set(false)
    await flush()
    await user.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(blue)
    const count = changes.length
    await user.keyboard('{ArrowRight}')
    expect(changes).toHaveLength(count)
    expect(document.activeElement).toBe(blue)
  })

  it('follows the text direction with the arrow keys', async () => {
    @Component({
      imports: [ColorSwatchPicker, DirectionProvider],
      template: `<div hamurDirectionProvider direction="rtl">
        <div hamurColorSwatchPickerRoot aria-label="Presets" defaultValue="#ff0000">${ITEMS}</div>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    await user.click(screen.getByTestId('red'))
    await user.keyboard('{ArrowLeft}')
    expect(document.activeElement).toBe(screen.getByTestId('green'))
  })

  it('does not change a color that the parent keeps, and goes back to it', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [ColorSwatchPicker],
      template: `<div
        hamurColorSwatchPickerRoot
        aria-label="Presets"
        [value]="value()"
        (valueChange)="onChange($event.value)"
      >
        ${ITEMS}
      </div>`,
    })
    class Host {
      value = signal<string | null>('#ff0000')
      onChange = onChange
    }
    const { user, component } = await render(Host)
    await user.click(screen.getByTestId('green'))
    expect(onChange).toHaveBeenCalledWith('#00ff00')
    expect(screen.getByTestId('red')).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByTestId('green')).toHaveAttribute('aria-checked', 'false')
    component.value.set('#0000ff')
    await flush()
    expect(screen.getByTestId('blue')).toHaveAttribute('aria-checked', 'true')
    component.value.set(null)
    await flush()
    expect(screen.getByTestId('red')).toHaveAttribute('tabindex', '0')
  })

  it('does not report a change that is canceled', async () => {
    @Component({
      imports: [ColorSwatchPicker],
      template: `<div
        hamurColorSwatchPickerRoot
        aria-label="Presets"
        defaultValue="#ff0000"
        (valueChange)="$event.details.cancel()"
      >
        ${ITEMS}
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    await user.click(screen.getByTestId('green'))
    expect(screen.getByTestId('red')).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByTestId('green')).toHaveAttribute('aria-checked', 'false')
  })

  it('ignores presses and keys while disabled or read only, and skips a disabled item', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [ColorSwatchPicker],
      template: `<div
          hamurColorSwatchPickerRoot
          aria-label="a"
          disabled
          defaultValue="#ff0000"
          (valueChange)="onChange($event)"
        >
          ${ITEMS}
        </div>
        <div
          hamurColorSwatchPickerRoot
          aria-label="b"
          readOnly
          defaultValue="#ff0000"
          (valueChange)="onChange($event)"
        >
          <span hamurColorSwatchPickerItem value="#ff0000" data-testid="r1"></span>
          <span hamurColorSwatchPickerItem value="#00ff00" data-testid="r2"></span>
        </div>
        <div
          hamurColorSwatchPickerRoot
          aria-label="c"
          defaultValue="#ff0000"
          (valueChange)="onChange($event)"
        >
          <span hamurColorSwatchPickerItem value="#ff0000" data-testid="c1"></span>
          <span hamurColorSwatchPickerItem value="#00ff00" disabled data-testid="c2"></span>
          <span hamurColorSwatchPickerItem value="#0000ff" data-testid="c3"></span>
        </div>`,
    })
    class Host {
      onChange = onChange
    }
    const { user } = await render(Host)
    await user.click(screen.getByTestId('green'))
    expect(screen.getByTestId('green')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('green')).toHaveAttribute('data-disabled')
    await user.click(screen.getByTestId('r2'))
    expect(screen.getByTestId('r2')).not.toHaveAttribute('aria-disabled')
    expect(onChange).not.toHaveBeenCalled()
    await user.click(screen.getByTestId('c1'))
    await user.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(screen.getByTestId('c3'))
    expect(screen.getByTestId('c2')).toHaveAttribute('data-disabled')
  })

  it('submits the color with the form, resets to the default and takes an autofill', async () => {
    const refs: (HTMLInputElement | null)[] = []
    const changes: any[] = []
    @Component({
      imports: [ColorSwatchPicker],
      template: `<form id="f" data-testid="form"></form>
        <div
          hamurColorSwatchPickerRoot
          aria-label="Presets"
          name="color"
          form="f"
          required
          defaultValue="#ff0000"
          [inputRef]="ref"
          (valueChange)="changes.push($event)"
        >
          ${ITEMS}
        </div>`,
    })
    class Host {
      ref = (element: HTMLInputElement | null) => refs.push(element)
      changes = changes
    }
    const { user } = await render(Host)
    const form = screen.getByTestId('form') as HTMLFormElement
    const hidden = document.querySelector('input[name="color"]') as HTMLInputElement
    expect(hidden).not.toBeNull()
    expect(refs[0]).toBe(hidden)
    expect(hidden.value).toBe('#ff0000')
    expect(hidden).toHaveAttribute('aria-hidden', 'true')
    expect(hidden).toHaveAttribute('tabindex', '-1')
    expect(hidden).toHaveAttribute('form', 'f')
    expect(Array.from(new FormData(form).entries())).toEqual([['color', '#ff0000']])
    expect(hidden).toBeRequired()
    expect(screen.getByRole('radiogroup')).toHaveAttribute('aria-required', 'true')
    expect(screen.getByRole('radiogroup').nextElementSibling).toBe(hidden)
    await user.click(screen.getByTestId('green'))
    expect(hidden.value).toBe('#00ff00')
    form.reset()
    await new Promise((resolve) => setTimeout(resolve, 0))
    await flush()
    expect(screen.getByTestId('red')).toHaveAttribute('aria-checked', 'true')
    expect(changes.at(-1).value).toBe('#ff0000')
    expect(changes.at(-1).details.reason).toBe('none')
    hidden.value = '#0000ff'
    await fireEvent.input(hidden)
    await fireEvent.change(hidden)
    expect(screen.getByTestId('blue')).toHaveAttribute('aria-checked', 'true')
    expect(changes.at(-1).details.reason).toBe('none')
    hidden.value = 'not a color'
    await fireEvent.input(hidden)
    await fireEvent.change(hidden)
    expect(screen.getByTestId('blue')).toHaveAttribute('aria-checked', 'true')
    hidden.focus()
    expect(document.activeElement).toBe(screen.getByTestId('blue'))
  })

  it('shows the state of a Field, names the group with its label and validates on blur', async () => {
    const validate = vi.fn((value: unknown) => (value === '#00ff00' ? 'No green' : null))
    @Component({
      imports: [Field, ColorSwatchPicker],
      template: `<div
        hamurFieldRoot
        name="swatch"
        validationMode="onBlur"
        [validate]="validate"
        data-testid="field"
      >
        <span hamurFieldLabel data-testid="label">Color</span>
        <div hamurColorSwatchPickerRoot data-testid="group">${ITEMS}</div>
        <p hamurFieldDescription data-testid="description">Pick one</p>
        <button data-testid="after">after</button>
      </div>`,
    })
    class Host {
      validate = validate
    }
    const { user } = await render(Host)
    const group = screen.getByTestId('group')
    const field = screen.getByTestId('field')
    const hidden = field.querySelector('input[name="swatch"]') as HTMLInputElement
    expect(hidden).not.toBeNull()
    expect(hidden).toHaveAttribute('aria-describedby', screen.getByTestId('description').id)
    expect(group).toHaveAttribute('aria-labelledby', screen.getByTestId('label').id)
    expect(group).not.toHaveAttribute('aria-invalid')
    await user.click(screen.getByTestId('green'))
    expect(group).toHaveAttribute('data-dirty')
    expect(group).toHaveAttribute('data-filled')
    await user.click(screen.getByTestId('after'))
    expect(group).toHaveAttribute('data-touched')
    expect(validate).toHaveBeenCalledWith('#00ff00', expect.anything())
    expect(group).toHaveAttribute('data-invalid')
    expect(hidden).toHaveAttribute('aria-invalid', 'true')
  })

  it('is disabled by its Field', async () => {
    @Component({
      imports: [Field, ColorSwatchPicker],
      template: `<div hamurFieldRoot disabled>
        <div hamurColorSwatchPickerRoot aria-label="Presets" data-testid="group">${ITEMS}</div>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('group')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('red')).toHaveAttribute('aria-disabled', 'true')
  })

  it('reads and sets the color of the ColorPicker it is in, with no hidden input of its own', async () => {
    const changes: any[] = []
    @Component({
      imports: [ColorPicker, ColorSwatchPicker],
      template: `<form data-testid="form">
        <div
          hamurColorPickerRoot
          name="picked"
          defaultValue="#ff0000"
          locale="en-US"
          (valueChange)="changes.push($event)"
        >
          <div hamurColorSwatchPickerRoot aria-label="Presets" name="own" data-testid="group">
            ${ITEMS}
          </div>
        </div>
      </form>`,
    })
    class Host {
      changes = changes
    }
    const { user } = await render(Host)
    const form = screen.getByTestId('form') as HTMLFormElement
    expect(form.querySelector('input[name="own"]')).toBeNull()
    expect(screen.getByTestId('red')).toHaveAttribute('aria-checked', 'true')
    await user.click(screen.getByTestId('blue'))
    expect(screen.getByTestId('blue')).toHaveAttribute('aria-checked', 'true')
    expect(changes.at(-1).value.toLowerCase()).toContain('#0000ff')
    expect(Array.from(new FormData(form).entries()).map(([name]) => name)).toEqual(['picked'])
  })

  it('throws for an item outside a Root', async () => {
    @Component({
      imports: [ColorSwatchPicker],
      template: `<span hamurColorSwatchPickerItem value="#ff0000"></span>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(/ColorSwatchPicker parts must be placed within/)
  })
})
