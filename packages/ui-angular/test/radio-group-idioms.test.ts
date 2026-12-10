import { Component, signal } from '@angular/core'
import { describe, expect, it } from 'vitest'
import { DirectionProvider } from '../src/direction-provider'
import { Field } from '../src/field'
import { Fieldset } from '../src/fieldset'
import { Form } from '../src/form'
import { Radio } from '../src/radio'
import { RadioGroup } from '../src/radio-group'
import { render, screen } from './helpers'

describe('RadioGroup idioms', () => {
  it('exposes the state through exportAs and applies className and styleFn to it', async () => {
    @Component({
      imports: [Radio, RadioGroup],
      template: `<div
        hamurRadioGroup
        #g="hamurRadioGroup"
        disabled
        readOnly
        required
        class="own"
        [className]="className"
        [styleFn]="styleFn"
        data-testid="group"
      >
        <span hamurRadioRoot value="a" data-testid="a"></span>
        {{ g.state().readOnly }}{{ g.state().required }}{{ g.state().disabled }}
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
    expect(group).toHaveTextContent('truetruetrue')
  })

  it('writes the id input on the group', async () => {
    @Component({
      imports: [Radio, RadioGroup],
      template: `<div hamurRadioGroup id="mine" data-testid="group">
        <span hamurRadioRoot value="a"></span>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('group')).toHaveAttribute('id', 'mine')
  })

  it('takes the tab stop on the first radio, or on the checked one', async () => {
    @Component({
      imports: [Radio, RadioGroup],
      template: `<div hamurRadioGroup>
          <span hamurRadioRoot value="a" data-testid="a"></span>
          <span hamurRadioRoot value="b" data-testid="b"></span>
        </div>
        <div hamurRadioGroup defaultValue="d">
          <span hamurRadioRoot value="c" data-testid="c"></span>
          <span hamurRadioRoot value="d" data-testid="d"></span>
        </div>`,
    })
    class Host {}
    await render(Host)
    const tabs = () =>
      ['a', 'b', 'c', 'd'].map((id) => screen.getByTestId(id).getAttribute('tabindex'))
    expect(tabs()).toEqual(['0', '-1', '-1', '0'])
  })

  it('moves with the arrows and wraps, ignores Home and End, and selects the radio it lands on', async () => {
    @Component({
      imports: [Radio, RadioGroup],
      template: `<div hamurRadioGroup defaultValue="a">
        <span hamurRadioRoot value="a" data-testid="a"></span>
        <span hamurRadioRoot value="b" data-testid="b"></span>
        <span hamurRadioRoot value="c" data-testid="c"></span>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    screen.getByTestId('a').focus()
    await user.keyboard('{ArrowUp}')
    expect(screen.getByTestId('c')).toHaveFocus()
    expect(screen.getByTestId('c')).toHaveAttribute('aria-checked', 'true')
    await user.keyboard('{Home}')
    expect(screen.getByTestId('c')).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByTestId('a')).toHaveFocus()
    expect(screen.getByTestId('a')).toHaveAttribute('aria-checked', 'true')
  })

  it('reverses the horizontal arrows in a right-to-left direction', async () => {
    @Component({
      imports: [Radio, RadioGroup, DirectionProvider],
      template: `<div hamurDirectionProvider direction="rtl">
        <div hamurRadioGroup defaultValue="a">
          <span hamurRadioRoot value="a" data-testid="a"></span>
          <span hamurRadioRoot value="b" data-testid="b"></span>
        </div>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    screen.getByTestId('a').focus()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByTestId('b')).toHaveFocus()
    expect(screen.getByTestId('b')).toHaveAttribute('aria-checked', 'true')
  })

  it('keeps a disabled radio on the roving focus: the arrows pass through it and its keys reach the group', async () => {
    @Component({
      imports: [Radio, RadioGroup],
      template: `<div hamurRadioGroup defaultValue="a">
        <span hamurRadioRoot value="a" data-testid="a"></span>
        <span hamurRadioRoot value="b" disabled data-testid="b"></span>
        <span hamurRadioRoot value="c" data-testid="c"></span>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    screen.getByTestId('a').focus()
    await user.keyboard('{ArrowDown}')
    const landed = document.activeElement as HTMLElement
    expect(['b', 'c']).toContain(landed.dataset['testid'])
    expect(screen.getByTestId('b')).toHaveAttribute('aria-checked', 'false')
    screen.getByTestId('b').focus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByTestId('c')).toHaveFocus()
    expect(screen.getByTestId('c')).toHaveAttribute('aria-checked', 'true')
  })

  it('leaves the tab order of a disabled group and does not select on a press', async () => {
    @Component({
      imports: [Radio, RadioGroup],
      template: `<div hamurRadioGroup disabled>
        <span hamurRadioRoot value="a" data-testid="a"></span>
        <span hamurRadioRoot value="b" data-testid="b"></span>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    expect(screen.getByTestId('a')).toHaveAttribute('tabindex', '-1')
    expect(screen.getByTestId('b')).toHaveAttribute('tabindex', '-1')
    await user.click(screen.getByTestId('b'))
    expect(screen.getByTestId('b')).toHaveAttribute('aria-checked', 'false')
  })

  it('finds a radio added later in the arrow order', async () => {
    const showB = signal(false)
    @Component({
      imports: [Radio, RadioGroup],
      template: `<div hamurRadioGroup defaultValue="a">
        <span hamurRadioRoot value="a" data-testid="a"></span>
        @if (showB()) {
          <span hamurRadioRoot value="b" data-testid="b"></span>
        }
        <span hamurRadioRoot value="c" data-testid="c"></span>
      </div>`,
    })
    class Host {
      showB = showB
    }
    const { user, flush } = await render(Host)
    showB.set(true)
    await flush()
    screen.getByTestId('a').focus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByTestId('b')).toHaveFocus()
    expect(screen.getByTestId('b')).toHaveAttribute('aria-checked', 'true')
  })

  it('submits the Field name and the group value with the form', async () => {
    const submitted: Record<string, unknown>[] = []
    @Component({
      imports: [Radio, RadioGroup, Form, Field],
      template: `<form hamurForm (formSubmit)="submitted.push($event.values)">
        <div hamurFieldRoot name="fruit">
          <div hamurRadioGroup defaultValue="b" required>
            <span hamurRadioRoot value="a"></span>
            <span hamurRadioRoot value="b"></span>
          </div>
        </div>
        <button type="submit" data-testid="submit">Go</button>
      </form>`,
    })
    class Host {
      submitted = submitted
    }
    const { user, container } = await render(Host)
    expect(container.querySelectorAll('input[required]').length).toBeGreaterThan(0)
    await user.click(screen.getByTestId('submit'))
    expect(submitted).toHaveLength(1)
    expect(submitted[0]).toEqual({ fruit: 'b' })
  })

  it('keeps the Field focused while focus moves inside the group, and touches it when focus leaves', async () => {
    @Component({
      imports: [Radio, RadioGroup, Field],
      template: `<div hamurFieldRoot name="pick" data-testid="field">
          <div hamurRadioGroup required>
            <span hamurRadioRoot value="a" data-testid="a"></span>
            <span hamurRadioRoot value="b" data-testid="b"></span>
          </div>
        </div>
        <button data-testid="after"></button>`,
    })
    class Host {}
    const { user } = await render(Host)
    await user.tab()
    expect(screen.getByTestId('a')).toHaveFocus()
    expect(screen.getByTestId('field')).toHaveAttribute('data-focused')
    expect(screen.getByTestId('field')).not.toHaveAttribute('data-touched')
    await user.keyboard('{ArrowDown}')
    expect(screen.getByTestId('b')).toHaveFocus()
    expect(screen.getByTestId('field')).toHaveAttribute('data-focused')
    await user.tab()
    expect(screen.getByTestId('after')).toHaveFocus()
    expect(screen.getByTestId('field')).toHaveAttribute('data-touched')
    expect(screen.getByTestId('field')).not.toHaveAttribute('data-focused')
  })

  it('is labelled by the Fieldset legend when no Field label names it', async () => {
    @Component({
      imports: [Radio, RadioGroup, Fieldset],
      template: `<fieldset hamurFieldsetRoot>
        <legend hamurFieldsetLegend data-testid="legend">Legend</legend>
        <div hamurRadioGroup data-testid="group">
          <span hamurRadioRoot value="a"></span>
        </div>
      </fieldset>`,
    })
    class Host {}
    await render(Host)
    const legend = screen.getByTestId('legend')
    expect(screen.getByTestId('group')).toHaveAttribute('aria-labelledby', legend.id)
  })

  it('checks the empty-valued radio only by its own value', async () => {
    @Component({
      imports: [Radio, RadioGroup],
      template: `<div hamurRadioGroup>
        <span hamurRadioRoot value="" data-testid="empty"></span>
        <span hamurRadioRoot value="x" data-testid="x"></span>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    await user.click(screen.getByTestId('x'))
    expect(screen.getByTestId('x')).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByTestId('empty')).toHaveAttribute('aria-checked', 'false')
  })
})
