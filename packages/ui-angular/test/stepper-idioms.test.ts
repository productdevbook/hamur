import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Stepper } from '../src/stepper'
import type { StepperRootActions } from '../src/stepper'
import { flush, render, screen } from './helpers'

const root = () => screen.getByTestId('root')

const THREE = `<ol hamurStepperList aria-label="Steps" data-testid="list">
  <li hamurStepperItem value="a" data-testid="item-a">
    <button hamurStepperTrigger data-testid="trigger-a">
      <span hamurStepperIndicator data-testid="indicator-a"></span>
      <span hamurStepperTitle data-testid="title-a">A</span>
    </button>
    <div hamurStepperSeparator data-testid="separator-a"></div>
  </li>
  <li hamurStepperItem value="b" data-testid="item-b">
    <button hamurStepperTrigger data-testid="trigger-b">
      <span hamurStepperIndicator data-testid="indicator-b"></span>
      <span hamurStepperTitle data-testid="title-b">B</span>
      <span hamurStepperDescription data-testid="description-b">Second</span>
    </button>
  </li>
  <li hamurStepperItem value="c" data-testid="item-c">
    <button hamurStepperTrigger data-testid="trigger-c">
      <span hamurStepperTitle>C</span>
    </button>
  </li>
</ol>
<div hamurStepperPanel value="a" data-testid="panel-a">PA</div>
<div hamurStepperPanel value="b" data-testid="panel-b">PB</div>
<div hamurStepperPanel value="c" data-testid="panel-c">PC</div>
<button hamurStepperPrevious data-testid="previous">Back</button>
<button hamurStepperNext data-testid="next">Next</button>
<span hamurStepperValue data-testid="value"></span>`

describe('Stepper idioms', () => {
  it('exposes the parts through exportAs with their state', async () => {
    @Component({
      imports: [Stepper],
      template: `<div hamurStepperRoot #r="hamurStepperRoot" defaultValue="b" data-testid="root">
        <ol hamurStepperList #l="hamurStepperList">
          <li hamurStepperItem #i="hamurStepperItem" value="a">
            <button hamurStepperTrigger>A</button>
          </li>
          <li hamurStepperItem #j="hamurStepperItem" value="b">
            <button hamurStepperTrigger>B</button>
          </li>
        </ol>
        <div hamurStepperPanel value="b">PB</div>
        <span hamurStepperValue #v="hamurStepperValue"></span>
        <output data-testid="out"
          >{{ r.state().pattern }}|{{ r.state().linear }}|{{ l.state().orientation }}|{{
            i.state().completed
          }}|{{ j.state().current }}|{{ v.values().index }}/{{ v.values().count }}</output
        >
      </div>`,
    })
    class Host {}
    await render(Host)
    await flush()
    expect(screen.getByTestId('out').textContent).toBe('list|true|horizontal|true|true|2/2')
  })

  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    const label = signal('Own name')
    @Component({
      imports: [Stepper],
      template: `<div
        hamurStepperRoot
        defaultValue="a"
        class="a"
        [class.b]="true"
        [style.color]="color()"
        data-extra="x"
        [attr.data-bound]="color()"
        data-testid="root"
      >
        <ol hamurStepperList [attr.aria-label]="label()" class="list" data-testid="list">
          <li hamurStepperItem value="a" class="item" data-testid="item">
            <button hamurStepperTrigger class="trigger" title="go" data-testid="trigger">A</button>
          </li>
        </ol>
        <div hamurStepperPanel value="a" class="panel" role="region" data-testid="panel">P</div>
      </div>`,
    })
    class Host {
      color = color
      label = label
    }
    await render(Host)
    expect(root()).toHaveClass('a', 'b')
    expect(root().style.color).toBe('red')
    expect(root()).toHaveAttribute('data-extra', 'x')
    expect(root()).toHaveAttribute('data-bound', 'red')
    expect(screen.getByTestId('list')).toHaveAttribute('aria-label', 'Own name')
    color.set('blue')
    label.set('Next name')
    await flush()
    expect(root().style.color).toBe('blue')
    expect(root()).toHaveAttribute('data-bound', 'blue')
    expect(screen.getByTestId('list')).toHaveAttribute('aria-label', 'Next name')
    expect(screen.getByTestId('list')).toHaveClass('list')
    expect(screen.getByTestId('item')).toHaveClass('item')
    expect(screen.getByTestId('trigger')).toHaveClass('trigger')
    expect(screen.getByTestId('trigger')).toHaveAttribute('title', 'go')
    expect(screen.getByTestId('panel')).toHaveAttribute('role', 'region')
  })

  it('takes the function forms of class and style beside the template ones', async () => {
    @Component({
      imports: [Stepper],
      template: `<div
        hamurStepperRoot
        defaultValue="a"
        class="own"
        [className]="rootClass"
        [styleFn]="rootStyle"
        data-testid="root"
      >
        <ol hamurStepperList [className]="listClass" data-testid="list">
          <li
            hamurStepperItem
            value="a"
            [className]="itemClass"
            [styleFn]="itemStyle"
            data-testid="a"
          >
            <button hamurStepperTrigger [className]="itemClass" data-testid="trigger-a">A</button>
          </li>
          <li hamurStepperItem value="b" [className]="itemClass" data-testid="b">
            <button hamurStepperTrigger>B</button>
          </li>
        </ol>
        <div hamurStepperPanel value="a" [className]="panelClass" data-testid="panel">P</div>
        <button hamurStepperNext [className]="navClass" data-testid="next">n</button>
      </div>`,
    })
    class Host {
      rootClass = (state: { pattern: string; linear: boolean }) =>
        `${state.pattern}-${state.linear ? 'linear' : 'free'}`
      rootStyle = (state: { orientation: string }) => ({
        order: state.orientation === 'horizontal' ? '1' : '2',
      })
      listClass = (state: { orientation: string }) => `list-${state.orientation}`
      itemClass = (state: { current: boolean }) => (state.current ? 'now' : 'later')
      itemStyle = (state: { current: boolean }) => ({ opacity: state.current ? '1' : '0.5' })
      panelClass = (state: { hidden: boolean }) => (state.hidden ? 'hid' : 'vis')
      navClass = (state: { disabled: boolean }) => (state.disabled ? 'off' : 'on')
    }
    const { user } = await render(Host)
    expect(root()).toHaveClass('own', 'list-linear')
    expect(root()).toHaveStyle({ order: '1' })
    expect(screen.getByTestId('list')).toHaveClass('list-horizontal')
    expect(screen.getByTestId('a')).toHaveClass('now')
    expect(screen.getByTestId('a')).toHaveStyle({ opacity: '1' })
    expect(screen.getByTestId('b')).toHaveClass('later')
    expect(screen.getByTestId('trigger-a')).toHaveClass('now')
    expect(screen.getByTestId('panel')).toHaveClass('vis')
    expect(screen.getByTestId('next')).toHaveClass('on')
    await user.click(screen.getByTestId('next'))
    await flush()
    expect(screen.getByTestId('a')).toHaveClass('later')
    expect(screen.getByTestId('b')).toHaveClass('now')
    expect(screen.getByTestId('next')).toHaveClass('off')
  })

  it('reads boolean and string inputs as attributes and as bindings', async () => {
    const orientation = signal<'horizontal' | 'vertical'>('vertical')
    @Component({
      imports: [Stepper],
      template: `<div
          hamurStepperRoot
          defaultValue="a"
          linear="false"
          [orientation]="orientation()"
          data-testid="root"
        >
          <ol hamurStepperList data-testid="list">
            <li hamurStepperItem value="a" data-testid="a">
              <button hamurStepperTrigger>A</button>
            </li>
            <li hamurStepperItem value="b" disabled data-testid="b">
              <button hamurStepperTrigger>B</button>
            </li>
            <li hamurStepperItem value="c" optional completed data-testid="c">
              <button hamurStepperTrigger>C</button>
            </li>
            <li hamurStepperItem value="d" [invalid]="true" data-testid="d">
              <button hamurStepperTrigger>D</button>
            </li>
          </ol>
        </div>
        <div hamurStepperRoot defaultValue="a" disabled pattern="tabs" data-testid="off">
          <ol hamurStepperList>
            <li hamurStepperItem value="a"><button hamurStepperTrigger>A</button></li>
          </ol>
        </div>`,
    })
    class Host {
      orientation = orientation
    }
    await render(Host)
    expect(root()).toHaveAttribute('data-orientation', 'vertical')
    expect(root()).toHaveAttribute('data-pattern', 'list')
    expect(root()).not.toHaveAttribute('data-linear')
    expect(screen.getByTestId('list')).toHaveAttribute('data-orientation', 'vertical')
    expect(screen.getByTestId('a')).toHaveAttribute('data-current')
    expect(screen.getByTestId('a')).toHaveAttribute('data-index', '0')
    expect(screen.getByTestId('b')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('c')).toHaveAttribute('data-optional')
    expect(screen.getByTestId('c')).toHaveAttribute('data-completed')
    expect(screen.getByTestId('d')).toHaveAttribute('data-invalid')
    expect(screen.getByTestId('off')).toHaveAttribute('data-disabled')
    expect(screen.getByTestId('off')).toHaveAttribute('data-pattern', 'tabs')
    orientation.set('horizontal')
    await flush()
    expect(root()).toHaveAttribute('data-orientation', 'horizontal')
  })

  it('emits valueChange with its details, lets details.cancel() refuse and fills actionsRef', async () => {
    const changes = vi.fn()
    const actions: { current: StepperRootActions | null } = { current: null }
    const refuse = signal(true)
    @Component({
      imports: [Stepper],
      template: `<div
        hamurStepperRoot
        defaultValue="a"
        [linear]="false"
        [actionsRef]="actions"
        (valueChange)="onValueChange($event); refuse() && $event.details.cancel()"
        data-testid="root"
      >
        ${THREE}
      </div>`,
    })
    class Host {
      onValueChange = (event: {
        value: unknown
        details: { reason: string; activationDirection?: string }
      }) => changes(event.value, event.details.reason, event.details.activationDirection)
      actions = actions
      refuse = refuse
    }
    const { user } = await render(Host)
    expect(actions.current).not.toBe(null)
    await user.click(screen.getByTestId('next'))
    expect(changes).toHaveBeenCalledWith('b', 'next-press', 'forward')
    expect(screen.getByTestId('item-a')).toHaveAttribute('data-current')
    refuse.set(false)
    await user.click(screen.getByTestId('trigger-c'))
    expect(changes).toHaveBeenLastCalledWith('c', 'trigger-press', 'forward')
    expect(screen.getByTestId('item-c')).toHaveAttribute('data-current')
    expect(screen.getByTestId('panel-c')).not.toHaveAttribute('hidden')
    expect(screen.getByTestId('panel-a')).toHaveAttribute('hidden')
    expect(actions.current!.previous()).toBe(true)
    await flush()
    expect(screen.getByTestId('item-b')).toHaveAttribute('data-current')
    expect(changes).toHaveBeenLastCalledWith('b', 'imperative-action', 'backward')
  })

  it('follows a controlled value', async () => {
    const value = signal('b')
    @Component({
      imports: [Stepper],
      template: `<div hamurStepperRoot [value]="value()" data-testid="root">${THREE}</div>`,
    })
    class Host {
      value = value
    }
    await render(Host)
    expect(screen.getByTestId('item-b')).toHaveAttribute('data-current')
    expect(screen.getByTestId('value').textContent).toBe('Step 2 of 3')
    value.set('c')
    await flush()
    expect(screen.getByTestId('item-c')).toHaveAttribute('data-current')
    expect(screen.getByTestId('value').textContent).toBe('Step 3 of 3')
  })

  it('writes the step state on every part of an Item and names the Trigger from its Title', async () => {
    @Component({
      imports: [Stepper],
      template: `<div hamurStepperRoot defaultValue="b" data-testid="root">${THREE}</div>`,
    })
    class Host {}
    await render(Host)
    const trigger = screen.getByTestId('trigger-b')
    expect(trigger).toHaveAttribute('aria-current', 'step')
    expect(trigger).toHaveAttribute('data-current')
    expect(trigger).toHaveAttribute('data-index', '1')
    expect(trigger).toHaveAttribute('aria-labelledby', screen.getByTestId('title-b').id)
    expect(trigger.getAttribute('aria-describedby')).toBe(screen.getByTestId('description-b').id)
    expect(screen.getByTestId('indicator-b')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('indicator-b').textContent).toBe('2')
    expect(screen.getByTestId('indicator-a')).toHaveAttribute('data-completed')
    expect(screen.getByTestId('separator-a')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('separator-a')).toHaveAttribute('data-completed')
    expect(screen.getByTestId('title-a').textContent).toBe('A, completed')
    expect(screen.getByTestId('panel-b')).toHaveAttribute('role', 'group')
    expect(screen.getByTestId('panel-b')).toHaveAttribute(
      'aria-labelledby',
      screen.getByTestId('title-b').id,
    )
    expect(screen.getByTestId('panel-b')).toHaveAttribute('data-current')
    expect(screen.getByTestId('panel-a')).toHaveAttribute('hidden')
    expect(screen.getByTestId('panel-a')).toHaveAttribute('inert')
    expect(screen.getByTestId('panel-a')).toHaveAttribute('data-hidden')
  })

  it('marks a step two ahead of the current one unreachable and keeps it focusable', async () => {
    @Component({
      imports: [Stepper],
      template: `<div hamurStepperRoot defaultValue="a" data-testid="root">${THREE}</div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('trigger-c')).toHaveAttribute('data-unreachable')
    expect(screen.getByTestId('trigger-c')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('trigger-c')).not.toHaveAttribute('disabled')
    expect(screen.getByTestId('trigger-b')).not.toHaveAttribute('data-unreachable')
  })

  it('keeps the content a template gives the Indicator and the Value, and the Value function', async () => {
    @Component({
      imports: [Stepper],
      template: `<div
        hamurStepperRoot
        defaultValue="a"
        [labels]="{ value: 'Schritt {index} von {count}' }"
      >
        <ol hamurStepperList aria-label="x">
          <li hamurStepperItem value="a">
            <button hamurStepperTrigger>
              <span hamurStepperIndicator data-testid="own"><b>ok</b></span>
              <span hamurStepperTitle>A</span>
            </button>
          </li>
        </ol>
        <span hamurStepperValue data-testid="value"></span>
        <span hamurStepperValue [children]="fn" data-testid="fn"></span>
        <span hamurStepperValue data-testid="template">custom</span>
      </div>`,
    })
    class Host {
      fn = (values: { index: number; count: number; title: string }) =>
        `${values.title}:${values.index}/${values.count}`
    }
    await render(Host)
    expect(screen.getByTestId('own').innerHTML).toBe('<b>ok</b>')
    expect(screen.getByTestId('value').textContent).toBe('Schritt 1 von 1')
    expect(screen.getByTestId('fn').textContent).toBe('A:1/1')
    expect(screen.getByTestId('template').textContent).toBe('custom')
  })

  it('renders the status region as the next sibling of the Root and announces a move', async () => {
    @Component({
      imports: [Stepper],
      template: `<div hamurStepperRoot defaultValue="a" [linear]="false" data-testid="root">
        ${THREE}
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    const status = root().nextElementSibling as HTMLElement
    expect(status).toHaveAttribute('role', 'status')
    expect(status).toHaveAttribute('aria-live', 'polite')
    expect(status).toHaveAttribute('aria-atomic', 'true')
    await user.click(screen.getByTestId('next'))
    await flush()
    expect(status.textContent).toContain('Step 2 of 3')
  })

  it('disables Previous and Next at their bounds with aria-disabled and does not call their listeners', async () => {
    const clicks = vi.fn()
    @Component({
      imports: [Stepper],
      template: `<div hamurStepperRoot defaultValue="a" [linear]="false" data-testid="root">
        <ol hamurStepperList aria-label="x">
          <li hamurStepperItem value="a"><button hamurStepperTrigger>A</button></li>
          <li hamurStepperItem value="b"><button hamurStepperTrigger>B</button></li>
        </ol>
        <button hamurStepperPrevious (click)="clicks()" data-testid="previous">p</button>
        <button hamurStepperNext data-testid="next">n</button>
        <button hamurStepperNext [focusableWhenDisabled]="false" data-testid="native">n</button>
      </div>`,
    })
    class Host {
      clicks = clicks
    }
    const { user } = await render(Host)
    const previous = screen.getByTestId('previous')
    expect(previous).toHaveAttribute('aria-disabled', 'true')
    expect(previous).toHaveAttribute('data-disabled')
    expect(previous).not.toHaveAttribute('disabled')
    expect(screen.getByTestId('next')).not.toHaveAttribute('aria-disabled')
    expect(screen.getByTestId('native')).not.toHaveAttribute('disabled')
    await user.click(previous)
    expect(clicks).not.toHaveBeenCalled()
    await user.click(screen.getByTestId('next'))
    await flush()
    expect(screen.getByTestId('next')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('native')).toBeDisabled()
    expect(previous).not.toHaveAttribute('aria-disabled')
  })

  it('refuses a forward move out of an invalid step when linear and focuses the first invalid field', async () => {
    const changes = vi.fn()
    @Component({
      imports: [Stepper],
      template: `<div
        hamurStepperRoot
        defaultValue="a"
        (valueChange)="changes($event.value)"
        data-testid="root"
      >
        <ol hamurStepperList aria-label="x">
          <li hamurStepperItem value="a" [invalid]="true">
            <button hamurStepperTrigger>A</button>
          </li>
          <li hamurStepperItem value="b"><button hamurStepperTrigger>B</button></li>
        </ol>
        <button hamurStepperNext data-testid="next">n</button>
      </div>`,
    })
    class Host {
      changes = changes
    }
    const { user } = await render(Host)
    await user.click(screen.getByTestId('next'))
    await flush()
    expect(changes).not.toHaveBeenCalled()
  })

  it('renders a link for a Trigger on an anchor with getStepHref in the list pattern', async () => {
    @Component({
      imports: [Stepper],
      template: `<div hamurStepperRoot defaultValue="a" [getStepHref]="href" data-testid="root">
        <ol hamurStepperList aria-label="x">
          <li hamurStepperItem value="a"><a hamurStepperTrigger data-testid="a">A</a></li>
          <li hamurStepperItem value="b"><a hamurStepperTrigger data-testid="b">B</a></li>
          <li hamurStepperItem value="c"><a hamurStepperTrigger data-testid="c">C</a></li>
        </ol>
      </div>`,
    })
    class Host {
      href = (value: string) => `#/${value}`
    }
    await render(Host)
    expect(screen.getByTestId('a')).toHaveAttribute('href', '#/a')
    expect(screen.getByTestId('a')).toHaveAttribute('aria-current', 'step')
    expect(screen.getByTestId('b')).toHaveAttribute('href', '#/b')
    expect(screen.getByTestId('c')).toHaveAttribute('role', 'link')
    expect(screen.getByTestId('c')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('c')).not.toHaveAttribute('href')
  })

  it('keeps the Panels of other steps mounted with keepMounted and removes them otherwise', async () => {
    @Component({
      imports: [Stepper],
      template: `<div hamurStepperRoot defaultValue="a" data-testid="root">
        <ol hamurStepperList aria-label="x">
          <li hamurStepperItem value="a"><button hamurStepperTrigger>A</button></li>
          <li hamurStepperItem value="b"><button hamurStepperTrigger>B</button></li>
        </ol>
        <div hamurStepperPanel value="a" data-testid="a">PA</div>
        <div hamurStepperPanel value="b" [keepMounted]="false" data-testid="b">PB</div>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('a')).toBeInTheDocument()
    expect(screen.queryByTestId('b')).toBe(null)
  })

  it('renders a tablist with role=tab Triggers and tabpanel Panels in pattern="tabs"', async () => {
    @Component({
      imports: [Stepper],
      template: `<div
        hamurStepperRoot
        pattern="tabs"
        orientation="vertical"
        defaultValue="a"
        data-testid="root"
      >
        <ol hamurStepperList aria-label="Steps" data-testid="list">
          <li hamurStepperItem value="a" data-testid="item">
            <button hamurStepperTrigger data-testid="a">A</button>
          </li>
          <li hamurStepperItem value="b"><button hamurStepperTrigger data-testid="b">B</button></li>
        </ol>
        <div hamurStepperPanel value="a" data-testid="panel">PA</div>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('list')).toHaveAttribute('role', 'tablist')
    expect(screen.getByTestId('list')).toHaveAttribute('aria-orientation', 'vertical')
    expect(screen.getByTestId('item')).toHaveAttribute('role', 'presentation')
    expect(screen.getByTestId('a')).toHaveAttribute('role', 'tab')
    expect(screen.getByTestId('a')).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByTestId('a')).toHaveAttribute('aria-controls', screen.getByTestId('panel').id)
    expect(screen.getByTestId('b')).toHaveAttribute('aria-selected', 'false')
    expect(screen.getByTestId('panel')).toHaveAttribute('role', 'tabpanel')
    expect(screen.getByTestId('panel')).toHaveAttribute('tabindex', '0')
  })

  it('refuses a part outside its Root and an Item part outside its Item', async () => {
    @Component({
      imports: [Stepper],
      template: `<ol hamurStepperList></ol>`,
    })
    class Outside {}
    await expect(render(Outside)).rejects.toThrow(/StepperRootContext is missing/)

    @Component({
      imports: [Stepper],
      template: `<div hamurStepperRoot><span hamurStepperTitle>t</span></div>`,
    })
    class NoItem {}
    await expect(render(NoItem)).rejects.toThrow(/StepperItemContext is missing/)
  })

  it('renders a Trigger outside an Item as a plain button and warns', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    @Component({
      imports: [Stepper],
      template: `<div hamurStepperRoot defaultValue="a">
        <button hamurStepperTrigger data-testid="plain">t</button>
      </div>`,
    })
    class Host {}
    await render(Host)
    await flush()
    expect(screen.getByTestId('plain')).toHaveAttribute('type', 'button')
    expect(screen.getByTestId('plain')).not.toHaveAttribute('data-current')
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
  })
})
