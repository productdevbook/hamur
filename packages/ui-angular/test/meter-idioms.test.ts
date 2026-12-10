import { Component, signal, viewChild } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { MeterIndicator, MeterLabel, MeterRoot, MeterTrack, MeterValue } from '../src/meter'
import { MeterGroupItem, MeterGroupRoot } from '../src/meter-group'
import { flush, render, screen } from './helpers'

const percent = (value: number, locale?: string) =>
  new Intl.NumberFormat(locale, { style: 'percent' }).format(value)
const usd = { style: 'currency', currency: 'USD' } as const

const PARTS = ['root', 'label', 'value', 'track', 'indicator']

@Component({
  selector: 'test-gauge',
  imports: [MeterRoot, MeterLabel, MeterValue, MeterTrack, MeterIndicator],
  template: `<div
    hamurMeterRoot
    [value]="value()"
    [min]="min()"
    [max]="max()"
    [format]="format()"
    [locale]="locale()"
    [getAriaValueText]="getAriaValueText()"
    data-testid="root"
  >
    <span hamurMeterLabel data-testid="label">Battery</span>
    <span hamurMeterValue data-testid="value"></span>
    <div hamurMeterTrack data-testid="track">
      <div hamurMeterIndicator data-testid="indicator"></div>
    </div>
  </div>`,
})
class Gauge {
  value = signal(30)
  min = signal(0)
  max = signal(100)
  format = signal<Intl.NumberFormatOptions | undefined>(undefined)
  locale = signal<string | undefined>(undefined)
  getAriaValueText = signal<((formatted: string, value: number) => string) | undefined>(undefined)
}

describe('Meter idioms', () => {
  it('follows the value with no status attributes on any part', async () => {
    const { component } = await render(Gauge)
    const root = screen.getByTestId('root')
    expect(root).toHaveAttribute('role', 'meter')
    expect(root).toHaveAttribute('aria-valuenow', '30')
    expect(screen.getByTestId('value').textContent).toBe(percent(0.3))
    expect(screen.getByTestId('indicator').style.width).toBe('30%')
    component.value.set(100)
    await flush()
    expect(root).toHaveAttribute('aria-valuenow', '100')
    expect(screen.getByTestId('indicator').style.width).toBe('100%')
    for (const id of PARTS) {
      const element = screen.getByTestId(id)
      expect(
        [...element.attributes].some(
          (attribute) =>
            attribute.name.startsWith('data-') &&
            attribute.name !== 'data-testid' &&
            attribute.name !== 'data-slot',
        ),
      ).toBe(false)
    }
  })

  it('clamps to the range, reads NaN as the minimum and min equal to max as 0%', async () => {
    const { component } = await render(Gauge)
    const root = screen.getByTestId('root')
    component.min.set(20)
    component.max.set(40)
    await flush()
    expect(screen.getByTestId('indicator').style.width).toBe('50%')
    component.value.set(100)
    await flush()
    expect(root).toHaveAttribute('aria-valuenow', '40')
    component.value.set(Number.NaN)
    await flush()
    expect(root).toHaveAttribute('aria-valuenow', '20')
    component.min.set(5)
    component.max.set(5)
    component.value.set(5)
    await flush()
    expect(screen.getByTestId('indicator').style.width).toBe('0%')
  })

  it('formats with format and locale, and follows a change of either', async () => {
    const { component } = await render(Gauge)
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
    const text = vi.fn((formatted: string, value: number) => `${formatted}/${value}`)
    const { component } = await render(Gauge)
    component.getAriaValueText.set(text)
    await flush()
    expect(text).toHaveBeenLastCalledWith(percent(0.3), 30)
    expect(screen.getByTestId('root')).toHaveAttribute('aria-valuetext', `${percent(0.3)}/30`)
  })

  it('names the root by the label id, the author id winning, and drops it with the label', async () => {
    @Component({
      imports: [MeterRoot, MeterLabel],
      template: `<div hamurMeterRoot [value]="30" data-testid="a">
          @if (show()) {
            <span hamurMeterLabel data-testid="a-label">Battery</span>
          }
        </div>
        <div hamurMeterRoot [value]="30" data-testid="b">
          <span hamurMeterLabel id="mine">Battery</span>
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
    const children = vi.fn((formatted: string, value: number) => `${formatted}:${value}`)
    @Component({
      imports: [MeterRoot, MeterValue],
      template: `<div hamurMeterRoot [value]="value()">
        <span hamurMeterValue [children]="children" data-testid="value"></span>
      </div>`,
    })
    class Host {
      value = signal(30)
      children = children
    }
    const { component } = await render(Host)
    expect(screen.getByTestId('value').textContent).toBe(`${percent(0.3)}:30`)
    expect(screen.getByTestId('value')).toHaveAttribute('aria-hidden', 'true')
    component.value.set(60)
    await flush()
    expect(screen.getByTestId('value').textContent).toBe(`${percent(0.6)}:60`)
  })

  it('className and styleFn are functions of the empty state, the indicator width under the style', async () => {
    @Component({
      imports: [MeterRoot, MeterTrack, MeterIndicator],
      template: `<div
        hamurMeterRoot
        [value]="30"
        [className]="cls"
        [styleFn]="style"
        data-testid="root"
      >
        <div hamurMeterTrack>
          <div hamurMeterIndicator [styleFn]="indicatorStyle" data-testid="indicator"></div>
        </div>
      </div>`,
    })
    class Host {
      states: unknown[] = []
      cls = (state: unknown) => (this.states.push(state), 'gauge')
      style = () => ({ opacity: 0.5 })
      indicatorStyle = () => ({ color: 'red' })
    }
    const { component } = await render(Host)
    expect(screen.getByTestId('root')).toHaveClass('gauge')
    expect(screen.getByTestId('root').style.opacity).toBe('0.5')
    expect(component.states.at(-1)).toEqual({})
    expect(screen.getByTestId('indicator').style.color).toBe('red')
    expect(screen.getByTestId('indicator').style.width).toBe('30%')
  })

  it('exportAs gives the state; the hidden x is last in the root', async () => {
    @Component({
      imports: [MeterRoot, MeterLabel],
      template: `<div hamurMeterRoot #root="hamurMeterRoot" [value]="30" data-testid="root">
        <span hamurMeterLabel>Battery</span>
      </div>`,
    })
    class Host {
      readonly root = viewChild.required(MeterRoot)
    }
    const { component } = await render(Host)
    expect(component.root().state()).toEqual({})
    const last = screen.getByTestId('root').lastElementChild
    expect(last?.textContent).toBe('x')
    expect(last).toHaveAttribute('role', 'presentation')
  })

  it('native attributes and a template event reach the element', async () => {
    const clicks = vi.fn()
    @Component({
      imports: [MeterRoot],
      template: `<div
        hamurMeterRoot
        [value]="30"
        id="r"
        aria-label="Battery"
        (click)="clicks()"
        data-testid="root"
      ></div>`,
    })
    class Host {
      clicks = clicks
    }
    const { user } = await render(Host)
    expect(screen.getByTestId('root')).toHaveAttribute('id', 'r')
    expect(screen.getByTestId('root')).toHaveAttribute('aria-label', 'Battery')
    await user.click(screen.getByTestId('root'))
    expect(clicks).toHaveBeenCalledTimes(1)
  })

  it('a string value, min and max attribute is a number', async () => {
    @Component({
      imports: [MeterRoot],
      template: `<div hamurMeterRoot value="30" min="20" max="40" data-testid="root"></div>`,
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
      imports: [MeterRoot, MeterLabel],
      template: `<div hamurMeterRoot [value]="30" locale="de-DE" [format]="format">
        @if (show()) {
          <span hamurMeterLabel id="mine">Meter</span>
        }
      </div>`,
    })
    class Host {
      format = usd
      show = signal(true)
      readonly root = viewChild.required(MeterRoot)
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

  it('hamurMeterLabel and hamurMeterValue work inside a group Item', async () => {
    @Component({
      imports: [MeterGroupRoot, MeterGroupItem, MeterLabel, MeterValue],
      template: `<div hamurMeterGroupRoot [value]="[20, 30]" [max]="100">
        <div hamurMeterGroupItem [index]="0" data-testid="item">
          <span hamurMeterLabel data-testid="label">A</span>
          <span hamurMeterValue data-testid="value"></span>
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
