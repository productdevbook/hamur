import { Component, signal } from '@angular/core'
import { describe, expect, it } from 'vitest'
import {
  ProgressIndicator,
  ProgressLabel,
  ProgressRoot,
  ProgressTrack,
  ProgressValue,
} from '../src/progress'
import { flush, render, screen } from './helpers'

const percent = (value: number) => value.toLocaleString(undefined, { style: 'percent' })

describe('Progress smoke', () => {
  it('sets the progressbar ARIA, the label and the value text', async () => {
    @Component({
      imports: [ProgressRoot, ProgressLabel, ProgressValue, ProgressTrack, ProgressIndicator],
      template: `<div hamurProgressRoot [value]="30" data-testid="root">
        <span hamurProgressLabel data-testid="label">Downloading</span>
        <span hamurProgressValue data-testid="value"></span>
        <div hamurProgressTrack data-testid="track">
          <div hamurProgressIndicator data-testid="indicator"></div>
        </div>
      </div>`,
    })
    class Host {}
    await render(Host)
    const root = screen.getByTestId('root')
    const label = screen.getByTestId('label')
    expect(root).toHaveAttribute('role', 'progressbar')
    expect(root).toHaveAttribute('aria-valuenow', '30')
    expect(root).toHaveAttribute('aria-valuemin', '0')
    expect(root).toHaveAttribute('aria-valuemax', '100')
    expect(root).toHaveAttribute('aria-valuetext', percent(0.3))
    expect(root.getAttribute('aria-labelledby')).toBe(label.getAttribute('id'))
    expect(label).toHaveAttribute('role', 'presentation')
    expect(screen.getByTestId('value')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('value').textContent).toBe(percent(0.3))
    expect(screen.getByTestId('indicator').style.width).toBe('30%')
    for (const id of ['root', 'label', 'value', 'track', 'indicator']) {
      expect(screen.getByTestId(id)).toHaveAttribute('data-progressing')
    }
  })

  it('appends the hidden presentation text after the content', async () => {
    @Component({
      imports: [ProgressRoot, ProgressLabel],
      template: `<div hamurProgressRoot [value]="30" data-testid="root">
        <span hamurProgressLabel>Downloading</span>
      </div>`,
    })
    class Host {}
    await render(Host)
    const last = screen.getByTestId('root').lastElementChild
    expect(last?.tagName).toBe('SPAN')
    expect(last).toHaveAttribute('role', 'presentation')
    expect(last?.textContent).toBe('x')
    expect(last).toHaveStyle({ position: 'fixed' })
  })

  it('follows the status through indeterminate, progressing and complete', async () => {
    const value = signal<number | null>(null)
    @Component({
      imports: [ProgressRoot, ProgressValue, ProgressIndicator],
      template: `<div hamurProgressRoot [value]="value()" data-testid="root">
        <span hamurProgressValue data-testid="value"></span>
        <div hamurProgressIndicator data-testid="indicator"></div>
      </div>`,
    })
    class Host {
      value = value
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveAttribute('data-indeterminate')
    expect(root).not.toHaveAttribute('aria-valuenow')
    expect(root).toHaveAttribute('aria-valuetext', 'indeterminate progress')
    expect(screen.getByTestId('value')).toBeEmptyDOMElement()
    expect(screen.getByTestId('indicator').style.width).toBe('')
    value.set(50)
    await flush()
    expect(root).toHaveAttribute('data-progressing')
    expect(root).not.toHaveAttribute('data-indeterminate')
    expect(screen.getByTestId('value').textContent).toBe(percent(0.5))
    expect(screen.getByTestId('indicator').style.width).toBe('50%')
    value.set(100)
    await flush()
    expect(root).toHaveAttribute('data-complete')
    expect(root).not.toHaveAttribute('data-progressing')
  })

  it('accepts string min, max and value attributes, a format and getAriaValueText', async () => {
    @Component({
      imports: [ProgressRoot, ProgressValue, ProgressIndicator],
      template: `<div
        hamurProgressRoot
        value="30"
        min="20"
        max="40"
        [getAriaValueText]="text"
        data-testid="root"
      >
        <span hamurProgressValue data-testid="value"></span>
        <div hamurProgressIndicator data-testid="indicator"></div>
      </div>`,
    })
    class Host {
      text = (formatted: string, value: number | null) => `${formatted} (${value})`
    }
    await render(Host)
    expect(screen.getByTestId('root')).toHaveAttribute('aria-valuetext', `${percent(0.5)} (30)`)
    expect(screen.getByTestId('indicator').style.width).toBe('50%')
    expect(screen.getByTestId('root')).not.toHaveAttribute('value')
    expect(screen.getByTestId('root')).not.toHaveAttribute('min')
  })

  it('children of Progress.Value is a function of the formatted value and the value', async () => {
    const format: Intl.NumberFormatOptions = { style: 'currency', currency: 'USD' }
    const value = signal<number | null>(30)
    const calls: [string | null, number | null][] = []
    @Component({
      imports: [ProgressRoot, ProgressValue],
      template: `<div hamurProgressRoot [value]="value()" [format]="format">
        <span hamurProgressValue [children]="children" data-testid="value"></span>
      </div>`,
    })
    class Host {
      value = value
      format = format
      children = (formatted: string | null, current: number | null) => {
        calls.push([formatted, current])
        return `[${formatted}]`
      }
    }
    await render(Host)
    const formatted = new Intl.NumberFormat(undefined, format).format(30)
    expect(calls.at(-1)).toEqual([formatted, 30])
    expect(screen.getByTestId('value').textContent).toBe(`[${formatted}]`)
    value.set(null)
    await flush()
    expect(calls.at(-1)).toEqual(['indeterminate', null])
  })

  it('throws when a part is outside Progress.Root', async () => {
    @Component({
      imports: [ProgressTrack],
      template: `<div hamurProgressTrack></div>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(/ProgressRootContext is missing/)
  })

  it('lets an aria-valuetext attribute override the default', async () => {
    @Component({
      imports: [ProgressRoot],
      template: `<div
        hamurProgressRoot
        [value]="30"
        aria-valuetext="custom"
        data-testid="root"
      ></div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('root')).toHaveAttribute('aria-valuetext', 'custom')
  })
})
