import { Component, signal } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { MeterIndicator, MeterLabel, MeterRoot, MeterTrack, MeterValue } from '../src/meter'
import { flush, render, screen } from './helpers'

const percent = (value: number) => value.toLocaleString(undefined, { style: 'percent' })

describe('Meter smoke', () => {
  it('sets the meter ARIA, the label and the value text', async () => {
    @Component({
      imports: [MeterRoot, MeterLabel, MeterValue, MeterTrack, MeterIndicator],
      template: `<div hamurMeterRoot [value]="30" data-testid="root">
        <span hamurMeterLabel data-testid="label">Battery</span>
        <span hamurMeterValue data-testid="value"></span>
        <div hamurMeterTrack data-testid="track">
          <div hamurMeterIndicator data-testid="indicator"></div>
        </div>
      </div>`,
    })
    class Host {}
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveAttribute('role', 'meter')
    expect(root).toHaveAttribute('aria-valuenow', '30')
    expect(root).toHaveAttribute('aria-valuemin', '0')
    expect(root).toHaveAttribute('aria-valuemax', '100')
    expect(root).toHaveAttribute('aria-valuetext', percent(0.3))
    expect(root.getAttribute('aria-labelledby')).toBe(
      screen.getByTestId('label').getAttribute('id'),
    )
    expect(screen.getByTestId('value')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('value').textContent).toBe(percent(0.3))
    expect(screen.getByTestId('indicator').style.width).toBe('30%')
    expect(root.lastElementChild).toHaveAttribute('role', 'presentation')
    expect(root.lastElementChild?.textContent).toBe('x')
  })

  it('follows the value, clamps it and uses the range', async () => {
    const value = signal(30)
    @Component({
      imports: [MeterRoot, MeterValue, MeterIndicator],
      template: `<div hamurMeterRoot [value]="value()" min="20" max="40" data-testid="root">
        <span hamurMeterValue data-testid="value"></span>
        <div hamurMeterIndicator data-testid="indicator"></div>
      </div>`,
    })
    class Host {
      value = value
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(screen.getByTestId('indicator').style.width).toBe('50%')
    expect(screen.getByTestId('value').textContent).toBe(percent(0.5))
    value.set(100)
    await flush()
    expect(root).toHaveAttribute('aria-valuenow', '40')
    expect(screen.getByTestId('indicator').style.width).toBe('100%')
    expect(root).not.toHaveAttribute('min')
  })

  it('children of Meter.Value is a function of the formatted value and the value', async () => {
    const format: Intl.NumberFormatOptions = { style: 'currency', currency: 'USD' }
    const calls: [string, number][] = []
    @Component({
      imports: [MeterRoot, MeterValue],
      template: `<div hamurMeterRoot [value]="30" [format]="format">
        <span hamurMeterValue [children]="children" data-testid="value"></span>
      </div>`,
    })
    class Host {
      format = format
      children = (formatted: string, value: number) => {
        calls.push([formatted, value])
        return `[${formatted}]`
      }
    }
    await render(Host)
    const formatted = new Intl.NumberFormat(undefined, format).format(30)
    expect(calls.at(-1)).toEqual([formatted, 30])
    expect(screen.getByTestId('value').textContent).toBe(`[${formatted}]`)
  })

  it('uses getAriaValueText and lets an aria-valuetext attribute win', async () => {
    @Component({
      imports: [MeterRoot],
      template: `<div hamurMeterRoot [value]="30" [getAriaValueText]="text" data-testid="a"></div>
        <div hamurMeterRoot [value]="30" aria-valuetext="custom" data-testid="b"></div>`,
    })
    class Host {
      text = (formatted: string, value: number) => `${formatted}/${value}`
    }
    await render(Host)
    expect(screen.getByTestId('a')).toHaveAttribute('aria-valuetext', `${percent(0.3)}/30`)
    expect(screen.getByTestId('b')).toHaveAttribute('aria-valuetext', 'custom')
  })

  it('throws when a part is outside Meter.Root', async () => {
    @Component({
      imports: [MeterTrack],
      template: `<div hamurMeterTrack></div>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(/MeterRootContext is missing/)
  })
})
