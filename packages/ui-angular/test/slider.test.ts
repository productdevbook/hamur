import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Slider } from '../src/slider'
import { fireEvent, render, screen, preventBaseUIHandler } from './helpers'

const rect = () => new DOMRect(0, 0, 100, 10)

// jsdom has no pointer capture.
Element.prototype.setPointerCapture ??= () => {}
Element.prototype.hasPointerCapture ??= () => false
Element.prototype.releasePointerCapture ??= () => {}

describe('Slider smoke', () => {
  it('renders the parts with upstream attributes and steps with the keyboard', async () => {
    const onChange = vi.fn()
    const onCommitted = vi.fn()
    @Component({
      imports: [Slider],
      template: `
        <div
          hamurSliderRoot
          data-testid="root"
          [defaultValue]="30"
          name="volume"
          (valueChange)="onChange($event.value, $event.details)"
          (valueCommitted)="onCommitted($event.value, $event.details)"
        >
          <div hamurSliderLabel data-testid="label">Volume</div>
          <output hamurSliderValue data-testid="value"></output>
          <div hamurSliderControl data-testid="control">
            <div hamurSliderTrack data-testid="track">
              <div hamurSliderIndicator data-testid="indicator"></div>
              <div hamurSliderThumb data-testid="thumb"></div>
            </div>
          </div>
        </div>
      `,
    })
    class Host {
      onChange = onChange
      onCommitted = onCommitted
    }
    const { user, container } = await render(Host)
    const root = screen.getByTestId('root')
    const thumb = screen.getByTestId('thumb')
    const input = screen.getByRole('slider') as HTMLInputElement
    expect(root).toHaveAttribute('role', 'group')
    expect(root).toHaveAttribute('aria-labelledby', screen.getByTestId('label').id)
    expect(root).toHaveAttribute('data-orientation', 'horizontal')
    expect(thumb).toHaveAttribute('data-index', '0')
    expect(thumb.contains(input)).toBe(true)
    expect(input).toHaveAttribute('type', 'range')
    expect(input).toHaveAttribute('name', 'volume')
    expect(input).toHaveAttribute('aria-valuenow', '30')
    expect(input).toHaveAttribute('aria-orientation', 'horizontal')
    expect(input).toHaveAttribute('aria-labelledby', screen.getByTestId('label').id)
    expect(input.value).toBe('30')
    expect(screen.getByTestId('value')).toHaveTextContent('30')
    expect(screen.getByTestId('value')).toHaveAttribute('for', input.id)
    expect(screen.getByTestId('value').tagName).toBe('OUTPUT')
    expect(screen.getByTestId('track').style.position).toBe('relative')
    expect(screen.getByTestId('indicator').style.width).toBe('30%')
    expect(thumb.style.insetInlineStart).toBe('30%')
    expect(container.querySelectorAll('input').length).toBe(1)

    await user.click(input)
    await user.keyboard('{ArrowRight}')
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0][0]).toBe(31)
    expect(onChange.mock.calls[0][1].reason).toBe('keyboard')
    expect(onChange.mock.calls[0][1].activeThumbIndex).toBe(0)
    expect(onCommitted).toHaveBeenCalledTimes(1)
    expect(onCommitted.mock.calls[0][0]).toBe(31)
    expect(input).toHaveAttribute('aria-valuenow', '31')
    expect(input.value).toBe('31')
    expect(screen.getByTestId('value')).toHaveTextContent('31')

    await user.keyboard('{Shift>}{ArrowRight}{/Shift}')
    expect(input.value).toBe('41')
    await user.keyboard('{End}')
    expect(input.value).toBe('100')
    expect(screen.getByTestId('indicator').style.width).toBe('100%')
  })

  it('renders a range slider with indexed thumbs', async () => {
    @Component({
      imports: [Slider],
      template: `
        <div hamurSliderRoot [defaultValue]="[20, 60]" [minStepsBetweenValues]="5">
          <output hamurSliderValue data-testid="value"></output>
          <div hamurSliderControl>
            <div hamurSliderTrack>
              <div hamurSliderIndicator data-testid="indicator"></div>
              <div hamurSliderThumb data-testid="a" [index]="0" aria-label="Min"></div>
              <div hamurSliderThumb data-testid="b" [index]="1" [getAriaLabel]="label"></div>
            </div>
          </div>
        </div>
      `,
    })
    class Host {
      label = (index: number) => `Thumb ${index}`
    }
    const { user } = await render(Host)
    const [first, second] = screen.getAllByRole('slider') as HTMLInputElement[]
    expect(screen.getByTestId('value')).toHaveTextContent('20 – 60')
    expect(first).toHaveAttribute('aria-valuetext', '20 start range')
    expect(second).toHaveAttribute('aria-valuetext', '60 end range')
    expect(first).toHaveAttribute('aria-label', 'Min')
    expect(second).toHaveAttribute('aria-label', 'Thumb 1')
    // The attribute belongs to the input, not to the host.
    expect(screen.getByTestId('a')).not.toHaveAttribute('aria-label')
    expect(screen.getByTestId('b')).toHaveAttribute('data-index', '1')
    expect(screen.getByTestId('indicator').style.insetInlineStart).toBe('20%')
    expect(screen.getByTestId('indicator').style.width).toBe('40%')
    expect(screen.getByTestId('value')).toHaveAttribute('for', `${first.id} ${second.id}`)

    await user.click(second)
    await user.keyboard('{Home}')
    // The second thumb stops `minStepsBetweenValues` steps after the first.
    expect(second.value).toBe('25')
  })

  it('drags the thumb with the pointer and commits on release', async () => {
    const onChange = vi.fn()
    const onCommitted = vi.fn()
    @Component({
      imports: [Slider],
      template: `
        <div
          hamurSliderRoot
          [defaultValue]="0"
          (valueChange)="onChange($event.value, $event.details.reason)"
          (valueCommitted)="onCommitted($event.value, $event.details.reason)"
        >
          <div hamurSliderControl data-testid="control">
            <div hamurSliderTrack>
              <div hamurSliderThumb></div>
            </div>
          </div>
        </div>
      `,
    })
    class Host {
      onChange = onChange
      onCommitted = onCommitted
    }
    await render(Host)
    const control = screen.getByTestId('control')
    vi.spyOn(control, 'getBoundingClientRect').mockImplementation(rect)

    await fireEvent.pointerDown(control, { clientX: 40, clientY: 5, button: 0 })
    expect(onChange).toHaveBeenLastCalledWith(40, 'track-press')
    expect(control.closest('[data-orientation]')).toBeTruthy()
    await fireEvent.pointerMove(document, { clientX: 60, clientY: 5, buttons: 1 })
    expect(onChange).toHaveBeenLastCalledWith(60, 'drag')
    await fireEvent.pointerUp(document, { clientX: 60, clientY: 5 })
    expect(onCommitted).toHaveBeenCalledTimes(1)
    expect(onCommitted).toHaveBeenLastCalledWith(60, 'drag')
    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuenow', '60')
  })

  it('focuses the thumb when the label is clicked in a field', async () => {
    @Component({
      imports: [Slider],
      template: `
        <div hamurSliderRoot [defaultValue]="50">
          <div hamurSliderLabel data-testid="label">Volume</div>
          <div hamurSliderControl>
            <div hamurSliderThumb></div>
          </div>
        </div>
      `,
    })
    class Host {}
    const { user } = await render(Host)
    await user.click(screen.getByTestId('label'))
    expect(screen.getByRole('slider', { name: 'Volume' })).toHaveFocus()
  })

  it('follows a controlled value and keeps it when the change is canceled', async () => {
    @Component({
      imports: [Slider],
      template: `
        <div hamurSliderRoot [value]="value()" (valueChange)="$event.details.cancel()">
          <div hamurSliderControl>
            <div hamurSliderThumb></div>
          </div>
        </div>
      `,
    })
    class Host {
      value = signal(10)
    }
    const { user, component, flush } = await render(Host)
    const input = screen.getByRole('slider') as HTMLInputElement
    await user.click(input)
    await user.keyboard('{ArrowRight}')
    expect(input.value).toBe('10')
    expect(input).toHaveAttribute('aria-valuenow', '10')
    component.value.set(70)
    await flush()
    expect(input.value).toBe('70')
  })

  it('applies className, styleFn and data attributes from the state', async () => {
    @Component({
      imports: [Slider],
      template: `
        <div
          hamurSliderRoot
          data-testid="root"
          disabled
          orientation="vertical"
          [defaultValue]="5"
          [className]="className"
          [styleFn]="styleFn"
        >
          <div hamurSliderControl>
            <div hamurSliderThumb data-testid="thumb"></div>
          </div>
        </div>
      `,
    })
    class Host {
      className = (state: { disabled: boolean }) => (state.disabled ? 'off' : 'on')
      styleFn = () => ({ color: 'red' })
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveClass('off')
    expect(root.style.color).toBe('red')
    expect(root).toHaveAttribute('data-disabled')
    expect(root).toHaveAttribute('data-orientation', 'vertical')
    expect(screen.getByTestId('thumb')).toHaveAttribute('data-disabled')
    expect(screen.getByRole('slider')).toBeDisabled()
  })

  it('lets a template listener call preventBaseUIHandler on the thumb', async () => {
    @Component({
      imports: [Slider],
      template: `
        <div hamurSliderRoot [defaultValue]="1">
          <div hamurSliderControl>
            <div hamurSliderThumb (keydown)="prevent($event)"></div>
          </div>
        </div>
      `,
    })
    class Host {
      prevent = preventBaseUIHandler
    }
    const { user } = await render(Host)
    const input = screen.getByRole('slider') as HTMLInputElement
    await user.click(input)
    await user.keyboard('{ArrowRight}')
    expect(input.value).toBe('1')
  })

  it('throws a descriptive error outside the root', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      @Component({
        imports: [Slider],
        template: `<div hamurSliderThumb></div>`,
      })
      class NoRoot {}
      await expect(render(NoRoot)).rejects.toThrow(
        'Base UI: SliderRootContext is missing. Slider parts must be placed within <Slider.Root>.',
      )
    } finally {
      errorSpy.mockRestore()
    }
  })
})

describe('Slider.Root CSS variables', () => {
  it('carries the range beside an author style and follows a controlled value', async () => {
    @Component({
      imports: [Slider],
      template: `
        <div hamurSliderRoot data-testid="root" style="color: red" [value]="value()"></div>
      `,
    })
    class Host {
      readonly value = signal([20, 60])
    }
    const { component, flush } = await render(Host)
    const root = screen.getByTestId('root')
    const range = () => [
      root.style.getPropertyValue('--slider-range-start'),
      root.style.getPropertyValue('--slider-range-end'),
      root.style.color,
    ]
    expect(range()).toEqual(['20%', '60%', 'red'])
    component.value.set([30, 90])
    await flush()
    expect(range()).toEqual(['30%', '90%', 'red'])
  })
})
