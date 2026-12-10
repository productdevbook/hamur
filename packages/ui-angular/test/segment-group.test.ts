import { Component } from '@angular/core'
import { reset } from '@hamur/ui-utils/warn'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SegmentGroup } from '../src/segment-group'
import { render, screen } from './helpers'

const UNHANDLED_VALUE = /^(?=[^]*SegmentGroup\.Root)(?=[^]*onValueChange)(?=[^]*readOnly)/

function unhandledValueWarnings(warn: ReturnType<typeof vi.spyOn>) {
  return warn.mock.calls.filter((args: unknown[]) => UNHANDLED_VALUE.test(String(args[0])))
}

describe('SegmentGroup smoke', () => {
  let warn: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    reset()
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    warn.mockRestore()
  })

  it('warns when value is bound without (valueChange) and not readOnly', async () => {
    @Component({
      imports: [SegmentGroup],
      template: `<div hamurSegmentGroupRoot aria-label="View" [value]="'week'">
        <span hamurSegmentGroupItem value="day">Day</span>
        <span hamurSegmentGroupItem value="week" data-testid="week">Week</span>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('week')).toHaveAttribute('aria-checked', 'true')
    expect(unhandledValueWarnings(warn)).toHaveLength(1)
  })

  it('does not warn when value is bound with (valueChange)', async () => {
    @Component({
      imports: [SegmentGroup],
      template: `<div
        hamurSegmentGroupRoot
        aria-label="View"
        [value]="value"
        (valueChange)="value = $event.value"
      >
        <span hamurSegmentGroupItem value="day">Day</span>
        <span hamurSegmentGroupItem value="week" data-testid="week">Week</span>
      </div>`,
    })
    class Host {
      value = 'week'
    }
    await render(Host)
    expect(screen.getByTestId('week')).toHaveAttribute('aria-checked', 'true')
    expect(unhandledValueWarnings(warn)).toHaveLength(0)
  })

  it('does not warn when value is bound on a readOnly Root', async () => {
    @Component({
      imports: [SegmentGroup],
      template: `<div hamurSegmentGroupRoot aria-label="View" readOnly [value]="'week'">
        <span hamurSegmentGroupItem value="day">Day</span>
        <span hamurSegmentGroupItem value="week" data-testid="week">Week</span>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('week')).toHaveAttribute('aria-checked', 'true')
    expect(unhandledValueWarnings(warn)).toHaveLength(0)
  })
})
