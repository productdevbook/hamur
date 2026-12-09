import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Slider } from '../src/slider'
import { fireEvent, render, screen } from './helpers'

// jsdom has no pointer capture.
Element.prototype.setPointerCapture ??= () => {}
Element.prototype.hasPointerCapture ??= () => false
Element.prototype.releasePointerCapture ??= () => {}

describe('Slider idioms', () => {
  it('reports each change with its reason, thumb, event and name, and commits it', async () => {
    const changes: any[] = []
    const commits: any[] = []
    @Component({
      imports: [Slider],
      template: `
        <div
          hamurSliderRoot
          name="level"
          [defaultValue]="[10, 50]"
          (valueChange)="changes.push($event)"
          (valueCommitted)="commits.push($event)"
        >
          <div hamurSliderControl>
            <div hamurSliderTrack>
              <div hamurSliderThumb [index]="0"></div>
              <div hamurSliderThumb [index]="1"></div>
            </div>
          </div>
        </div>
      `,
    })
    class Host {
      changes = changes
      commits = commits
    }
    const { user } = await render(Host)
    const [, second] = screen.getAllByRole('slider') as HTMLInputElement[]
    await user.click(second)
    await user.keyboard('{ArrowLeft}')
    expect(changes).toHaveLength(1)
    expect(changes[0].value).toEqual([10, 49])
    expect(changes[0].details.reason).toBe('keyboard')
    expect(changes[0].details.activeThumbIndex).toBe(1)
    expect(changes[0].details.event).toBeInstanceOf(Event)
    expect((changes[0].details.event.target as any).name).toBe('level')
    expect((changes[0].details.event.target as any).value).toEqual([10, 49])
    expect(commits).toHaveLength(1)
    expect(commits[0].value).toEqual([10, 49])
    expect(commits[0].details.reason).toBe('keyboard')
  })

  it('goes back to the controlled value when the parent does not take the change', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [Slider],
      template: `
        <div hamurSliderRoot [value]="value()" (valueChange)="onChange($event.value)">
          <div hamurSliderControl><div hamurSliderThumb></div></div>
        </div>
      `,
    })
    class Host {
      value = signal(10)
      onChange = onChange
    }
    const { user, component, flush } = await render(Host)
    const input = screen.getByRole('slider') as HTMLInputElement
    await user.click(input)
    await user.keyboard('{ArrowRight}{ArrowRight}')
    expect(onChange.mock.calls.map((call) => call[0])).toEqual([11, 11])
    expect(input.value).toBe('10')
    component.value.set(40)
    await flush()
    expect(input.value).toBe('40')
    await user.keyboard('{ArrowRight}')
    expect(onChange.mock.calls.at(-1)?.[0]).toBe(41)
  })

  it('steps by min, max, step and largeStep, and sorts the thumbs by their position', async () => {
    @Component({
      imports: [Slider],
      template: `
        <div
          hamurSliderRoot
          [defaultValue]="[20, 60]"
          [min]="10"
          [max]="90"
          [step]="5"
          [largeStep]="20"
        >
          <div hamurSliderControl>
            <div hamurSliderTrack>
              <div hamurSliderThumb></div>
              <div hamurSliderThumb></div>
            </div>
          </div>
        </div>
      `,
    })
    class Host {}
    const { user } = await render(Host)
    const [first, second] = screen.getAllByRole('slider') as HTMLInputElement[]
    expect(first).toHaveAttribute('min', '10')
    expect(first).toHaveAttribute('max', '90')
    expect(first).toHaveAttribute('step', '5')
    expect(first).toHaveAttribute('aria-valuetext', '20 start range')
    expect(second).toHaveAttribute('aria-valuetext', '60 end range')
    await user.click(second)
    await user.keyboard('{ArrowRight}')
    expect(second.value).toBe('65')
    await user.keyboard('{PageUp}')
    expect(second.value).toBe('85')
    await user.keyboard('{End}')
    expect(second.value).toBe('90')
    await user.click(first)
    await user.keyboard('{Home}')
    expect(first.value).toBe('10')
  })

  it('formats the value and the value text with format and locale', async () => {
    @Component({
      imports: [Slider],
      template: `
        <div
          hamurSliderRoot
          [defaultValue]="[1234.5, 9876.5]"
          [max]="10000"
          [format]="format"
          locale="de-DE"
        >
          <output hamurSliderValue data-testid="value"></output>
          <output hamurSliderValue data-testid="custom" [children]="children"></output>
          <div hamurSliderControl>
            <div hamurSliderTrack>
              <div hamurSliderThumb [index]="0"></div>
              <div hamurSliderThumb [index]="1" [getAriaValueText]="text"></div>
            </div>
          </div>
        </div>
      `,
    })
    class Host {
      format = { style: 'currency', currency: 'EUR' } as const
      children = (formatted: readonly string[], values: readonly number[]) =>
        `${formatted.length}:${values.join('|')}`
      text = (formatted: string, value: number, index: number) => `${index}/${value}/${formatted}`
    }
    await render(Host)
    const expected = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })
    const first = expected.format(1234.5)
    const second = expected.format(9876.5)
    expect(screen.getByTestId('value').textContent).toBe(`${first} – ${second}`)
    expect(screen.getByTestId('custom')).toHaveTextContent('2:1234.5|9876.5')
    const [one, two] = screen.getAllByRole('slider')
    expect(one).toHaveAttribute('aria-valuetext', `${first} start range`)
    expect(two).toHaveAttribute('aria-valuetext', `1/9876.5/${second}`)
  })

  it('submits the thumbs with the form and sets the aria attributes of the input', async () => {
    @Component({
      imports: [Slider],
      template: `
        <form data-testid="form" id="f"></form>
        <div hamurSliderRoot name="range" form="f" [defaultValue]="[5, 15]">
          <div hamurSliderControl>
            <div hamurSliderTrack>
              <div hamurSliderThumb [index]="0" aria-label="Low" aria-describedby="hint"></div>
              <div hamurSliderThumb [index]="1" [getAriaLabel]="label" [tabIndex]="-1"></div>
            </div>
          </div>
        </div>
        <p id="hint">Hint</p>
      `,
    })
    class Host {
      label = (index: number) => `Thumb ${index}`
    }
    await render(Host)
    const form = screen.getByTestId('form') as HTMLFormElement
    const data = new FormData(form)
    expect(data.getAll('range')).toEqual(['5', '15'])
    const [low, high] = screen.getAllByRole('slider')
    expect(low).toHaveAttribute('form', 'f')
    expect(low).toHaveAttribute('aria-label', 'Low')
    expect(low).toHaveAttribute('aria-describedby', 'hint')
    expect(high).toHaveAttribute('aria-label', 'Thumb 1')
    expect(high).toHaveAttribute('tabindex', '-1')
  })

  it('shows the state of a Field and names the control with its label', async () => {
    const validate = vi.fn((value: unknown) => ((value as number) > 50 ? 'Too loud' : null))
    @Component({
      imports: [Field, Slider],
      template: `
        <div
          hamurFieldRoot
          name="volume"
          validationMode="onBlur"
          [validate]="validate"
          data-testid="field"
        >
          <div hamurSliderRoot [defaultValue]="40" data-testid="slider">
            <div hamurSliderLabel data-testid="label">Volume</div>
            <div hamurSliderControl>
              <div hamurSliderTrack>
                <div hamurSliderThumb data-testid="thumb"></div>
              </div>
            </div>
          </div>
          <p hamurFieldDescription data-testid="description">Keep it down</p>
        </div>
      `,
    })
    class Host {
      validate = validate
    }
    const { user } = await render(Host)
    const slider = screen.getByTestId('slider')
    const input = screen.getByRole('slider') as HTMLInputElement
    expect(input).toHaveAttribute('name', 'volume')
    expect(input).toHaveAttribute('aria-labelledby', screen.getByTestId('label').id)
    expect(input).toHaveAttribute('aria-describedby', screen.getByTestId('description').id)
    await user.click(input)
    expect(slider).toHaveAttribute('data-focused')
    await user.keyboard('{PageUp}')
    expect(slider).toHaveAttribute('data-dirty')
    expect(input.value).toBe('50')
    await user.keyboard('{ArrowRight}')
    await user.tab()
    expect(slider).toHaveAttribute('data-touched')
    expect(slider).not.toHaveAttribute('data-focused')
    expect(validate).toHaveBeenCalledWith(51, expect.anything())
    expect(slider).toHaveAttribute('data-invalid')
    expect(input).toHaveAttribute('aria-invalid', 'true')
  })

  it('disables the whole slider, one thumb, or the slider of a disabled Field', async () => {
    @Component({
      imports: [Field, Slider],
      template: `
        <div hamurSliderRoot [defaultValue]="[1, 2]" [disabled]="rootDisabled()">
          <div hamurSliderControl>
            <div hamurSliderTrack>
              <div hamurSliderThumb [index]="0" disabled data-testid="a"></div>
              <div hamurSliderThumb [index]="1" data-testid="b"></div>
            </div>
          </div>
        </div>
        <div hamurFieldRoot disabled>
          <div hamurSliderRoot [defaultValue]="3" data-testid="in-field">
            <div hamurSliderControl><div hamurSliderThumb></div></div>
          </div>
        </div>
      `,
    })
    class Host {
      rootDisabled = signal(false)
    }
    const { component, flush } = await render(Host)
    const [a, b, field] = screen.getAllByRole('slider') as HTMLInputElement[]
    expect(a).toBeDisabled()
    expect(screen.getByTestId('a')).toHaveAttribute('data-disabled')
    expect(b).not.toBeDisabled()
    expect(field).toBeDisabled()
    expect(screen.getByTestId('in-field')).toHaveAttribute('data-disabled')
    component.rootDisabled.set(true)
    await flush()
    expect(b).toBeDisabled()
  })

  it('treats a native input event on the range as a change, and gives the input to inputRef', async () => {
    const changes: any[] = []
    const refs: (HTMLInputElement | null)[] = []
    @Component({
      imports: [Slider],
      template: `
        <div hamurSliderRoot [defaultValue]="20" (valueChange)="changes.push($event)">
          <div hamurSliderControl>
            <div hamurSliderThumb [inputRef]="ref"></div>
          </div>
        </div>
      `,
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

  it('lays out a vertical slider and applies the state to className and styleFn', async () => {
    @Component({
      imports: [Slider],
      template: `
        <div hamurSliderRoot orientation="vertical" [defaultValue]="25">
          <div hamurSliderControl data-testid="control">
            <div hamurSliderTrack>
              <div hamurSliderIndicator data-testid="indicator"></div>
              <div
                hamurSliderThumb
                data-testid="thumb"
                [className]="className"
                [styleFn]="styleFn"
              ></div>
            </div>
          </div>
        </div>
      `,
    })
    class Host {
      className = (state: { orientation: string; dragging: boolean }) =>
        `${state.orientation}-${state.dragging}`
      styleFn = (state: { orientation: string }) => ({
        color: state.orientation === 'vertical' ? 'red' : 'blue',
      })
    }
    await render(Host)
    const input = screen.getByRole('slider')
    const thumb = screen.getByTestId('thumb')
    expect(input).toHaveAttribute('aria-orientation', 'vertical')
    expect(thumb.style.bottom).toBe('25%')
    expect(thumb).toHaveClass('vertical-false')
    expect(thumb.style.color).toBe('red')
    expect(screen.getByTestId('indicator').style.height).toBe('25%')
    expect(screen.getByTestId('control')).toHaveAttribute('data-orientation', 'vertical')
  })
  it('names the root and the input with the label, whose id is derived from the root', async () => {
    @Component({
      imports: [Slider],
      template: `
        <div hamurSliderRoot id="vol" [defaultValue]="3" data-testid="root">
          <div hamurSliderLabel id="mine" data-testid="label">Volume</div>
          <div hamurSliderControl><div hamurSliderThumb></div></div>
        </div>
      `,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('root')).toHaveAttribute('id', 'vol')
    expect(screen.getByTestId('label')).toHaveAttribute('id', 'vol-label')
    expect(screen.getByTestId('root')).toHaveAttribute('aria-labelledby', 'vol-label')
    expect(screen.getByRole('slider', { name: 'Volume' })).toBeInTheDocument()
  })
})
