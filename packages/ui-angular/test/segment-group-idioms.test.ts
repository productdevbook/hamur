import { NgClass } from '@angular/common'
import { ChangeDetectionStrategy, Component, signal } from '@angular/core'
import { reset } from '@hamur/ui-utils/warn'
import { describe, expect, it, vi } from 'vitest'
import { DirectionProvider } from '../src/direction-provider'
import { Field } from '../src/field'
import { SegmentGroup } from '../src/segment-group'
import { flush, isJSDOM, render, screen, withState } from './helpers'

const ITEMS = `<span hamurSegmentGroupItem value="day" data-testid="day">Day</span>
  <span hamurSegmentGroupItem value="week" data-testid="week">Week</span>
  <span hamurSegmentGroupItem value="month" data-testid="month">Month</span>`

const root = () => screen.getByTestId('root')

describe('SegmentGroup idioms', () => {
  it('exposes the parts through exportAs with their state', async () => {
    @Component({
      imports: [SegmentGroup],
      template: `<div
        hamurSegmentGroupRoot
        #r="hamurSegmentGroupRoot"
        aria-label="View"
        defaultValue="week"
        orientation="vertical"
        disabled
      >
        <span hamurSegmentGroupIndicator #i="hamurSegmentGroupIndicator"></span>
        <span hamurSegmentGroupItem #d="hamurSegmentGroupItem" value="day">Day</span>
        <span hamurSegmentGroupItem #w="hamurSegmentGroupItem" value="week">Week</span>
        <output data-testid="out"
          >{{ r.state().value }}|{{ r.state().orientation }}|{{ r.state().disabled }}|{{
            d.state().checked
          }}|{{ w.state().checked }}|{{ w.state().orientation }}|{{ i.state().value }}|{{
            i.state().orientation
          }}|{{ i.state().activationDirection }}|{{ i.state().resizing }}</output
        >
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('out').textContent).toBe(
      'week|vertical|true|false|true|vertical|week|vertical|none|false',
    )
  })

  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    @Component({
      imports: [SegmentGroup, NgClass],
      template: `<div
        hamurSegmentGroupRoot
        aria-label="View"
        defaultValue="week"
        class="a"
        [class.b]="true"
        [ngClass]="{ c: true }"
        [style.color]="color()"
        data-extra="x"
        [attr.data-bound]="color()"
        data-testid="root"
      >
        <span hamurSegmentGroupIndicator class="pill" data-extra="i" data-testid="indicator"></span>
        <span
          hamurSegmentGroupItem
          value="day"
          class="item"
          [attr.data-bound]="color()"
          [style.color]="color()"
          data-testid="day"
          >Day</span
        >
        <span hamurSegmentGroupItem value="week" data-testid="week">Week</span>
      </div>`,
    })
    class Host {
      color = color
    }
    await render(Host)
    expect(root()).toHaveClass('a', 'b', 'c')
    expect(root().style.color).toBe('red')
    expect(root()).toHaveAttribute('data-extra', 'x')
    expect(root()).toHaveAttribute('data-bound', 'red')
    expect(root()).toHaveAttribute('aria-label', 'View')
    expect(screen.getByTestId('indicator')).toHaveClass('pill')
    expect(screen.getByTestId('indicator')).toHaveAttribute('data-extra', 'i')
    expect(screen.getByTestId('day')).toHaveClass('item')
    expect(screen.getByTestId('day')).toHaveAttribute('data-bound', 'red')
    color.set('blue')
    await flush()
    expect(root().style.color).toBe('blue')
    expect(root()).toHaveAttribute('data-bound', 'blue')
    expect(screen.getByTestId('day').style.color).toBe('blue')
    expect(screen.getByTestId('day')).toHaveAttribute('data-bound', 'blue')
    expect(root()).toHaveClass('a', 'b', 'c')
  })

  it('applies className and styleFn as functions of the state on every part', async () => {
    @Component({
      imports: [SegmentGroup],
      template: `<div
        hamurSegmentGroupRoot
        aria-label="View"
        defaultValue="week"
        class="own"
        [className]="rootClass"
        [styleFn]="rootStyle"
        data-testid="root"
      >
        <span
          hamurSegmentGroupIndicator
          [className]="indicatorClass"
          [styleFn]="indicatorStyle"
          data-testid="indicator"
        ></span>
        <span
          hamurSegmentGroupItem
          value="day"
          [className]="itemClass"
          [styleFn]="itemStyle"
          data-testid="day"
          >Day</span
        >
        <span
          hamurSegmentGroupItem
          value="week"
          [className]="itemClass"
          [styleFn]="itemStyle"
          data-testid="week"
          >Week</span
        >
      </div>`,
    })
    class Host {
      rootClass = withState((state: { value: unknown }) => `value-${String(state.value)}`)
      rootStyle = withState((state: { orientation: string }) => ({ '--o': state.orientation }))
      indicatorClass = withState((state: { value: unknown }) => `at-${String(state.value)}`)
      indicatorStyle = withState((state: { orientation: string }) => ({ '--i': state.orientation }))
      itemClass = withState((state: { checked: boolean }) => (state.checked ? 'on' : 'off'))
      itemStyle = withState((state: { orientation: string }) => ({ '--item': state.orientation }))
    }
    await render(Host)
    expect(root()).toHaveClass('own', 'value-week')
    expect(root().style.getPropertyValue('--o')).toBe('horizontal')
    expect(screen.getByTestId('indicator')).toHaveClass('at-week')
    expect(screen.getByTestId('indicator').style.getPropertyValue('--i')).toBe('horizontal')
    expect(screen.getByTestId('day')).toHaveClass('off')
    expect(screen.getByTestId('week')).toHaveClass('on')
    expect(screen.getByTestId('week').style.getPropertyValue('--item')).toBe('horizontal')
  })

  it('reads boolean and string inputs as bare attributes and bindings', async () => {
    const orientation = signal<'horizontal' | 'vertical'>('horizontal')
    @Component({
      imports: [SegmentGroup],
      template: `<div
          hamurSegmentGroupRoot
          aria-label="View"
          readOnly
          required
          defaultValue="day"
          [orientation]="orientation()"
          data-testid="root"
        >
          <span hamurSegmentGroupIndicator data-testid="indicator"></span>
          <span hamurSegmentGroupItem value="day" data-testid="day">Day</span>
          <span hamurSegmentGroupItem value="week" disabled data-testid="week">Week</span>
        </div>
        <div hamurSegmentGroupRoot aria-label="Off" disabled data-testid="disabled">
          <span hamurSegmentGroupItem value="a" data-testid="a">A</span>
        </div>`,
    })
    class Host {
      orientation = orientation
    }
    await render(Host)
    expect(root()).toHaveAttribute('role', 'radiogroup')
    expect(root()).toHaveAttribute('data-readonly')
    expect(root()).toHaveAttribute('data-required')
    expect(root()).toHaveAttribute('aria-readonly', 'true')
    expect(root()).toHaveAttribute('aria-required', 'true')
    expect(root()).toHaveAttribute('aria-orientation', 'horizontal')
    expect(root()).toHaveAttribute('data-orientation', 'horizontal')
    expect(screen.getByTestId('day')).toHaveAttribute('data-orientation', 'horizontal')
    expect(screen.getByTestId('indicator')).toHaveAttribute('data-orientation', 'horizontal')
    expect(screen.getByTestId('week')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('disabled')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('a')).toHaveAttribute('aria-disabled', 'true')
    orientation.set('vertical')
    await flush()
    expect(root()).toHaveAttribute('aria-orientation', 'vertical')
    expect(root()).toHaveAttribute('data-orientation', 'vertical')
    expect(screen.getByTestId('day')).toHaveAttribute('data-orientation', 'vertical')
    expect(screen.getByTestId('indicator')).toHaveAttribute('data-orientation', 'vertical')
  })

  it('writes the id of the Root and names the Items by their text', async () => {
    @Component({
      imports: [SegmentGroup],
      template: `<div hamurSegmentGroupRoot id="mine" aria-label="View" data-testid="root">
        ${ITEMS}
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(root()).toHaveAttribute('id', 'mine')
    expect(screen.getByRole('radiogroup', { name: 'View' })).toBe(root())
    expect(screen.getAllByRole('radio').map((radio) => radio.getAttribute('aria-checked'))).toEqual(
      ['false', 'false', 'false'],
    )
    expect(screen.getByRole('radio', { name: 'Week' })).toBe(screen.getByTestId('week'))
  })

  it('emits valueChange with { value, details }, follows a controlled value and refuses with cancel()', async () => {
    const changes = vi.fn()
    const value = signal('week')
    @Component({
      imports: [SegmentGroup],
      changeDetection: ChangeDetectionStrategy.OnPush,
      template: `<div
        hamurSegmentGroupRoot
        aria-label="View"
        [value]="value()"
        (valueChange)="changes($event.value, $event.details.reason); take($event)"
        data-testid="root"
      >
        ${ITEMS}
      </div>`,
    })
    class Host {
      value = value
      changes = changes
      accept = false
      take(event: { value: string; details: { cancel(): void } }) {
        if (this.accept) value.set(event.value)
        else event.details.cancel()
      }
    }
    const { user, component } = await render(Host)
    await user.click(screen.getByTestId('day'))
    expect(changes).toHaveBeenLastCalledWith('day', 'none')
    expect(screen.getByTestId('week')).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByTestId('day')).toHaveAttribute('aria-checked', 'false')
    component.accept = true
    await user.click(screen.getByTestId('month'))
    expect(value()).toBe('month')
    expect(screen.getByTestId('month')).toHaveAttribute('aria-checked', 'true')
    value.set('day')
    await flush()
    expect(screen.getByTestId('day')).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByTestId('month')).toHaveAttribute('aria-checked', 'false')
  })

  it('checks uncontrolled with defaultValue, and a read-only group takes no press', async () => {
    @Component({
      imports: [SegmentGroup],
      template: `<div
          hamurSegmentGroupRoot
          aria-label="View"
          defaultValue="week"
          data-testid="root"
        >
          ${ITEMS}
        </div>
        <div hamurSegmentGroupRoot aria-label="Frozen" readOnly defaultValue="week">
          <span hamurSegmentGroupItem value="day" data-testid="frozen-day">Day</span>
          <span hamurSegmentGroupItem value="week" data-testid="frozen-week">Week</span>
        </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    expect(screen.getByTestId('week')).toHaveAttribute('aria-checked', 'true')
    await user.click(screen.getByTestId('day'))
    expect(screen.getByTestId('day')).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByTestId('week')).toHaveAttribute('aria-checked', 'false')
    await user.click(screen.getByTestId('frozen-day'))
    expect(screen.getByTestId('frozen-week')).toHaveAttribute('aria-checked', 'true')
  })

  it('gives the tab stop to the checked segment, moves with the arrows and skips a disabled one', async () => {
    @Component({
      imports: [SegmentGroup],
      template: `<div
        hamurSegmentGroupRoot
        aria-label="View"
        defaultValue="week"
        data-testid="root"
      >
        <span hamurSegmentGroupItem value="day" data-testid="day">Day</span>
        <span hamurSegmentGroupItem value="week" data-testid="week">Week</span>
        <span hamurSegmentGroupItem value="month" disabled data-testid="month">Month</span>
        <span hamurSegmentGroupItem value="year" data-testid="year">Year</span>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    expect(screen.getByTestId('week')).toHaveAttribute('tabindex', '0')
    expect(screen.getByTestId('day')).toHaveAttribute('tabindex', '-1')
    screen.getByTestId('week').focus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('year')).toHaveFocus()
    expect(screen.getByTestId('year')).toHaveAttribute('aria-checked', 'true')
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByTestId('week')).toHaveFocus()
    expect(screen.getByTestId('week')).toHaveAttribute('aria-checked', 'true')
  })

  it('follows a vertical orientation and reverses the horizontal arrows right to left', async () => {
    @Component({
      imports: [SegmentGroup, DirectionProvider],
      template: `<div
          hamurSegmentGroupRoot
          aria-label="Vertical"
          orientation="vertical"
          defaultValue="day"
        >
          <span hamurSegmentGroupItem value="day" data-testid="v-day">Day</span>
          <span hamurSegmentGroupItem value="week" data-testid="v-week">Week</span>
        </div>
        <div hamurDirectionProvider direction="rtl">
          <div hamurSegmentGroupRoot aria-label="Rtl" defaultValue="day">
            <span hamurSegmentGroupItem value="day" data-testid="r-day">Day</span>
            <span hamurSegmentGroupItem value="week" data-testid="r-week">Week</span>
          </div>
        </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    screen.getByTestId('v-day').focus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByTestId('v-week')).toHaveFocus()
    screen.getByTestId('r-day').focus()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByTestId('r-week')).toHaveFocus()
    expect(screen.getByTestId('r-week')).toHaveAttribute('aria-checked', 'true')
  })

  it('puts a hidden radio input after each Item and submits the checked value with the form, and a reset restores it', async () => {
    @Component({
      imports: [SegmentGroup],
      template: `<form data-testid="form">
        <div
          hamurSegmentGroupRoot
          aria-label="View"
          name="view"
          defaultValue="week"
          data-testid="root"
        >
          ${ITEMS}
        </div>
        <button type="reset" data-testid="reset">reset</button>
      </form>`,
    })
    class Host {}
    const { user } = await render(Host)
    const inputs = Array.from(root().querySelectorAll<HTMLInputElement>('input[type="radio"]'))
    expect(inputs).toHaveLength(3)
    expect(inputs.map((input) => input.checked)).toEqual([false, true, false])
    expect(screen.getByTestId('day').nextElementSibling).toBe(inputs[0])
    expect(inputs[0]).toHaveAttribute('name', 'view')
    expect(inputs[0]).toHaveAttribute('aria-hidden', 'true')
    await user.click(screen.getByTestId('month'))
    const form = screen.getByTestId('form') as HTMLFormElement
    expect(new FormData(form).get('view')).toBe('month')
    await user.click(screen.getByTestId('reset'))
    await new Promise((resolve) => setTimeout(resolve, 10))
    await flush()
    expect(screen.getByTestId('week')).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByTestId('month')).toHaveAttribute('aria-checked', 'false')
  })

  it('is named by the Field label and its Items by their text', async () => {
    @Component({
      imports: [SegmentGroup, Field],
      template: `<div hamurFieldRoot name="view">
        <label hamurFieldLabel>Calendar view</label>
        <div hamurSegmentGroupRoot defaultValue="week" data-testid="root">${ITEMS}</div>
        <p hamurFieldDescription>Pick one</p>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByRole('radiogroup', { name: 'Calendar view' })).toBe(root())
    expect(root()).toHaveAccessibleDescription('Pick one')
    expect(screen.getByRole('radio', { name: 'Week' })).toBe(screen.getByTestId('week'))
    expect(screen.getByTestId('week')).not.toHaveAttribute('aria-labelledby')
  })

  it('renders the Indicator only while a segment is checked, as a presentation element', async () => {
    const value = signal<string | null>(null)
    @Component({
      imports: [SegmentGroup],
      template: `<div
        hamurSegmentGroupRoot
        aria-label="View"
        [value]="value()"
        (valueChange)="value.set($event.value)"
        data-testid="root"
      >
        <span hamurSegmentGroupIndicator data-testid="indicator"></span>
        ${ITEMS}
      </div>`,
    })
    class Host {
      value = value
    }
    await render(Host)
    expect(screen.queryByTestId('indicator')).toBe(null)
    value.set('week')
    await flush()
    const indicator = screen.getByTestId('indicator')
    expect(indicator).toHaveAttribute('role', 'presentation')
    expect(indicator).toHaveAttribute('data-orientation', 'horizontal')
    if (isJSDOM) {
      expect(indicator).toHaveAttribute('hidden')
    }
    value.set(null)
    await flush()
    expect(screen.queryByTestId('indicator')).toBe(null)
  })

  it.skipIf(isJSDOM)(
    'measures the checked segment into the --active-segment variables and the move direction',
    async () => {
      @Component({
        imports: [SegmentGroup],
        template: `<div
          hamurSegmentGroupRoot
          aria-label="View"
          defaultValue="day"
          style="display: flex; width: 300px"
          data-testid="root"
        >
          <span
            hamurSegmentGroupIndicator
            style="position: absolute"
            data-testid="indicator"
          ></span>
          <span hamurSegmentGroupItem value="day" style="width: 100px" data-testid="day">Day</span>
          <span hamurSegmentGroupItem value="week" style="width: 100px" data-testid="week"
            >Week</span
          >
        </div>`,
      })
      class Host {}
      const { user } = await render(Host)
      await flush()
      const indicator = screen.getByTestId('indicator')
      expect(indicator).not.toHaveAttribute('hidden')
      expect(indicator.style.getPropertyValue('--active-segment-width')).toBe('100px')
      expect(indicator).toHaveAttribute('data-activation-direction', 'none')
      await user.click(screen.getByTestId('week'))
      await flush()
      expect(indicator.style.getPropertyValue('--active-segment-left')).toBe('100px')
      expect(indicator).toHaveAttribute('data-activation-direction', 'right')
    },
  )

  it('warns once each for a group without a name, an unnamed Item and a duplicate value', async () => {
    reset()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    @Component({
      imports: [SegmentGroup],
      template: `<div hamurSegmentGroupRoot defaultValue="a">
        <span hamurSegmentGroupItem value="a"></span>
        <span hamurSegmentGroupItem value="b">B</span>
        <span hamurSegmentGroupItem value="b">B again</span>
      </div>`,
    })
    class Host {}
    await render(Host)
    await new Promise((resolve) => setTimeout(resolve, 20))
    await flush()
    const messages = warn.mock.calls.map((call) => String(call[0]))
    expect(
      messages.filter((message) => message.includes('the group has no accessible name')),
    ).toHaveLength(1)
    expect(
      messages.filter((message) =>
        message.includes('the Item with the value "a" has no accessible name'),
      ),
    ).toHaveLength(1)
    expect(
      messages.filter((message) => message.includes('two Items share the value "b"')),
    ).toHaveLength(1)
    warn.mockRestore()
  })

  it('refuses an Item outside its Root', async () => {
    @Component({
      imports: [SegmentGroup],
      template: `<span hamurSegmentGroupItem value="a">A</span>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow()
  })

  it('works on an OnPush host with a controlled value that follows the signal', async () => {
    const value = signal('day')
    @Component({
      imports: [SegmentGroup],
      changeDetection: ChangeDetectionStrategy.OnPush,
      template: `<div
        hamurSegmentGroupRoot
        aria-label="View"
        [value]="value()"
        (valueChange)="value.set($event.value)"
      >
        <span hamurSegmentGroupIndicator></span>
        ${ITEMS}
      </div>`,
    })
    class Host {
      value = value
    }
    const { user } = await render(Host)
    await user.click(screen.getByTestId('month'))
    expect(value()).toBe('month')
    expect(screen.getByTestId('month')).toHaveAttribute('aria-checked', 'true')
    value.set('week')
    await flush()
    expect(screen.getByTestId('week')).toHaveAttribute('aria-checked', 'true')
  })

  it('takes a button as an Item with nativeButton', async () => {
    @Component({
      imports: [SegmentGroup],
      template: `<div hamurSegmentGroupRoot aria-label="View" defaultValue="a">
        <button hamurSegmentGroupItem nativeButton value="a" data-testid="a">A</button>
        <button hamurSegmentGroupItem nativeButton value="b" data-testid="b">B</button>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    expect(screen.getByTestId('a')).toHaveAttribute('role', 'radio')
    expect(screen.getByTestId('a')).toHaveAttribute('type', 'button')
    await user.click(screen.getByTestId('b'))
    expect(screen.getByTestId('b')).toHaveAttribute('aria-checked', 'true')
  })
})
