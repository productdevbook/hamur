import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Checkbox } from '../src/checkbox'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { isJSDOM, render, screen, waitFor } from './helpers'

describe('Checkbox smoke', () => {
  it('toggles, emits and renders the hidden input after the root', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [Checkbox],
      template: `<span
        hamurCheckboxRoot
        data-testid="root"
        name="agree"
        (checkedChange)="onChange($event.checked, $event.details)"
        ><span hamurCheckboxIndicator data-testid="indicator"></span
      ></span>`,
    })
    class Host {
      onChange = onChange
    }
    const { user, container } = await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveAttribute('role', 'checkbox')
    expect(root).toHaveAttribute('aria-checked', 'false')
    expect(root).toHaveAttribute('data-unchecked')
    expect(screen.queryByTestId('indicator')).toBe(null)
    await user.click(root)
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0][0]).toBe(true)
    expect(root).toHaveAttribute('aria-checked', 'true')
    expect(root).toHaveAttribute('data-checked')
    expect(screen.getByTestId('indicator')).toHaveAttribute('data-checked')
    const inputs = container.querySelectorAll('input')
    expect(inputs.length).toBe(1)
    expect(inputs[0].type).toBe('checkbox')
    expect(inputs[0].checked).toBe(true)
    expect(inputs[0].previousElementSibling).toBe(root)
    await user.click(root)
    expect(root).toHaveAttribute('aria-checked', 'false')
    expect(screen.queryByTestId('indicator')).toBe(null)
  })

  it('does not toggle on Enter, but toggles on Space', async () => {
    @Component({
      imports: [Checkbox],
      template: `<span hamurCheckboxRoot data-testid="root" tabindex="0"></span>`,
    })
    class Host {}
    const { user } = await render(Host)
    const root = screen.getByTestId('root')
    root.focus()
    await user.keyboard('{Enter}')
    expect(root).toHaveAttribute('aria-checked', 'false')
    await user.keyboard(' ')
    expect(root).toHaveAttribute('aria-checked', 'true')
  })

  it('reports a mixed checkbox and keeps the indicator for it', async () => {
    @Component({
      imports: [Checkbox],
      template: `<span hamurCheckboxRoot data-testid="root" indeterminate
        ><span hamurCheckboxIndicator data-testid="indicator"></span
      ></span>`,
    })
    class Host {}
    const { container } = await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveAttribute('aria-checked', 'mixed')
    expect(root).toHaveAttribute('data-indeterminate')
    expect(root).not.toHaveAttribute('data-checked')
    expect(root).not.toHaveAttribute('data-unchecked')
    expect(screen.getByTestId('indicator')).toHaveAttribute('data-indeterminate')
    expect(container.querySelector('input')!.indeterminate).toBe(true)
  })

  it('keeps the indicator with keepMounted and removes it otherwise', async () => {
    @Component({
      imports: [Checkbox],
      template: `<span hamurCheckboxRoot
        ><span hamurCheckboxIndicator keepMounted data-testid="indicator"></span
      ></span>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('indicator')).toHaveAttribute('data-unchecked')
  })

  it('throws outside a root, with upstream text', async () => {
    @Component({ imports: [Checkbox], template: `<span hamurCheckboxIndicator></span>` })
    class Host {}
    await expect(render(Host)).rejects.toThrow(
      'Base UI: CheckboxRootContext is missing. Checkbox parts must be placed within <Checkbox.Root>.',
    )
  })

  it('controls checked from outside and snaps back when canceled', async () => {
    @Component({
      imports: [Checkbox],
      template: `
        <span
          hamurCheckboxRoot
          data-testid="a"
          [checked]="checked()"
          (checkedChange)="checked.set($event.checked)"
        ></span>
        <span hamurCheckboxRoot data-testid="b" (checkedChange)="$event.details.cancel()"></span>
      `,
    })
    class Host {
      checked = signal(false)
    }
    const { user, component, container } = await render(Host)
    await user.click(screen.getByTestId('a'))
    expect(component.checked()).toBe(true)
    expect(screen.getByTestId('a')).toHaveAttribute('aria-checked', 'true')
    await user.click(screen.getByTestId('b'))
    expect(screen.getByTestId('b')).toHaveAttribute('aria-checked', 'false')
    expect(container.querySelectorAll('input')[1].checked).toBe(false)
  })

  it('submits the value while ticked, the unchecked value while not', async () => {
    @Component({
      imports: [Checkbox],
      template: `<form data-testid="form">
        <span hamurCheckboxRoot name="a" value="yes" uncheckedValue="no" data-testid="root"></span>
      </form>`,
    })
    class Host {}
    const { user } = await render(Host)
    const form = screen.getByTestId('form') as HTMLFormElement
    expect(new FormData(form).getAll('a')).toEqual(['no'])
    await user.click(screen.getByTestId('root'))
    expect(new FormData(form).getAll('a')).toEqual(['yes'])
  })

  it('ignores a read-only or disabled checkbox', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [Checkbox],
      template: `
        <span hamurCheckboxRoot readOnly data-testid="a" (checkedChange)="onChange()"></span>
        <span hamurCheckboxRoot disabled data-testid="b" (checkedChange)="onChange()"></span>
      `,
    })
    class Host {
      onChange = onChange
    }
    const { user, container } = await render(Host)
    await user.click(screen.getByTestId('a'))
    await user.click(screen.getByTestId('b'))
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByTestId('a')).toHaveAttribute('aria-readonly', 'true')
    expect(screen.getByTestId('b')).toHaveAttribute('data-disabled')
    expect(Array.from(container.querySelectorAll('input')).map((input) => input.checked)).toEqual([
      false,
      false,
    ])
  })

  it('puts the id on the button with nativeButton and on the input otherwise', async () => {
    @Component({
      imports: [Checkbox],
      template: `
        <span hamurCheckboxRoot id="x" data-testid="a"></span>
        <button hamurCheckboxRoot nativeButton id="y" data-testid="b"></button>
      `,
    })
    class Host {}
    const { container } = await render(Host)
    const [a, b] = [screen.getByTestId('a'), screen.getByTestId('b')]
    expect(a.id).not.toBe('x')
    expect(b.id).toBe('y')
    const inputs = container.querySelectorAll('input')
    expect(inputs[0].id).toBe('x')
    expect(inputs[1].id).toBe('')
    expect(b).toHaveAttribute('type', 'button')
  })

  it('follows an `aria-label` that changes, and a native label that mounts later', async () => {
    @Component({
      imports: [Checkbox],
      template: `
        @if (label()) {
          <label for="c">Associated label</label>
        }
        <span hamurCheckboxRoot id="c" data-testid="root" [attr.aria-label]="ariaLabel()"></span>
      `,
    })
    class Host {
      label = signal(false)
      ariaLabel = signal<string | undefined>(undefined)
    }
    const { component, flush } = await render(Host)
    const root = screen.getByTestId('root')
    expect(root).not.toHaveAttribute('aria-labelledby')

    component.label.set(true)
    await flush()
    await flush()
    expect(root).toHaveAccessibleName('Associated label')

    component.ariaLabel.set('Custom name')
    await flush()
    await flush()
    expect(root).toHaveAccessibleName('Custom name')

    component.ariaLabel.set(undefined)
    await flush()
    await flush()
    expect(root).toHaveAccessibleName('Associated label')
  })
})

describe('Checkbox.Indicator (translated conformance)', () => {
  // The upstream tests wrap the indicator in `CheckboxRootContext.Provider`; here a checked root
  // provides the context. A `ref` and a `render` callback are unreachable by design (README).
  it('forwards attributes, styles and class names', async () => {
    @Component({
      imports: [Checkbox],
      template: `<span hamurCheckboxRoot [checked]="true"
        ><span
          hamurCheckboxIndicator
          data-testid="indicator"
          class="native"
          lang="en"
          style="color: red"
          [className]="className"
        ></span
      ></span>`,
    })
    class Host {
      className = (state: { checked: boolean }) => (state.checked ? 'on' : 'off')
    }
    await render(Host)
    const indicator = screen.getByTestId('indicator')
    expect(indicator.tagName).toBe('SPAN')
    expect(indicator).toHaveAttribute('lang', 'en')
    expect(indicator.style.color).toBe('red')
    expect(indicator).toHaveClass('native', 'on')
  })

  it('applies a className string', async () => {
    @Component({
      imports: [Checkbox],
      template: `<span hamurCheckboxRoot [checked]="true"
        ><span hamurCheckboxIndicator data-testid="indicator" className="custom"></span
      ></span>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('indicator')).toHaveClass('custom')
  })
})

describe('Checkbox back-to-back events (zoneless)', () => {
  it('toggles from the current state on clicks that arrive before the next render', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [Checkbox],
      template: `<span
        hamurCheckboxRoot
        data-testid="root"
        (checkedChange)="onChange($event.checked)"
      ></span>`,
    })
    class Host {
      onChange = onChange
    }
    const { flush } = await render(Host)
    const root = screen.getByTestId('root')
    root.click()
    root.click()
    root.click()
    await flush()
    expect(onChange.mock.calls.map((call) => call[0])).toEqual([true, false, true])
    expect(root).toHaveAttribute('aria-checked', 'true')
    root.click()
    root.click()
    await flush()
    expect(onChange.mock.calls.map((call) => call[0])).toEqual([true, false, true, false, true])
    expect(root).toHaveAttribute('aria-checked', 'true')
  })

  it('starts each click from the value the previous one set, for a controlled checkbox', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [Checkbox],
      template: `<span
        hamurCheckboxRoot
        data-testid="root"
        [checked]="checked()"
        (checkedChange)="checked.set($event.checked); onChange($event.checked)"
      ></span>`,
    })
    class Host {
      checked = signal(false)
      onChange = onChange
    }
    const { flush, container, component } = await render(Host)
    const root = screen.getByTestId('root')
    root.click()
    root.click()
    root.click()
    await flush()
    expect(onChange.mock.calls.map((call) => call[0])).toEqual([true, false, true])
    expect(component.checked()).toBe(true)
    expect(root).toHaveAttribute('aria-checked', 'true')
    expect(container.querySelector('input')!.checked).toBe(true)
  })

  it('goes back to the prop when a controlled checkbox does not take the change', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [Checkbox],
      template: `<span
        hamurCheckboxRoot
        data-testid="root"
        [checked]="false"
        (checkedChange)="onChange($event.checked)"
      ></span>`,
    })
    class Host {
      onChange = onChange
    }
    const { flush, container } = await render(Host)
    const root = screen.getByTestId('root')
    root.click()
    await flush()
    expect(container.querySelector('input')!.checked).toBe(false)
    expect(root).toHaveAttribute('aria-checked', 'false')
    root.click()
    await flush()
    expect(onChange.mock.calls.map((call) => call[0])).toEqual([true, true])
    expect(root).toHaveAttribute('aria-checked', 'false')
  })

  it('takes Space presses back to back', async () => {
    const onChange = vi.fn()
    @Component({
      imports: [Checkbox],
      template: `<span
        hamurCheckboxRoot
        data-testid="root"
        tabindex="0"
        (checkedChange)="onChange($event.checked)"
      ></span>`,
    })
    class Host {
      onChange = onChange
    }
    const { user } = await render(Host)
    const root = screen.getByTestId('root')
    root.focus()
    await user.keyboard('  ')
    expect(onChange.mock.calls.map((call) => call[0])).toEqual([true, false])
  })
})

describe('Checkbox in a Field', () => {
  it('marks the field filled and dirty, and registers its input', async () => {
    @Component({
      imports: [Checkbox, Field],
      template: `<div hamurFieldRoot data-testid="field">
        <span hamurCheckboxRoot data-testid="root"></span>
      </div>`,
    })
    class Host {}
    const { user } = await render(Host)
    const field = screen.getByTestId('field')
    expect(field).not.toHaveAttribute('data-filled')
    await user.click(screen.getByTestId('root'))
    expect(field).toHaveAttribute('data-filled')
    expect(field).toHaveAttribute('data-dirty')
    await user.click(screen.getByTestId('root'))
    expect(field).not.toHaveAttribute('data-filled')
    expect(field).not.toHaveAttribute('data-dirty')
  })
})

describe('Checkbox.Indicator animations (translated)', () => {
  // Upstream counts the indicators at each commit of a `React.Profiler`: all ten must leave in
  // the same commit. Here a mutation observer sees every removal; they must share one batch.
  // The exit animation outlasts a loaded frame: with 1ms, an indicator whose animation already
  // ended before the frame callback looked it up has none to await and leaves ahead of the rest.
  it.skipIf(isJSDOM)(
    'removes all indicators together when multiple checkboxes are unchecked',
    async () => {
      ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = false
      @Component({
        imports: [Checkbox],
        styles: `
          @keyframes test-anim {
            to {
              opacity: 0;
            }
          }
          .animation-test-indicator[data-ending-style] {
            animation: test-anim 50ms;
          }
        `,
        template: `
          <button (click)="checked.set(false)">Uncheck</button>
          <div data-testid="list">
            @for (item of items; track item) {
              <span hamurCheckboxRoot [checked]="checked()"
                ><span
                  hamurCheckboxIndicator
                  class="animation-test-indicator"
                  [attr.data-testid]="'indicator-' + item"
                ></span
              ></span>
            }
          </div>
        `,
      })
      class Host {
        items = Array.from({ length: 10 }, (_, index) => index)
        checked = signal(true)
      }
      const { user } = await render(Host)
      const counts: number[] = []
      const list = screen.getByTestId('list')
      const observer = new MutationObserver(() => {
        counts.push(document.querySelectorAll('[data-testid^="indicator-"]').length)
      })
      observer.observe(list, { childList: true, subtree: true })
      await user.click(screen.getByText('Uncheck'))
      await waitFor(() => {
        expect(screen.queryByTestId('indicator-0')).toBe(null)
      })
      observer.disconnect()
      expect(screen.queryByTestId('indicator-9')).toBe(null)
      expect(counts).toContain(0)
      expect(counts.every((count) => count === 0 || count === 10)).toBe(true)
    },
  )
})

describe.skipIf(isJSDOM)('Checkbox Enter key in a Form (translated)', () => {
  it('submits the form when Enter is pressed while focused', async () => {
    const submitSpy = vi.fn()
    const submitClickSpy = vi.fn()
    @Component({
      imports: [Checkbox, Field, Form],
      template: `<form hamurForm (submit)="onSubmit($event)">
        <div hamurFieldRoot name="test-checkbox"><span hamurCheckboxRoot></span></div>
        <button type="submit" (click)="onClick()">Submit</button>
      </form>`,
    })
    class Host {
      onSubmit(event: SubmitEvent) {
        event.preventDefault()
        submitSpy({
          value: new FormData(event.currentTarget as HTMLFormElement).get('test-checkbox'),
          submitter: event.submitter,
        })
      }
      onClick = submitClickSpy
    }
    const { user } = await render(Host)
    const checkbox = screen.getByRole('checkbox')
    await user.keyboard('[Tab]')
    expect(checkbox).toHaveFocus()
    await user.keyboard('[Enter]')
    expect(submitSpy).toHaveBeenCalledTimes(1)
    expect(submitSpy.mock.calls[0][0].value).toBe(null)
    expect(submitSpy.mock.calls[0][0].submitter).toBe(
      screen.getByRole('button', { name: 'Submit' }),
    )
    expect(submitClickSpy).toHaveBeenCalledTimes(1)
    expect(checkbox).toHaveAttribute('aria-checked', 'false')
  })

  it('does not submit the form with Enter when an ancestor prevents default', async () => {
    // React's synthetic `defaultPrevented` is still false for the ancestor; a native event
    // reports the cancellation of the browser's Enter default, so only the outcome is asserted.
    const submitSpy = vi.fn()
    @Component({
      imports: [Checkbox, Form],
      template: `<form hamurForm (submit)="onSubmit($event)" (keydown)="$event.preventDefault()">
        <span hamurCheckboxRoot></span>
        <button type="submit">Submit</button>
      </form>`,
    })
    class Host {
      onSubmit(event: SubmitEvent) {
        event.preventDefault()
        submitSpy()
      }
    }
    const { user } = await render(Host)
    const checkbox = screen.getByRole('checkbox')
    await user.keyboard('[Tab]')
    expect(checkbox).toHaveFocus()
    await user.keyboard('[Enter]')
    expect(submitSpy).not.toHaveBeenCalled()
    expect(checkbox).toHaveAttribute('aria-checked', 'false')
  })

  it('submits the form with Enter when readOnly', async () => {
    const submitSpy = vi.fn()
    @Component({
      imports: [Checkbox, Form],
      template: `<form hamurForm (submit)="onSubmit($event)">
        <span hamurCheckboxRoot readOnly></span>
        <button type="submit">Submit</button>
      </form>`,
    })
    class Host {
      onSubmit(event: SubmitEvent) {
        event.preventDefault()
        submitSpy(event.submitter)
      }
    }
    const { user } = await render(Host)
    const checkbox = screen.getByRole('checkbox')
    await user.keyboard('[Tab]')
    expect(checkbox).toHaveFocus()
    await user.keyboard('[Enter]')
    expect(submitSpy).toHaveBeenCalledTimes(1)
    expect(submitSpy.mock.calls[0][0]).toBe(screen.getByRole('button', { name: 'Submit' }))
    expect(checkbox).toHaveAttribute('aria-checked', 'false')
  })

  it('submits the form once with Enter when rendered as a native button', async () => {
    const submitSpy = vi.fn()
    const submitClickSpy = vi.fn()
    @Component({
      imports: [Checkbox, Form],
      template: `<form hamurForm (submit)="onSubmit($event)">
        <button hamurCheckboxRoot nativeButton></button>
        <button type="submit" (click)="onClick()">Submit</button>
      </form>`,
    })
    class Host {
      onSubmit(event: SubmitEvent) {
        event.preventDefault()
        submitSpy(event.submitter)
      }
      onClick = submitClickSpy
    }
    const { user } = await render(Host)
    const checkbox = screen.getByRole('checkbox')
    await user.keyboard('[Tab]')
    expect(checkbox).toHaveFocus()
    await user.keyboard('[Enter]')
    expect(submitSpy).toHaveBeenCalledTimes(1)
    expect(submitSpy.mock.calls[0][0]).toBe(screen.getByRole('button', { name: 'Submit' }))
    expect(submitClickSpy).toHaveBeenCalledTimes(1)
    expect(checkbox).toHaveAttribute('aria-checked', 'false')
  })

  it('submits to an external form with Enter when `form` is provided', async () => {
    const submitSpy = vi.fn()
    @Component({
      imports: [Checkbox],
      template: `
        <span hamurCheckboxRoot name="test-checkbox" form="external-form"></span>
        <form id="external-form" (submit)="onSubmit($event)">
          <button type="submit">Submit</button>
        </form>
      `,
    })
    class Host {
      onSubmit(event: SubmitEvent) {
        event.preventDefault()
        submitSpy(event.submitter)
      }
    }
    const { user } = await render(Host)
    const checkbox = screen.getByRole('checkbox')
    await user.keyboard('[Tab]')
    expect(checkbox).toHaveFocus()
    await user.keyboard('[Enter]')
    expect(submitSpy).toHaveBeenCalledTimes(1)
    expect(submitSpy.mock.calls[0][0]).toBe(screen.getByRole('button', { name: 'Submit' }))
    expect(checkbox).toHaveAttribute('aria-checked', 'false')
  })
})
