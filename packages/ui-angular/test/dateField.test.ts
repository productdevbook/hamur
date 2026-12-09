import { Component, signal } from '@angular/core'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DateField } from '../src/date-field'
import { DateTimeField } from '../src/date-time-field'
import { Field } from '../src/field'
import { TimeField } from '../src/time-field'
import { flush, render, screen } from './helpers'

const spin = (name: RegExp) => screen.getByRole('spinbutton', { name })
const hidden = (name: string) => document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!

describe('DateField', () => {
  it('renders every segment in an empty Input and emits a typed date', async () => {
    const onValueChange = vi.fn()
    @Component({
      imports: [DateField],
      template: `<div
        hamurDateFieldRoot
        aria-label="Birthday"
        name="birthday"
        (valueChange)="onValueChange($event)"
      >
        <div hamurDateFieldInput></div>
      </div>`,
    })
    class Host {
      onValueChange = onValueChange
    }
    await render(Host)
    const user = userEvent.setup()
    expect(
      screen.getAllByRole('spinbutton').map((element) => element.getAttribute('aria-label')),
    ).toEqual(['month', 'day', 'year'])
    expect(hidden('birthday').value).toBe('')
    await user.click(spin(/month/))
    await user.keyboard('11072026')
    await flush()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0].value).toBe('2026-11-07')
    expect(hidden('birthday').value).toBe('2026-11-07')
    expect(screen.getByRole('group')).toHaveAttribute('data-filled')
  })

  it('follows a controlled value and keeps it when the change is not taken', async () => {
    @Component({
      imports: [DateField],
      template: `<div hamurDateFieldRoot aria-label="Date" name="date" [value]="value()">
        <div hamurDateFieldInput></div>
      </div>`,
    })
    class Host {
      value = signal<`${number}-${number}-${number}` | null>('2026-11-07')
    }
    const { component } = await render(Host)
    expect(spin(/day/)).toHaveValue('7')
    component.value.set('2027-01-02')
    await flush()
    expect(spin(/month/)).toHaveValue('1')
    expect(hidden('date').value).toBe('2027-01-02')
    const user = userEvent.setup()
    await user.click(spin(/year/))
    await user.keyboard('{ArrowUp}')
    await flush()
    // The consumer did not take the change: the prop wins.
    expect(spin(/year/)).toHaveValue('2027')
  })

  it('is named by a Field label and clears with Clear', async () => {
    const onValueChange = vi.fn()
    @Component({
      imports: [DateField, Field],
      template: `<div hamurFieldRoot>
        <label hamurFieldLabel>Start date</label>
        <div hamurDateFieldRoot defaultValue="2026-11-07" (valueChange)="onValueChange($event)">
          <div hamurDateFieldInput></div>
          <button hamurDateFieldClear></button>
        </div>
      </div>`,
    })
    class Host {
      onValueChange = onValueChange
    }
    await render(Host)
    expect(screen.getByRole('group')).toHaveAccessibleName(/^Start date/)
    expect(spin(/month/)).toHaveAccessibleName(/Start date/)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Clear' }))
    await flush()
    expect(onValueChange.mock.calls[0][0].value).toBeNull()
    expect(spin(/month/)).toHaveValue('')
    expect(screen.getByRole('group')).toHaveAttribute('data-empty')
  })

  it('renders the segments of a template with the Input as their source', async () => {
    @Component({
      imports: [DateField],
      template: `<div hamurDateFieldRoot aria-label="Date" defaultValue="2026-11-07">
        <div hamurDateFieldInput #input="hamurDateFieldInput">
          @for (segment of input.segments(); track segment.index) {
            @if (segment.editable) {
              <input hamurDateFieldSegment [segment]="segment" class="segment" />
            } @else {
              <span hamurDateFieldSegment [segment]="segment" data-testid="literal"></span>
            }
          }
        </div>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(document.querySelectorAll('input.segment')).toHaveLength(3)
    expect(screen.getAllByTestId('literal')[0].textContent).toBe('/')
    expect(screen.getAllByTestId('literal')[0]).toHaveAttribute('aria-hidden', 'true')
    const user = userEvent.setup()
    await user.click(spin(/day/))
    await user.keyboard('{ArrowUp}')
    await flush()
    expect(spin(/day/)).toHaveValue('8')
  })

  it('renders an ng-template content with the segments as its context', async () => {
    @Component({
      imports: [DateField],
      template: `<div hamurDateFieldRoot aria-label="Date">
        <div hamurDateFieldInput>
          <ng-template hamurDateFieldInputContent let-segments>
            @for (segment of segments; track segment.index) {
              @if (segment.editable) {
                <input hamurDateFieldSegment [segment]="segment" />
              }
            }
          </ng-template>
        </div>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getAllByRole('spinbutton')).toHaveLength(3)
  })
})

describe('TimeField and DateTimeField', () => {
  it('a TimeField with a 12-hour cycle has a day period and emits 24-hour time', async () => {
    const onValueChange = vi.fn()
    @Component({
      imports: [TimeField],
      template: `<div
        hamurTimeFieldRoot
        aria-label="Time"
        [hourCycle]="12"
        name="time"
        (valueChange)="onValueChange($event)"
      >
        <div hamurTimeFieldInput></div>
      </div>`,
    })
    class Host {
      onValueChange = onValueChange
    }
    await render(Host)
    const user = userEvent.setup()
    await user.click(spin(/hour/))
    await user.keyboard('0230p')
    await flush()
    expect(onValueChange.mock.calls.at(-1)![0].value).toBe('14:30')
    expect(hidden('time').type).toBe('time')
  })

  it('a DateTimeField submits datetime-local', async () => {
    @Component({
      imports: [DateTimeField],
      template: `<div
        hamurDateTimeFieldRoot
        aria-label="Meeting"
        name="at"
        defaultValue="2026-11-07T09:05"
      >
        <div hamurDateTimeFieldInput></div>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(hidden('at').type).toBe('datetime-local')
    expect(hidden('at').value).toBe('2026-11-07T09:05')
    expect(spin(/minute/)).toHaveValue('05')
  })
})
