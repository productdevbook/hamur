import { Component, signal, viewChild } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import {
  ProgressIndicator,
  ProgressLabel,
  ProgressRoot,
  ProgressTrack,
  ProgressValue,
} from '../src/progress'
import type { ProgressIndicatorState, ProgressRootState } from '../src/progress'
import { ProgressGroupItem, ProgressGroupRoot } from '../src/progress-group'
import { flush, render, screen } from './helpers'

const percent = (value: number, locale?: string) =>
  new Intl.NumberFormat(locale, { style: 'percent' }).format(value)
const usd = { style: 'currency', currency: 'USD' } as const

const PARTS = ['root', 'label', 'value', 'track', 'indicator']
const has = (name: string) =>
  PARTS.every((id) => screen.getByTestId(id).hasAttribute(`data-${name}`))

@Component({
  selector: 'test-bar',
  imports: [ProgressRoot, ProgressLabel, ProgressValue, ProgressTrack, ProgressIndicator],
  template: `<div
    hamurProgressRoot
    [value]="value()"
    [min]="min()"
    [max]="max()"
    [format]="format()"
    [locale]="locale()"
    [getAriaValueText]="getAriaValueText()"
    data-testid="root"
  >
    <span hamurProgressLabel data-testid="label">Upload</span>
    <span hamurProgressValue data-testid="value"></span>
    <div hamurProgressTrack data-testid="track">
      <div hamurProgressIndicator data-testid="indicator"></div>
    </div>
  </div>`,
})
class Bar {
  value = signal<number | null>(null)
  min = signal(0)
  max = signal(100)
  format = signal<Intl.NumberFormatOptions | undefined>(undefined)
  locale = signal<string | undefined>(undefined)
  getAriaValueText = signal<((formatted: string, value: number | null) => string) | undefined>(
    undefined,
  )
}

describe('Progress idioms', () => {
  it('follows the value through every status on every part', async () => {
    const { component } = await render(Bar)
    const root = screen.getByTestId('root')
    expect(has('indeterminate')).toBe(true)
    expect(root).not.toHaveAttribute('aria-valuenow')
    expect(root).toHaveAttribute('aria-valuetext', 'indeterminate progress')
    expect(screen.getByTestId('value')).toBeEmptyDOMElement()
    expect(screen.getByTestId('indicator').getAttribute('style')).toBe(null)
    component.value.set(40)
    await flush()
    expect(has('progressing')).toBe(true)
    expect(has('indeterminate')).toBe(false)
    expect(root).toHaveAttribute('aria-valuenow', '40')
    expect(screen.getByTestId('value').textContent).toBe(percent(0.4))
    expect(screen.getByTestId('indicator').style.width).toBe('40%')
    component.value.set(100)
    await flush()
    expect(has('complete')).toBe(true)
    expect(has('progressing')).toBe(false)
  })

  it('treats a non-finite value as indeterminate and clamps to the range', async () => {
    const { component } = await render(Bar)
    const root = screen.getByTestId('root')
    component.value.set(Number.NaN)
    await flush()
    expect(root).toHaveAttribute('data-indeterminate')
    component.min.set(20)
    component.max.set(40)
    component.value.set(30)
    await flush()
    expect(root).toHaveAttribute('aria-valuemin', '20')
    expect(root).toHaveAttribute('aria-valuemax', '40')
    expect(screen.getByTestId('indicator').style.width).toBe('50%')
    component.value.set(50)
    await flush()
    expect(root).toHaveAttribute('aria-valuenow', '40')
    expect(root).toHaveAttribute('data-complete')
    component.value.set(-5)
    await flush()
    expect(root).toHaveAttribute('aria-valuenow', '20')
    expect(screen.getByTestId('indicator').style.width).toBe('0%')
  })

  it('formats with format and locale, and follows a change of either', async () => {
    const { component } = await render(Bar)
    component.value.set(30)
    component.format.set(usd)
    component.locale.set('de-DE')
    await flush()
    const text = new Intl.NumberFormat('de-DE', usd).format(30)
    expect(screen.getByTestId('value').textContent).toBe(text)
    expect(screen.getByTestId('root')).toHaveAttribute('aria-valuetext', text)
    component.locale.set('en-US')
    await flush()
    expect(screen.getByTestId('value').textContent).toBe(
      new Intl.NumberFormat('en-US', usd).format(30),
    )
    component.format.set(undefined)
    await flush()
    expect(screen.getByTestId('value').textContent).toBe(percent(0.3, 'en-US'))
  })

  it('calls getAriaValueText with the formatted and the raw value', async () => {
    const text = vi.fn((formatted: string, value: number | null) =>
      value == null ? 'waiting' : `${formatted} done`,
    )
    const { component } = await render(Bar)
    component.value.set(30)
    component.getAriaValueText.set(text)
    await flush()
    expect(text).toHaveBeenLastCalledWith(percent(0.3), 30)
    expect(screen.getByTestId('root')).toHaveAttribute('aria-valuetext', `${percent(0.3)} done`)
    component.value.set(null)
    await flush()
    expect(text).toHaveBeenLastCalledWith('', null)
    expect(screen.getByTestId('root')).toHaveAttribute('aria-valuetext', 'waiting')
  })

  it('names the root by the label id, the author id winning, and drops it with the label', async () => {
    @Component({
      imports: [ProgressRoot, ProgressLabel],
      template: `<div hamurProgressRoot [value]="30" data-testid="a">
          @if (show()) {
            <span hamurProgressLabel data-testid="a-label">Upload</span>
          }
        </div>
        <div hamurProgressRoot [value]="30" data-testid="b">
          <span hamurProgressLabel id="mine">Upload</span>
        </div>`,
    })
    class Host {
      show = signal(true)
    }
    const { component } = await render(Host)
    const root = screen.getByTestId('a')
    const label = screen.getByTestId('a-label')
    expect(label).toHaveAttribute('role', 'presentation')
    expect(label.id).not.toBe('')
    expect(root.getAttribute('aria-labelledby')).toBe(label.id)
    expect(screen.getByTestId('b').getAttribute('aria-labelledby')).toBe('mine')
    component.show.set(false)
    await flush()
    expect(root).not.toHaveAttribute('aria-labelledby')
  })

  it('the Value children function gets the formatted and the raw value', async () => {
    const children = vi.fn(
      (formatted: string | null, value: number | null) => `${formatted}:${value}`,
    )
    @Component({
      imports: [ProgressRoot, ProgressValue],
      template: `<div hamurProgressRoot [value]="value()">
        <span hamurProgressValue [children]="children" data-testid="value"></span>
      </div>`,
    })
    class Host {
      value = signal<number | null>(30)
      children = children
    }
    const { component } = await render(Host)
    expect(screen.getByTestId('value').textContent).toBe(`${percent(0.3)}:30`)
    expect(screen.getByTestId('value')).toHaveAttribute('aria-hidden', 'true')
    component.value.set(null)
    await flush()
    expect(children).toHaveBeenLastCalledWith('indeterminate', null)
    expect(screen.getByTestId('value').textContent).toBe('indeterminate:null')
  })

  it('className and styleFn are functions of each part state, the indicator width under the style', async () => {
    @Component({
      imports: [ProgressRoot, ProgressTrack, ProgressIndicator],
      template: `<div
        hamurProgressRoot
        [value]="value()"
        [className]="rootClass"
        [styleFn]="rootStyle"
        data-testid="root"
      >
        <div hamurProgressTrack>
          <div
            hamurProgressIndicator
            [className]="indicatorClass"
            [styleFn]="indicatorStyle"
            data-testid="indicator"
          ></div>
        </div>
      </div>`,
    })
    class Host {
      value = signal<number | null>(30)
      rootClass = (state: ProgressRootState) => `root-${state.status}`
      rootStyle = (state: ProgressRootState) => ({ opacity: state.status === 'complete' ? 1 : 0.5 })
      indicatorClass = (state: ProgressIndicatorState) => `indicator-${state.status}`
      indicatorStyle = () => ({ color: 'red' })
    }
    const { component } = await render(Host)
    expect(screen.getByTestId('root')).toHaveClass('root-progressing')
    expect(screen.getByTestId('root').style.opacity).toBe('0.5')
    expect(screen.getByTestId('indicator')).toHaveClass('indicator-progressing')
    expect(screen.getByTestId('indicator').style.color).toBe('red')
    expect(screen.getByTestId('indicator').style.width).toBe('30%')
    component.value.set(100)
    await flush()
    expect(screen.getByTestId('root')).toHaveClass('root-complete')
    expect(screen.getByTestId('root').style.opacity).toBe('1')
  })

  it('exportAs gives the state; the hidden x is last in the root', async () => {
    @Component({
      imports: [ProgressRoot, ProgressLabel],
      template: `<div hamurProgressRoot #root="hamurProgressRoot" [value]="30" data-testid="root">
        <span hamurProgressLabel>Upload</span>
        <output data-testid="out">{{ root.state().status }}</output>
      </div>`,
    })
    class Host {
      readonly root = viewChild.required(ProgressRoot)
    }
    const { component } = await render(Host)
    expect(screen.getByTestId('out')).toHaveTextContent('progressing')
    expect(component.root().state().status).toBe('progressing')
    const last = screen.getByTestId('root').lastElementChild
    expect(last?.textContent).toBe('x')
    expect(last).toHaveAttribute('role', 'presentation')
  })

  it('native attributes and a template event reach the element', async () => {
    const clicks = vi.fn()
    @Component({
      imports: [ProgressRoot],
      template: `<div
        hamurProgressRoot
        [value]="30"
        id="r"
        aria-label="Upload"
        (click)="clicks()"
        data-testid="root"
      ></div>`,
    })
    class Host {
      clicks = clicks
    }
    const { user } = await render(Host)
    expect(screen.getByTestId('root')).toHaveAttribute('id', 'r')
    expect(screen.getByTestId('root')).toHaveAttribute('aria-label', 'Upload')
    await user.click(screen.getByTestId('root'))
    expect(clicks).toHaveBeenCalledTimes(1)
  })

  it('a string value, min and max attribute is a number', async () => {
    @Component({
      imports: [ProgressRoot],
      template: `<div hamurProgressRoot value="30" min="20" max="40" data-testid="root"></div>`,
    })
    class Host {}
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveAttribute('aria-valuenow', '30')
    expect(root).toHaveAttribute('aria-valuemin', '20')
    expect(root).toHaveAttribute('aria-valuemax', '40')
  })

  it('the Root keeps its public values, labelId and formatLocale members', async () => {
    @Component({
      imports: [ProgressRoot, ProgressLabel],
      template: `<div hamurProgressRoot [value]="30" locale="de-DE" [format]="format">
        @if (show()) {
          <span hamurProgressLabel id="mine">Progress</span>
        }
      </div>`,
    })
    class Host {
      format = usd
      show = signal(true)
      readonly root = viewChild.required(ProgressRoot)
    }
    const { component } = await render(Host)
    const root = component.root()
    expect(root.formatLocale()).toBe('de-DE')
    expect(root.values().clampedValue).toBe(30)
    expect(root.values().formattedValue).toBe(new Intl.NumberFormat('de-DE', usd).format(30))
    expect(root.labelId()).toBe('mine')
    component.show.set(false)
    await flush()
    expect(root.labelId()).toBe(undefined)
  })

  it('hamurProgressLabel and hamurProgressValue work inside a group Item', async () => {
    @Component({
      imports: [ProgressGroupRoot, ProgressGroupItem, ProgressLabel, ProgressValue],
      template: `<div hamurProgressGroupRoot [value]="[20, 30]" [max]="100">
        <div hamurProgressGroupItem [index]="0" data-testid="item">
          <span hamurProgressLabel data-testid="label">A</span>
          <span hamurProgressValue data-testid="value"></span>
        </div>
      </div>`,
    })
    class Host {}
    await render(Host)
    const label = screen.getByTestId('label')
    expect(label).toHaveAttribute('role', 'presentation')
    expect(label.id).not.toBe('')
    expect(screen.getByTestId('item').getAttribute('aria-labelledby')).toBe(label.id)
    expect(screen.getByTestId('value').textContent).toBe(percent(0.2))
    expect(screen.getByTestId('value')).toHaveAttribute('aria-hidden', 'true')
  })
})
