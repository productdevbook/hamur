import * as React from 'react'
import { shadowContainer } from '../neutral/shadow'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { Stepper } from '@base-ui/react/stepper'
import { Form } from '@base-ui/react/form'
import { Menu } from '@base-ui/react/menu'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { createRenderer } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import {
  STEPS,
  Checkout,
  announced,
  button,
  completed,
  control,
  current,
  description,
  field,
  focus,
  indicator,
  item,
  list,
  nativeInput,
  next,
  panel,
  previous,
  queryPanel,
  requiredField,
  separator,
  settle,
  status,
  step,
  stepper,
  title,
  wait,
} from './fixtures'

/**
 * The behavior tests of Stepper. Upstream has no stepper, so this file is the spec
 * (`docs/design/log/stepper.md`: the 42 decisions, the API and the neutral suite plan, on top of
 * `stepper-research.md`): it is written once in the neutral form and runs on every adapter and on
 * the React mirror.
 *
 * Steps are found by `data-testid` (`step-<value>` is the Trigger, `item-<value>`, `panel-<value>`,
 * `title-<value>`), so a broken accessible name fails its own test only. The default stepper is
 * the four checkout steps Address, Shipping, Payment and Review in the `'list'` pattern, `linear`,
 * on Address, with Previous ("Back") and Next ("Continue") after the List; a step's Panel holds a
 * paragraph unless a test gives it fields.
 */

const TABS = { pattern: 'tabs' }
const getStepHref = (value: string) => `#${value}`

/** The Item and every part of a step that carries the step's data attributes. */
const parts = (value: string) => [
  item(value),
  step(value),
  indicator(value),
  title(value),
  description(value),
  separator(value),
]

/** A Field validator that accepts "ok" only. */
const onlyOk = (value: unknown) => (value === 'ok' ? null : 'Type ok')

/** A required, empty Base UI Field `street` in the Address step. */
const STREET = { address: requiredField('street') }

function actionsMenu() {
  return (
    <Menu.Root>
      <Menu.Trigger data-testid="menu-trigger">More</Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup data-testid="menu">
            <Menu.Item>Rename</Menu.Item>
            <Menu.Item>Remove</Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

/** The checkout whose Shipping Panel focuses its Carrier input through `initialFocus`. */
function FocusTarget(props: { kind: 'ref' | 'function' }) {
  const ref = React.useRef<HTMLInputElement>(null)
  return (
    <Checkout
      options={{
        content: {
          shipping: (
            <div>
              <input aria-label="Note" data-testid="control-note" />
              <input aria-label="Carrier" data-testid="control-carrier" ref={ref} />
            </div>
          ),
        },
        panelProps: {
          shipping: { initialFocus: props.kind === 'ref' ? ref : () => ref.current },
        },
      }}
    />
  )
}

describe('<Stepper />', () => {
  const { render, renderToString } = createRenderer()

  describe("roles and ARIA, 'list'", () => {
    it('renders an ol with one li per Item and no list role attribute', async () => {
      await render(<Checkout />)

      expect(list().tagName).toBe('OL')
      expect(list()).not.toHaveAttribute('role')
      STEPS.forEach((value) => {
        expect(item(value).tagName).toBe('LI')
        expect(item(value)).not.toHaveAttribute('role')
      })
      expect(screen.getAllByRole('listitem')).toHaveLength(STEPS.length)
      expect(screen.getByRole('list', { name: 'Checkout' })).toBe(list())
    })

    it('sets aria-current="step" on the current Trigger only', async () => {
      await render(<Checkout rootProps={{ defaultValue: 'shipping' }} />)

      expect(step('shipping')).toHaveAttribute('aria-current', 'step')
      expect(item('shipping')).not.toHaveAttribute('aria-current')
      expect(stepper().querySelectorAll('[aria-current]')).toHaveLength(1)
    })

    it('sets aria-current="step" on the current li when it has no Trigger', async () => {
      await render(
        <Checkout rootProps={{ defaultValue: 'shipping' }} options={{ noTrigger: true }} />,
      )

      expect(item('shipping')).toHaveAttribute('aria-current', 'step')
      expect(item('address')).not.toHaveAttribute('aria-current')
      expect(stepper().querySelectorAll('[aria-current]')).toHaveLength(1)
    })

    it('sets no aria-selected, role="tab" or role="tablist"', async () => {
      await render(<Checkout rootProps={{ defaultValue: 'shipping' }} />)

      expect(stepper().querySelectorAll('[aria-selected]')).toHaveLength(0)
      expect(screen.queryAllByRole('tab')).toHaveLength(0)
      expect(screen.queryByRole('tablist')).toBe(null)
      expect(screen.queryAllByRole('tabpanel')).toHaveLength(0)
    })

    it('renders Panels as groups labelled by their Title, with tabindex -1', async () => {
      await render(<Checkout />)

      STEPS.forEach((value) => {
        expect(panel(value)).toHaveAttribute('role', 'group')
        expect(panel(value)).toHaveAttribute('aria-labelledby', title(value).id)
        expect(panel(value)).toHaveAttribute('tabindex', '-1')
      })
      expect(title('address').id).not.toBe('')
      expect(screen.getByRole('group', { name: 'Address' })).toBe(panel('address'))
    })

    it('names a Trigger by its Title and not by its Indicator or Description', async () => {
      await render(<Checkout options={{ description: true }} />)

      expect(indicator('address').textContent).toBe('1')
      expect(step('address')).toHaveAttribute('aria-labelledby', title('address').id)
      expect(screen.getByRole('button', { name: 'Address' })).toBe(step('address'))
      expect(screen.getByRole('button', { name: 'Shipping' })).toBe(step('shipping'))
    })

    it('describes a Trigger by its Description', async () => {
      await render(<Checkout options={{ description: true }} />)

      expect(description('shipping').id).not.toBe('')
      expect(step('shipping')).toHaveAttribute('aria-describedby', description('shipping').id)
      expect(step('shipping')).toHaveAccessibleDescription('Choose a carrier')
    })

    it('names a Trigger without a Title by its own content', async () => {
      await render(
        <Stepper.Root defaultValue="address">
          <Stepper.List aria-label="Checkout">
            <Stepper.Item value="address">
              <Stepper.Trigger data-testid="step-address">Address</Stepper.Trigger>
            </Stepper.Item>
          </Stepper.List>
        </Stepper.Root>,
      )

      expect(step('address')).not.toHaveAttribute('aria-labelledby')
      expect(screen.getByRole('button', { name: 'Address' })).toBe(step('address'))
    })

    it('hides the Indicator and the Separator', async () => {
      await render(<Checkout options={{ separator: true }} />)

      expect(indicator('address')).toHaveAttribute('aria-hidden', 'true')
      expect(separator('address')).toHaveAttribute('aria-hidden', 'true')
    })

    it('sets type="button" on Trigger, Previous and Next', async () => {
      await render(<Checkout />)

      expect(step('address')).toHaveAttribute('type', 'button')
      expect(previous()).toHaveAttribute('type', 'button')
      expect(next()).toHaveAttribute('type', 'button')
    })

    it('sets aria-disabled on an unreachable Trigger only', async () => {
      await render(<Checkout />)

      expect(step('address')).not.toHaveAttribute('aria-disabled')
      expect(step('shipping')).not.toHaveAttribute('aria-disabled')
      expect(step('payment')).toHaveAttribute('aria-disabled', 'true')
      expect(step('review')).toHaveAttribute('aria-disabled', 'true')
      expect(step('payment')).not.toHaveAttribute('disabled')
    })
  })

  describe("roles and ARIA, 'tabs'", () => {
    it('renders ol role="tablist" with li role="presentation" and button role="tab"', async () => {
      await render(<Checkout rootProps={TABS} />)

      expect(list().tagName).toBe('OL')
      expect(list()).toHaveAttribute('role', 'tablist')
      expect(screen.getByRole('tablist', { name: 'Checkout' })).toBe(list())
      STEPS.forEach((value) => {
        expect(item(value).tagName).toBe('LI')
        expect(item(value)).toHaveAttribute('role', 'presentation')
        expect(step(value).tagName).toBe('BUTTON')
        expect(step(value)).toHaveAttribute('role', 'tab')
      })
    })

    it('sets aria-selected true on the current tab and false on the others', async () => {
      await render(<Checkout rootProps={{ ...TABS, defaultValue: 'shipping' }} />)

      expect(step('shipping')).toHaveAttribute('aria-selected', 'true')
      ;['address', 'payment', 'review'].forEach((value) => {
        expect(step(value)).toHaveAttribute('aria-selected', 'false')
      })
    })

    it('sets no aria-current', async () => {
      await render(<Checkout rootProps={{ ...TABS, defaultValue: 'shipping' }} />)

      expect(step('shipping')).toHaveAttribute('aria-selected', 'true')
      expect(stepper().querySelectorAll('[aria-current]')).toHaveLength(0)
    })

    it('sets aria-controls to the mounted Panel only', async () => {
      await render(
        <Checkout rootProps={TABS} options={{ panelProps: { payment: { keepMounted: false } } }} />,
      )

      expect(panel('address').id).not.toBe('')
      expect(step('address')).toHaveAttribute('aria-controls', panel('address').id)
      expect(step('shipping')).toHaveAttribute('aria-controls', panel('shipping').id)
      expect(queryPanel('payment')).toBe(null)
      expect(step('payment')).not.toHaveAttribute('aria-controls')
    })

    it('renders the Panels as tabpanels labelled by their Title, the current one with tabindex 0', async () => {
      await render(<Checkout rootProps={TABS} />)

      STEPS.forEach((value) => {
        expect(panel(value)).toHaveAttribute('role', 'tabpanel')
        expect(panel(value)).toHaveAttribute('aria-labelledby', title(value).id)
      })
      expect(panel('address')).toHaveAttribute('tabindex', '0')
      expect(screen.getByRole('tabpanel', { name: 'Address' })).toBe(panel('address'))
    })

    it.each([
      { name: "'tabs' horizontal", pattern: 'tabs', orientation: 'horizontal', expected: null },
      { name: "'tabs' vertical", pattern: 'tabs', orientation: 'vertical', expected: 'vertical' },
      { name: "'list' vertical", pattern: 'list', orientation: 'vertical', expected: null },
    ])(
      'sets aria-orientation $expected on the List when $name',
      async ({ pattern, orientation, expected }) => {
        await render(<Checkout rootProps={{ pattern, orientation }} />)

        expect(list()).toHaveAttribute('data-orientation', orientation)
        expect(list().getAttribute('aria-orientation')).toBe(expected)
      },
    )

    it.each([
      { name: "'list'", rootProps: {} },
      { name: "'tabs'", rootProps: TABS },
    ])('never sets aria-posinset or aria-setsize in $name', async ({ rootProps }) => {
      await render(<Checkout rootProps={rootProps} />)

      expect(stepper().querySelectorAll('[aria-posinset], [aria-setsize]')).toHaveLength(0)
    })

    it.each([
      { name: "'list'", rootProps: {} },
      { name: "'tabs'", rootProps: TABS },
    ])("renders the status region as the Root's next sibling in $name", async ({ rootProps }) => {
      await render(<Checkout rootProps={rootProps} />)

      expect(status()).toHaveAttribute('role', 'status')
      expect(status()).toHaveAttribute('aria-live', 'polite')
      expect(status()).toHaveAttribute('aria-atomic', 'true')
      expect(status().textContent).toBe('')
    })
  })

  describe('data attributes', () => {
    it('sets data-current and data-index on the Item and its parts', async () => {
      await render(
        <Checkout
          rootProps={{ defaultValue: 'shipping' }}
          options={{ description: true, separator: true }}
        />,
      )

      parts('shipping').forEach((element) => {
        expect(element).toHaveAttribute('data-current')
        expect(element).toHaveAttribute('data-index', '1')
      })
      parts('address').forEach((element) => {
        expect(element).not.toHaveAttribute('data-current')
        expect(element).toHaveAttribute('data-index', '0')
      })
    })

    it.each([
      { name: 'data-invalid', props: { invalid: true } },
      { name: 'data-optional', props: { optional: true } },
      { name: 'data-disabled', props: { disabled: true } },
      { name: 'data-completed', props: { completed: true } },
    ])('sets $name on the Item and its parts from the Item prop', async ({ name, props }) => {
      await render(<Checkout options={{ description: true, itemProps: { shipping: props } }} />)

      ;[
        item('shipping'),
        step('shipping'),
        indicator('shipping'),
        title('shipping'),
        description('shipping'),
      ].forEach((element) => {
        expect(element).toHaveAttribute(name)
      })
      expect(item('payment')).not.toHaveAttribute(name)
    })

    it('sets data-completed on a step after Next leaves it', async () => {
      const { user } = await render(<Checkout options={{ separator: true }} />)

      expect(completed()).toEqual([])
      await user.click(next())
      expect(completed()).toEqual(['address'])
      expect(step('address')).toHaveAttribute('data-completed')
      expect(separator('address')).toHaveAttribute('data-completed')
      expect(panel('address')).toHaveAttribute('data-completed')
    })

    it('sets data-unreachable on the steps that cannot be reached', async () => {
      await render(<Checkout />)

      expect(item('shipping')).not.toHaveAttribute('data-unreachable')
      expect(item('payment')).toHaveAttribute('data-unreachable')
      expect(step('payment')).toHaveAttribute('data-unreachable')
      expect(item('review')).toHaveAttribute('data-unreachable')
    })

    it.each([
      {
        name: 'the defaults',
        rootProps: {},
        expected: { pattern: 'list', linear: true, orientation: 'horizontal', disabled: false },
      },
      {
        name: "'tabs', linear={false}, vertical and disabled",
        rootProps: { pattern: 'tabs', linear: false, orientation: 'vertical', disabled: true },
        expected: { pattern: 'tabs', linear: false, orientation: 'vertical', disabled: true },
      },
    ])(
      'sets data-pattern, data-linear, data-orientation and data-disabled on Root and List for $name',
      async ({ rootProps, expected }) => {
        await render(<Checkout rootProps={rootProps} />)

        expect(stepper()).toHaveAttribute('data-pattern', expected.pattern)
        expect(stepper().hasAttribute('data-linear')).toBe(expected.linear)
        expect(stepper()).toHaveAttribute('data-orientation', expected.orientation)
        expect(stepper().hasAttribute('data-disabled')).toBe(expected.disabled)
        expect(list()).toHaveAttribute('data-pattern', expected.pattern)
        expect(list()).toHaveAttribute('data-orientation', expected.orientation)
        expect(item('address')).toHaveAttribute('data-orientation', expected.orientation)
      },
    )

    it('sets data-hidden on the Panels that are not current', async () => {
      await render(<Checkout rootProps={{ defaultValue: 'shipping' }} />)

      expect(panel('shipping')).not.toHaveAttribute('data-hidden')
      expect(panel('shipping')).toHaveAttribute('data-current')
      expect(panel('address')).toHaveAttribute('data-hidden')
      expect(panel('payment')).toHaveAttribute('data-hidden')
    })

    it('sets data-activation-direction forward after Next and backward after Previous', async () => {
      const { user } = await render(<Checkout />)

      expect(panel('address')).toHaveAttribute('data-activation-direction', 'none')
      await user.click(next())
      expect(panel('shipping')).toHaveAttribute('data-activation-direction', 'forward')
      await user.click(previous())
      expect(panel('address')).toHaveAttribute('data-activation-direction', 'backward')
    })

    it.each([
      { name: 'Next at the last step', defaultValue: 'review', bound: 'next', other: 'previous' },
      {
        name: 'Previous at the first step',
        defaultValue: 'address',
        bound: 'previous',
        other: 'next',
      },
    ])('sets data-disabled on $name only', async ({ defaultValue, bound, other }) => {
      await render(<Checkout rootProps={{ defaultValue }} />)

      expect(screen.getByTestId(bound)).toHaveAttribute('data-disabled')
      expect(screen.getByTestId(other)).not.toHaveAttribute('data-disabled')
    })
  })

  describe('value', () => {
    it('shows the Panel of defaultValue', async () => {
      await render(<Checkout rootProps={{ defaultValue: 'payment' }} />)

      expect(current()).toEqual(['payment'])
      expect(panel('payment')).not.toHaveAttribute('hidden')
      ;['address', 'shipping', 'review'].forEach((value) => {
        expect(panel(value)).toHaveAttribute('hidden')
      })
    })

    it('follows a controlled value and asks onValueChange for every change', async () => {
      const onValueChange = vi.fn()
      const { user, setProps } = await render(
        <Checkout rootProps={{ value: 'shipping', onValueChange }} />,
      )

      expect(current()).toEqual(['shipping'])
      await user.click(step('address'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('address')
      expect(current()).toEqual(['shipping'])
      await setProps({ rootProps: { value: 'payment', onValueChange } })
      expect(current()).toEqual(['payment'])
      expect(panel('payment')).not.toHaveAttribute('hidden')
    })

    it('falls back to the first enabled step for a value that matches no step, reason missing', async () => {
      const onValueChange = vi.fn()
      await expect(async () => {
        await render(
          <Checkout
            rootProps={{ defaultValue: 'nowhere', onValueChange }}
            options={{ itemProps: { address: { disabled: true } } }}
          />,
        )
        await wait(20)
      }).toWarnDev('value')

      expect(current()).toEqual(['shipping'])
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('shipping')
      expect(onValueChange.mock.calls[0][1].reason).toBe('missing')
    })

    it('falls back to the first enabled step when the current step becomes disabled, reason disabled', async () => {
      const onValueChange = vi.fn()
      const { setProps } = await render(
        <Checkout rootProps={{ defaultValue: 'payment', onValueChange }} />,
      )

      expect(current()).toEqual(['payment'])
      await setProps({ options: { itemProps: { payment: { disabled: true } } } })
      expect(current()).toEqual(['address'])
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('address')
      expect(onValueChange.mock.calls[0][1].reason).toBe('disabled')
    })

    it('keeps the step when onValueChange cancels', async () => {
      const onValueChange = vi.fn((_value: unknown, details: { cancel(): void }) =>
        details.cancel(),
      )
      const { user } = await render(<Checkout rootProps={{ onValueChange }} />)

      await user.click(next())
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('shipping')
      expect(current()).toEqual(['address'])
      expect(panel('address')).not.toHaveAttribute('hidden')
      expect(completed()).toEqual([])
    })

    it.each([
      {
        name: 'a Trigger press',
        reason: 'trigger-press',
        defaultValue: 'shipping',
        expected: 'address',
        run: async ({ user }: any) => user.click(step('address')),
      },
      {
        name: 'Next',
        reason: 'next-press',
        defaultValue: 'address',
        expected: 'shipping',
        run: async ({ user }: any) => user.click(next()),
      },
      {
        name: 'Previous',
        reason: 'previous-press',
        defaultValue: 'shipping',
        expected: 'address',
        run: async ({ user }: any) => user.click(previous()),
      },
      {
        name: 'actionsRef.next()',
        reason: 'imperative-action',
        defaultValue: 'address',
        expected: 'shipping',
        run: async ({ actionsRef }: any) => {
          await act(async () => {
            actionsRef.current.next()
          })
        },
      },
    ])('reports the $reason reason for $name', async ({ reason, defaultValue, expected, run }) => {
      const onValueChange = vi.fn()
      const actionsRef: { current: any } = { current: null }
      const { user } = await render(
        <Checkout rootProps={{ defaultValue, onValueChange, actionsRef }} />,
      )

      expect(current()).toEqual([defaultValue])
      await run({ user, actionsRef })
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe(expected)
      expect(onValueChange.mock.calls[0][1].reason).toBe(reason)
      expect(current()).toEqual([expected])
    })
  })

  describe('Next and Previous', () => {
    it('Next goes to the next step', async () => {
      const { user } = await render(<Checkout />)

      await user.click(next())
      expect(current()).toEqual(['shipping'])
      expect(panel('shipping')).not.toHaveAttribute('hidden')
      expect(panel('address')).toHaveAttribute('hidden')
    })

    it('Previous goes to the previous step', async () => {
      const { user } = await render(<Checkout rootProps={{ defaultValue: 'payment' }} />)

      await user.click(previous())
      expect(current()).toEqual(['shipping'])
    })

    it.each([
      { name: 'Next', control: 'next', defaultValue: 'address', expected: 'payment' },
      { name: 'Previous', control: 'previous', defaultValue: 'payment', expected: 'address' },
    ])('$name skips a disabled step', async ({ control: testId, defaultValue, expected }) => {
      const { user } = await render(
        <Checkout
          rootProps={{ defaultValue }}
          options={{ itemProps: { shipping: { disabled: true } } }}
        />,
      )

      await user.click(screen.getByTestId(testId))
      expect(current()).toEqual([expected])
    })

    it.each([
      {
        name: 'Previous at the first step',
        control: 'previous',
        defaultValue: 'address',
        itemProps: {},
      },
      {
        name: 'Previous at the first enabled step',
        control: 'previous',
        defaultValue: 'shipping',
        itemProps: { address: { disabled: true } },
      },
      { name: 'Next at the last step', control: 'next', defaultValue: 'review', itemProps: {} },
      {
        name: 'Next at the last enabled step',
        control: 'next',
        defaultValue: 'payment',
        itemProps: { review: { disabled: true } },
      },
    ])(
      '$name is focusable, aria-disabled and does nothing',
      async ({ control: testId, defaultValue, itemProps }) => {
        const onValueChange = vi.fn()
        const { user } = await render(
          <Checkout rootProps={{ defaultValue, onValueChange }} options={{ itemProps }} />,
        )
        const bound = screen.getByTestId(testId)

        expect(bound).toHaveAttribute('aria-disabled', 'true')
        expect(bound).not.toHaveAttribute('disabled')
        await user.click(bound)
        expect(bound).toHaveFocus()
        expect(onValueChange).not.toHaveBeenCalled()
        expect(current()).toEqual([defaultValue])
      },
    )

    it('Next and Previous do not submit the enclosing form', async () => {
      const onSubmit = vi.fn((event: Event) => event.preventDefault())
      const { user } = await render(
        <form onSubmit={onSubmit}>
          <Checkout />
        </form>,
      )

      await user.click(next())
      expect(current()).toEqual(['shipping'])
      await user.click(previous())
      expect(current()).toEqual(['address'])
      expect(onSubmit).not.toHaveBeenCalled()
    })
  })

  describe('prop: linear', () => {
    it('refuses Next while a required Field in the step is empty', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Checkout rootProps={{ onValueChange }} options={{ content: STREET }} />,
      )

      expect(field('street')).not.toHaveAttribute('data-invalid')
      await user.click(next())
      expect(current()).toEqual(['address'])
      expect(onValueChange).not.toHaveBeenCalled()
      expect(field('street')).toHaveAttribute('data-invalid')
      expect(control('street')).toHaveAttribute('aria-invalid', 'true')
    })

    it('validates only the Fields inside the current Panel', async () => {
      const { user } = await render(
        <Checkout
          options={{
            content: {
              address: requiredField('street', {}, { defaultValue: 'Main Street' }),
              shipping: requiredField('carrier'),
            },
          }}
          after={requiredField('coupon')}
        />,
      )

      await user.click(next())
      expect(current()).toEqual(['shipping'])
      expect(field('carrier')).not.toHaveAttribute('data-invalid')
      expect(field('coupon')).not.toHaveAttribute('data-invalid')
    })

    it("passes Next once the step's Fields are valid", async () => {
      const { user } = await render(<Checkout options={{ content: STREET }} />)

      await user.click(next())
      expect(current()).toEqual(['address'])
      await user.type(control('street'), 'Main Street')
      await user.click(next())
      expect(current()).toEqual(['shipping'])
      expect(field('street')).not.toHaveAttribute('data-invalid')
    })

    it('passes Next for a step with no fields', async () => {
      const { user } = await render(<Checkout />)

      expect(stepper()).toHaveAttribute('data-linear')
      await user.click(next())
      expect(current()).toEqual(['shipping'])
    })

    it('refuses Next from an Item with invalid', async () => {
      const onValueChange = vi.fn()
      const { user, setProps } = await render(
        <Checkout
          rootProps={{ onValueChange }}
          options={{ itemProps: { address: { invalid: true } } }}
        />,
      )

      await user.click(next())
      expect(current()).toEqual(['address'])
      expect(onValueChange).not.toHaveBeenCalled()
      await setProps({
        rootProps: { onValueChange },
        options: { itemProps: { address: { invalid: false } } },
      })
      await user.click(next())
      expect(current()).toEqual(['shipping'])
    })

    it('clears the error state of a refused step when its Item invalid turns false', async () => {
      const { user, setProps } = await render(
        <Checkout options={{ itemProps: { address: { invalid: true } } }} />,
      )

      await user.click(next())
      expect(current()).toEqual(['address'])
      expect(item('address')).toHaveAttribute('data-invalid')
      await setProps({ options: { itemProps: { address: { invalid: false } } } })
      expect(item('address')).not.toHaveAttribute('data-invalid')
      expect(title('address').textContent).toBe('Address')
    })

    it('does not block Next on an async validator', async () => {
      const validate = vi.fn(async () => {
        await Promise.resolve()
        return 'Address not found'
      })
      const { user } = await render(
        <Checkout
          options={{
            content: {
              address: requiredField('street', { validate }, { defaultValue: 'Nowhere' }),
            },
          }}
        />,
      )

      await user.click(next())
      expect(current()).toEqual(['shipping'])
    })

    it('never validates on Previous', async () => {
      const { user } = await render(
        <Checkout
          rootProps={{ defaultValue: 'shipping' }}
          options={{ content: { shipping: requiredField('carrier') } }}
        />,
      )

      await user.click(previous())
      expect(current()).toEqual(['address'])
      expect(field('carrier')).not.toHaveAttribute('data-invalid')
      expect(item('shipping')).not.toHaveAttribute('data-invalid')
    })

    it('goes back on a press of an earlier step without validating', async () => {
      const { user } = await render(
        <Checkout
          rootProps={{ defaultValue: 'payment' }}
          options={{ content: { payment: requiredField('card') } }}
        />,
      )

      await user.click(step('address'))
      expect(current()).toEqual(['address'])
      expect(field('card')).not.toHaveAttribute('data-invalid')
    })

    it('validates the current step on a press of the next step', async () => {
      const { user } = await render(<Checkout options={{ content: STREET }} />)

      expect(step('shipping')).not.toHaveAttribute('aria-disabled')
      await user.click(step('shipping'))
      expect(current()).toEqual(['address'])
      expect(field('street')).toHaveAttribute('data-invalid')
    })

    it('does nothing on a press of an unreachable step', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Checkout rootProps={{ onValueChange }} />)

      expect(step('payment')).toHaveAttribute('aria-disabled', 'true')
      await user.click(step('payment'))
      expect(current()).toEqual(['address'])
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('reaches a step past an optional step', async () => {
      const { user } = await render(
        <Checkout options={{ itemProps: { shipping: { optional: true } } }} />,
      )

      expect(step('payment')).not.toHaveAttribute('aria-disabled')
      expect(step('review')).toHaveAttribute('aria-disabled', 'true')
      await user.click(step('payment'))
      expect(current()).toEqual(['payment'])
    })

    it('reaches a step past a completed step', async () => {
      const { user } = await render(<Checkout />)

      await user.click(next())
      await user.click(next())
      await user.click(step('address'))
      expect(current()).toEqual(['address'])
      expect(completed()).toEqual(['address', 'shipping'])
      expect(step('payment')).not.toHaveAttribute('aria-disabled')
      expect(step('review')).toHaveAttribute('aria-disabled', 'true')
      await user.click(step('payment'))
      expect(current()).toEqual(['payment'])
    })

    it('does not reach a step past a completed step that is invalid', async () => {
      const { setProps } = await render(
        <Checkout options={{ itemProps: { shipping: { completed: true } } }} />,
      )

      expect(step('payment')).not.toHaveAttribute('aria-disabled')
      await setProps({ options: { itemProps: { shipping: { completed: true, invalid: true } } } })
      expect(step('payment')).toHaveAttribute('aria-disabled', 'true')
      expect(item('payment')).toHaveAttribute('data-unreachable')
    })

    it('with linear={false} reaches every enabled step and refuses nothing', async () => {
      const { user } = await render(
        <Checkout
          rootProps={{ linear: false }}
          options={{ content: STREET, itemProps: { payment: { disabled: true } } }}
        />,
      )

      expect(step('shipping')).not.toHaveAttribute('aria-disabled')
      expect(step('review')).not.toHaveAttribute('aria-disabled')
      expect(step('review')).not.toHaveAttribute('data-unreachable')
      expect(step('payment')).toHaveAttribute('aria-disabled', 'true')
      await user.click(step('review'))
      expect(current()).toEqual(['review'])
      await user.click(step('address'))
      await user.click(next())
      expect(current()).toEqual(['shipping'])
    })

    it('with linear={false} marks the state of the step a move leaves', async () => {
      const { user } = await render(
        <Checkout rootProps={{ linear: false }} options={{ content: STREET }} />,
      )

      await user.click(next())
      expect(current()).toEqual(['shipping'])
      expect(item('address')).toHaveAttribute('data-invalid')
      expect(item('address')).not.toHaveAttribute('data-completed')
      expect(field('street')).toHaveAttribute('data-invalid')
      await user.click(step('address'))
      await user.type(control('street'), 'Main Street')
      await user.click(step('payment'))
      expect(current()).toEqual(['payment'])
      expect(item('address')).not.toHaveAttribute('data-invalid')
      expect(item('address')).toHaveAttribute('data-completed')
    })
  })

  describe('native controls', () => {
    it('refuses Next while a plain input required in the step is empty', async () => {
      const { user } = await render(
        <Checkout
          rootProps={{ defaultValue: 'shipping' }}
          options={{ content: { shipping: nativeInput('carrier') } }}
        />,
      )

      await user.click(next())
      expect(current()).toEqual(['shipping'])
      await user.type(control('carrier'), 'Post')
      await user.click(next())
      expect(current()).toEqual(['payment'])
    })

    it('focuses the invalid plain input', async () => {
      const { user } = await render(
        <Checkout
          rootProps={{ defaultValue: 'shipping' }}
          options={{ content: { shipping: nativeInput('carrier') } }}
        />,
      )

      await user.click(next())
      await waitFor(() => {
        expect(control('carrier')).toHaveFocus()
      })
    })

    it('skips disabled controls', async () => {
      const { user } = await render(
        <Checkout
          rootProps={{ defaultValue: 'shipping' }}
          options={{ content: { shipping: nativeInput('carrier', { disabled: true }) } }}
        />,
      )

      await user.click(next())
      expect(current()).toEqual(['payment'])
    })

    it('skips controls in other Panels', async () => {
      const { user } = await render(
        <Checkout
          rootProps={{ defaultValue: 'shipping' }}
          options={{ content: { address: nativeInput('street'), payment: nativeInput('card') } }}
        />,
      )

      await user.click(next())
      expect(current()).toEqual(['payment'])
    })
  })

  describe('refused move', () => {
    it.each([
      {
        name: 'a plain input before a Field',
        content: (
          <div>
            {nativeInput('zip')}
            {requiredField('street')}
          </div>
        ),
        first: 'zip',
      },
      {
        name: 'a Field before a plain input',
        content: (
          <div>
            {requiredField('street')}
            {nativeInput('zip')}
          </div>
        ),
        first: 'street',
      },
    ])('focuses the first invalid control in document order, $name', async ({ content, first }) => {
      const { user } = await render(<Checkout options={{ content: { address: content } }} />)

      await user.click(next())
      expect(current()).toEqual(['address'])
      await waitFor(() => {
        expect(control(first)).toHaveFocus()
      })
    })

    it('selects the invalid text in a shadow root', async () => {
      const { shadow, container } = shadowContainer()
      const address = requiredField('street', { validate: onlyOk }, { defaultValue: 'bad' })
      await render(<Checkout options={{ content: { address } }} />, { container })
      const input = container.querySelector<HTMLInputElement>('[data-testid="control-street"]')!
      input.setSelectionRange(1, 1)
      await fireEvent.click(container.querySelector('[data-testid="next"]')!)
      expect(shadow.activeElement).toBe(input)
      expect([input.selectionStart, input.selectionEnd]).toEqual([0, 3])
    })

    it("selects a text input's text", async () => {
      const { user } = await render(
        <Checkout
          options={{
            content: {
              address: requiredField('street', { validate: onlyOk }, { defaultValue: 'bad' }),
            },
          }}
        />,
      )

      expect(control('street')).not.toHaveFocus()
      await user.click(next())
      await waitFor(() => {
        expect(control('street')).toHaveFocus()
      })
      expect(control('street').selectionStart).toBe(0)
      expect(control('street').selectionEnd).toBe(3)
    })

    it.each([
      {
        name: 'announces when nothing took focus',
        options: { itemProps: { address: { invalid: true } } },
        expected: 'Address has errors',
      },
      {
        name: 'stays silent when a Field took focus',
        options: { content: STREET },
        expected: '',
      },
    ])('blocked: $name', async ({ options, expected }) => {
      const { user } = await render(<Checkout options={options} />)

      await user.click(next())
      expect(current()).toEqual(['address'])
      await settle()
      expect(announced()).toBe(expected)
    })

    it('keeps focus on Next when no control took focus', async () => {
      const { user } = await render(
        <Checkout options={{ itemProps: { address: { invalid: true } } }} />,
      )

      await user.click(next())
      await settle()
      expect(next()).toHaveFocus()
    })

    it('sets data-invalid on the step and adds the error state text to its Title', async () => {
      const { user } = await render(<Checkout options={{ content: STREET }} />)

      expect(item('address')).not.toHaveAttribute('data-invalid')
      expect(title('address').textContent).toBe('Address')
      await user.click(next())
      expect(item('address')).toHaveAttribute('data-invalid')
      expect(step('address')).toHaveAttribute('data-invalid')
      expect(title('address').textContent).toBe('Address, error')
      expect(screen.getByRole('button', { name: 'Address, error' })).toBe(step('address'))
    })
  })

  describe('completed', () => {
    it('marks a step left by a passing Next completed and adds the state text', async () => {
      const { user } = await render(<Checkout />)

      expect(title('address').textContent).toBe('Address')
      await user.click(next())
      expect(completed()).toEqual(['address'])
      expect(title('address').textContent).toBe('Address, completed')
      expect(screen.getByRole('button', { name: 'Address, completed' })).toBe(step('address'))
    })

    it('completes every step passed by two moves in one handler', async () => {
      const actionsRef: { current: any } = { current: null }
      await render(<Checkout rootProps={{ actionsRef }} />)

      await act(async () => {
        actionsRef.current.next()
        actionsRef.current.next()
      })
      expect(current()).toEqual(['payment'])
      expect(completed()).toEqual(['address', 'shipping'])
    })

    it('completes the step of the first of two moves when the second is canceled', async () => {
      const actionsRef: { current: any } = { current: null }
      const onValueChange = vi.fn((value: string, eventDetails: any) => {
        if (value === 'payment') {
          eventDetails.cancel()
        }
      })
      await render(<Checkout rootProps={{ actionsRef, onValueChange }} />)

      await act(async () => {
        actionsRef.current.next()
        actionsRef.current.next()
      })
      expect(onValueChange).toHaveBeenCalledTimes(2)
      expect(current()).toEqual(['shipping'])
      expect(completed()).toEqual(['address'])
    })

    it('keeps later steps completed when going back', async () => {
      const { user } = await render(<Checkout />)

      await user.click(next())
      await user.click(next())
      expect(completed()).toEqual(['address', 'shipping'])
      await user.click(step('address'))
      expect(current()).toEqual(['address'])
      expect(item('shipping')).toHaveAttribute('data-completed')
      expect(title('shipping').textContent).toBe('Shipping, completed')
    })

    it('removes completed from a step whose validation fails', async () => {
      const { user } = await render(
        <Checkout
          options={{ content: { address: requiredField('street', {}, { defaultValue: 'Main' }) } }}
        />,
      )

      await user.click(next())
      expect(completed()).toEqual(['address'])
      await user.click(previous())
      await user.clear(control('street'))
      await user.click(next())
      expect(current()).toEqual(['address'])
      expect(item('address')).not.toHaveAttribute('data-completed')
      expect(item('address')).toHaveAttribute('data-invalid')
    })

    it.each([
      {
        name: 'true marks a step never left',
        props: { payment: { completed: true } },
        value: 'payment',
        moves: 0,
        expected: true,
        text: 'Payment, completed',
      },
      {
        name: 'false unmarks a step left by Next',
        props: { address: { completed: false } },
        value: 'address',
        moves: 1,
        expected: false,
        text: 'Address',
      },
    ])('Item completed $name', async ({ props, value, moves, expected, text }) => {
      const { user } = await render(<Checkout options={{ itemProps: props }} />)

      for (let index = 0; index < moves; index += 1) {
        await user.click(next())
      }
      expect(current()).toEqual([STEPS[moves]])
      expect(item(value).hasAttribute('data-completed')).toBe(expected)
      expect(title(value).textContent).toBe(text)
    })

    it.each([
      { name: 'start completed in linear', linear: true, expected: ['address', 'shipping'] },
      { name: 'stay uncompleted without linear', linear: false, expected: [] },
    ])('the steps before defaultValue $name', async ({ linear, expected }) => {
      await render(<Checkout rootProps={{ defaultValue: 'payment', linear }} />)

      expect(current()).toEqual(['payment'])
      expect(completed()).toEqual(expected)
    })

    it('gives invalid precedence over completed in the state text', async () => {
      await render(
        <Checkout
          rootProps={{ defaultValue: 'shipping' }}
          options={{ itemProps: { address: { completed: true, invalid: true } } }}
        />,
      )

      expect(title('address').textContent).toBe('Address, error')
    })

    it('appends the optional text after the other state', async () => {
      await render(
        <Checkout
          rootProps={{ defaultValue: 'payment' }}
          options={{ itemProps: { shipping: { optional: true }, review: { optional: true } } }}
        />,
      )

      expect(title('shipping').textContent).toBe('Shipping, completed, optional')
      expect(title('review').textContent).toBe('Review, optional')
    })
  })

  describe('panels', () => {
    it('keeps every Panel mounted by default', async () => {
      await render(<Checkout />)

      STEPS.forEach((value) => {
        expect(panel(value)).toBeInTheDocument()
      })
    })

    it('hides the Panels that are not current with hidden and inert', async () => {
      const { user } = await render(<Checkout />)

      expect(panel('address')).not.toHaveAttribute('hidden')
      expect(panel('address')).not.toHaveAttribute('inert')
      expect(panel('shipping')).toHaveAttribute('hidden')
      expect(panel('shipping')).toHaveAttribute('inert')
      await user.click(next())
      expect(panel('address')).toHaveAttribute('hidden')
      expect(panel('address')).toHaveAttribute('inert')
      expect(panel('shipping')).not.toHaveAttribute('hidden')
      expect(panel('shipping')).not.toHaveAttribute('inert')
    })

    it('keeps a value typed in a Field after going forward and back', async () => {
      const { user } = await render(<Checkout options={{ content: STREET }} />)

      await user.type(control('street'), 'Main Street')
      await user.click(next())
      expect(current()).toEqual(['shipping'])
      await user.click(previous())
      expect(current()).toEqual(['address'])
      expect(control('street').value).toBe('Main Street')
    })

    it('renders only the current Panel with keepMounted={false}', async () => {
      const panelProps = Object.fromEntries(STEPS.map((value) => [value, { keepMounted: false }]))
      const { user } = await render(<Checkout options={{ panelProps }} />)

      expect(panel('address')).toBeInTheDocument()
      expect(queryPanel('shipping')).toBe(null)
      await user.click(next())
      expect(queryPanel('address')).toBe(null)
      expect(panel('shipping')).toBeInTheDocument()
    })

    it("keeps a Field of a hidden Panel in onFormSubmit's values", async () => {
      const onFormSubmit = vi.fn()
      const { user } = await render(
        <Form onFormSubmit={onFormSubmit}>
          <Checkout
            options={{
              content: {
                address: requiredField('street', {}, { defaultValue: 'Main Street' }),
                shipping: requiredField('carrier', {}, { defaultValue: 'Post' }),
              },
            }}
            after={<button type="submit">Place order</button>}
          />
        </Form>,
      )

      await user.click(next())
      expect(panel('address')).toHaveAttribute('hidden')
      await user.click(button('Place order'))
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
      expect(onFormSubmit.mock.calls[0][0]).toEqual({ street: 'Main Street', carrier: 'Post' })
    })
  })

  describe('focus', () => {
    it('moves focus to the new Panel after Next', async () => {
      const { user } = await render(<Checkout />)

      await user.click(next())
      await waitFor(() => {
        expect(panel('shipping')).toHaveFocus()
      })
    })

    it('moves focus to the new Panel after Previous', async () => {
      const { user } = await render(<Checkout rootProps={{ defaultValue: 'shipping' }} />)

      await user.click(previous())
      await waitFor(() => {
        expect(panel('address')).toHaveFocus()
      })
    })

    it('keeps focus on the pressed Trigger', async () => {
      const { user } = await render(<Checkout rootProps={{ defaultValue: 'shipping' }} />)

      await user.click(step('address'))
      expect(current()).toEqual(['address'])
      await settle()
      expect(step('address')).toHaveFocus()
    })

    it.each([
      { name: 'a ref', kind: 'ref' as const },
      { name: 'a function returning an element', kind: 'function' as const },
    ])('focuses the initialFocus target given as $name', async ({ kind }) => {
      const { user } = await render(<FocusTarget kind={kind} />)

      await user.click(next())
      await waitFor(() => {
        expect(control('carrier')).toHaveFocus()
      })
    })

    it('leaves focus where it is with initialFocus={false}', async () => {
      const { user } = await render(
        <Checkout options={{ panelProps: { shipping: { initialFocus: false } } }} />,
      )

      await user.click(next())
      expect(current()).toEqual(['shipping'])
      await settle()
      expect(next()).toHaveFocus()
    })

    it('does not move focus on a controlled change while focus is outside the Root', async () => {
      const { setProps } = await render(<Checkout rootProps={{ value: 'address' }} before />)

      await focus(button('Before'))
      await setProps({ rootProps: { value: 'shipping' } })
      expect(current()).toEqual(['shipping'])
      await settle()
      expect(button('Before')).toHaveFocus()
    })

    it('moves focus to the new Panel on a controlled change while focus is in the old Panel', async () => {
      const { setProps } = await render(
        <Checkout
          rootProps={{ value: 'address' }}
          options={{ content: { address: <input aria-label="Note" data-testid="control-note" /> } }}
        />,
      )

      await focus(control('note'))
      expect(control('note')).toHaveFocus()
      await setProps({ rootProps: { value: 'shipping' } })
      await waitFor(() => {
        expect(panel('shipping')).toHaveFocus()
      })
    })
  })

  describe("keyboard, 'list'", () => {
    it('puts every Trigger in the Tab sequence and gives the arrow keys no meaning', async () => {
      const { user } = await render(<Checkout />)

      await user.tab()
      expect(step('address')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(step('address')).toHaveFocus()
      await user.tab()
      expect(step('shipping')).toHaveFocus()
      await user.tab()
      expect(step('payment')).toHaveFocus()
      expect(current()).toEqual(['address'])
    })
  })

  describe("keyboard, 'tabs'", () => {
    it("focuses the current step's tab on Tab into the list", async () => {
      const { user } = await render(<Checkout rootProps={{ ...TABS, defaultValue: 'shipping' }} />)

      await user.tab()
      expect(step('shipping')).toHaveFocus()
      expect(step('shipping')).toHaveAttribute('tabindex', '0')
      expect(step('address')).toHaveAttribute('tabindex', '-1')
    })

    it('moves focus with Right and Left without changing the step', async () => {
      const { user } = await render(<Checkout rootProps={TABS} />)

      await user.tab()
      await user.keyboard('{ArrowRight}')
      expect(step('shipping')).toHaveFocus()
      expect(current()).toEqual(['address'])
      await user.keyboard('{ArrowLeft}')
      expect(step('address')).toHaveFocus()
      expect(current()).toEqual(['address'])
    })

    it('stops at the ends without loopFocus', async () => {
      const { user } = await render(<Checkout rootProps={TABS} />)

      await user.tab()
      await user.keyboard('{ArrowLeft}')
      expect(step('address')).toHaveFocus()
      await user.keyboard('{End}{ArrowRight}')
      expect(step('review')).toHaveFocus()
    })

    it('wraps at the ends with loopFocus', async () => {
      const { user } = await render(<Checkout rootProps={{ ...TABS, loopFocus: true }} />)

      await user.tab()
      await user.keyboard('{ArrowLeft}')
      expect(step('review')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(step('address')).toHaveFocus()
    })

    it('swaps Right and Left in RTL', async () => {
      const { user } = await render(
        <DirectionProvider direction="rtl">
          <Checkout rootProps={TABS} />
        </DirectionProvider>,
      )

      await user.tab()
      await user.keyboard('{ArrowLeft}')
      expect(step('shipping')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(step('address')).toHaveFocus()
    })

    it('moves with Down and Up, not Right, when vertical', async () => {
      const { user } = await render(<Checkout rootProps={{ ...TABS, orientation: 'vertical' }} />)

      await user.tab()
      await user.keyboard('{ArrowRight}')
      expect(step('address')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(step('shipping')).toHaveFocus()
      await user.keyboard('{ArrowUp}')
      expect(step('address')).toHaveFocus()
    })

    it('moves to the first and last tab with Home and End', async () => {
      const { user } = await render(<Checkout rootProps={{ ...TABS, defaultValue: 'shipping' }} />)

      await user.tab()
      await user.keyboard('{End}')
      expect(step('review')).toHaveFocus()
      await user.keyboard('{Home}')
      expect(step('address')).toHaveFocus()
    })

    it('lands on disabled and unreachable tabs', async () => {
      const { user } = await render(
        <Checkout rootProps={TABS} options={{ itemProps: { shipping: { disabled: true } } }} />,
      )

      expect(step('review')).toHaveAttribute('aria-disabled', 'true')
      await user.tab()
      await user.keyboard('{ArrowRight}')
      expect(step('shipping')).toHaveFocus()
      await user.keyboard('{ArrowRight}{ArrowRight}')
      expect(step('review')).toHaveFocus()
    })

    it.each([
      { name: 'Enter', key: 'Enter' },
      { name: 'Space', key: ' ' },
    ])('activates the focused tab with $name on keydown', async ({ key }) => {
      const onValueChange = vi.fn()
      const { user } = await render(<Checkout rootProps={{ ...TABS, onValueChange }} />)

      await user.tab()
      await user.keyboard('{ArrowRight}')
      expect(step('shipping')).toHaveFocus()
      expect(current()).toEqual(['address'])
      await fireEvent.keyDown(step('shipping'), { key })
      expect(current()).toEqual(['shipping'])
      expect(onValueChange.mock.calls[0][1].reason).toBe('trigger-press')
      expect(step('shipping')).toHaveFocus()
    })

    it('returns the tab stop to the current tab after focus leaves the list', async () => {
      const { user } = await render(<Checkout rootProps={TABS} />)

      await user.tab()
      await user.keyboard('{ArrowRight}{ArrowRight}')
      expect(step('payment')).toHaveFocus()
      await user.tab()
      expect(panel('address')).toHaveFocus()
      expect(step('address')).toHaveAttribute('tabindex', '0')
      expect(step('payment')).toHaveAttribute('tabindex', '-1')
      await user.tab({ shift: true })
      expect(step('address')).toHaveFocus()
    })

    it('ignores keys from a portaled popup', async () => {
      const { user } = await render(
        <Checkout rootProps={TABS} options={{ extra: { address: actionsMenu() } }} />,
      )

      await user.click(screen.getByTestId('menu-trigger'))
      const popup = await screen.findByTestId('menu')
      await waitFor(() => {
        expect(popup.contains(document.activeElement)).toBe(true)
      })
      await user.keyboard('{End}')
      expect(popup.contains(document.activeElement)).toBe(true)
      await user.keyboard('{ArrowRight}')
      expect(popup.contains(document.activeElement)).toBe(true)
      expect(step('shipping')).not.toHaveFocus()
      expect(step('review')).not.toHaveFocus()
    })
  })

  describe('links', () => {
    it('renders an a with the href of getStepHref for every reachable step', async () => {
      await render(<Checkout rootProps={{ getStepHref, defaultValue: 'shipping' }} />)

      expect(stepper().querySelector('[data-testid^="step-"]:not(a)')).toBe(null)
      expect(step('address').tagName).toBe('A')
      expect(step('address')).toHaveAttribute('href', '#address')
      expect(step('shipping')).toHaveAttribute('href', '#shipping')
      expect(step('payment')).toHaveAttribute('href', '#payment')
      expect(step('address')).not.toHaveAttribute('type')
    })

    it('sets aria-current="step" on the current link', async () => {
      await render(<Checkout rootProps={{ getStepHref, defaultValue: 'shipping' }} />)

      expect(step('shipping')).toHaveAttribute('aria-current', 'step')
      expect(step('address')).not.toHaveAttribute('aria-current')
    })

    it('renders an unreachable link without href', async () => {
      await render(<Checkout rootProps={{ getStepHref }} />)

      expect(step('shipping')).toHaveAttribute('href', '#shipping')
      expect(step('payment')).not.toHaveAttribute('href')
      expect(step('payment')).toHaveAttribute('aria-disabled', 'true')
    })

    it('prevents the navigation of a refused forward link press and lets an accepted one through', async () => {
      const { setProps } = await render(
        <Checkout
          rootProps={{ getStepHref }}
          options={{ itemProps: { address: { invalid: true } } }}
        />,
      )

      expect(await fireEvent.click(step('shipping'))).toBe(false)
      expect(current()).toEqual(['address'])
      await setProps({ rootProps: { getStepHref }, options: {} })
      expect(await fireEvent.click(step('shipping'))).toBe(true)
      expect(current()).toEqual(['shipping'])
    })

    it('prevents the navigation when onValueChange cancels', async () => {
      const onValueChange = vi.fn((_value: unknown, details: { cancel(): void }) =>
        details.cancel(),
      )
      await render(<Checkout rootProps={{ getStepHref, onValueChange }} />)

      expect(await fireEvent.click(step('shipping'))).toBe(false)
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(current()).toEqual(['address'])
    })
  })

  describe('submit reveal', () => {
    it('shows the step of an invalid Field in a hidden Panel on a Form submit and focuses it', async () => {
      const onFormSubmit = vi.fn()
      const { user } = await render(
        <Form onFormSubmit={onFormSubmit}>
          <Checkout
            rootProps={{ defaultValue: 'review' }}
            options={{ content: STREET }}
            after={<button type="submit">Place order</button>}
          />
        </Form>,
      )

      expect(panel('address')).toHaveAttribute('hidden')
      await user.click(button('Place order'))
      expect(onFormSubmit).not.toHaveBeenCalled()
      await waitFor(() => {
        expect(current()).toEqual(['address'])
      })
      await waitFor(() => {
        expect(control('street')).toHaveFocus()
      })
    })

    it('shows the step of a hidden input required on a native submit and focuses it', async () => {
      const onSubmit = vi.fn((event: Event) => event.preventDefault())
      const { user } = await render(
        <form onSubmit={onSubmit}>
          <Checkout
            rootProps={{ defaultValue: 'review' }}
            options={{ content: { shipping: nativeInput('carrier') } }}
            after={<button type="submit">Place order</button>}
          />
        </form>,
      )

      await user.click(button('Place order'))
      expect(onSubmit).not.toHaveBeenCalled()
      await waitFor(() => {
        expect(current()).toEqual(['shipping'])
      })
      await waitFor(() => {
        expect(control('carrier')).toHaveFocus()
      })
    })

    it('does nothing when the first invalid control is in the current step', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Form>
          <Checkout
            rootProps={{ onValueChange }}
            options={{ content: { ...STREET, payment: requiredField('card') } }}
            after={<button type="submit">Place order</button>}
          />
        </Form>,
      )

      await user.click(button('Place order'))
      await waitFor(() => {
        expect(control('street')).toHaveFocus()
      })
      await settle()
      expect(current()).toEqual(['address'])
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('reports the none reason', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Form>
          <Checkout
            rootProps={{ defaultValue: 'review', onValueChange }}
            options={{ content: STREET }}
            after={<button type="submit">Place order</button>}
          />
        </Form>,
      )

      await user.click(button('Place order'))
      await waitFor(() => {
        expect(onValueChange).toHaveBeenCalledTimes(1)
      })
      expect(onValueChange.mock.calls[0][0]).toBe('address')
      expect(onValueChange.mock.calls[0][1].reason).toBe('none')
    })

    it('keeps the step when onValueChange cancels', async () => {
      const onValueChange = vi.fn((_value: unknown, details: { cancel(): void }) =>
        details.cancel(),
      )
      const { user } = await render(
        <Form>
          <Checkout
            rootProps={{ defaultValue: 'review', onValueChange }}
            options={{ content: STREET }}
            after={<button type="submit">Place order</button>}
          />
        </Form>,
      )

      await user.click(button('Place order'))
      await waitFor(() => {
        expect(onValueChange).toHaveBeenCalledTimes(1)
      })
      await settle()
      expect(current()).toEqual(['review'])
    })

    it('marks every step with an invalid control data-invalid', async () => {
      const { user } = await render(
        <Form>
          <Checkout
            rootProps={{ defaultValue: 'review' }}
            options={{ content: { ...STREET, shipping: requiredField('carrier') } }}
            after={<button type="submit">Place order</button>}
          />
        </Form>,
      )

      expect(item('shipping')).not.toHaveAttribute('data-invalid')
      await user.click(button('Place order'))
      await waitFor(() => {
        expect(current()).toEqual(['address'])
      })
      expect(item('address')).toHaveAttribute('data-invalid')
      expect(item('shipping')).toHaveAttribute('data-invalid')
      expect(item('payment')).not.toHaveAttribute('data-invalid')
      expect(item('review')).not.toHaveAttribute('data-invalid')
    })
  })

  describe('a value the app sets late or not at all', () => {
    function heardStatus() {
      const heard: string[] = []
      const observer = new MutationObserver(() => {
        if (announced() !== '') {
          heard.push(announced())
        }
      })
      observer.observe(status(), { subtree: true, childList: true, characterData: true })
      onTestFinished(() => observer.disconnect())
      return heard
    }

    it('leaves focus and the status region alone while the step has not changed', async () => {
      const { user } = await render(<Checkout rootProps={{ value: 'address' }} />)
      const heard = heardStatus()

      await user.click(next())
      await settle()
      expect(current()).toEqual(['address'])
      expect(heard).toEqual([])
      expect(next()).toHaveFocus()
    })

    it('moves focus and announces once when the value arrives', async () => {
      const { user, setProps } = await render(<Checkout rootProps={{ value: 'address' }} />)
      const heard = heardStatus()

      await user.click(next())
      await settle()
      expect(heard).toEqual([])
      expect(next()).toHaveFocus()

      await setProps({ rootProps: { value: 'shipping' } })
      await waitFor(() => {
        expect(panel('shipping')).toHaveFocus()
      })
      await settle()
      expect(heard).toEqual(['Step 2 of 4: Shipping'])
    })

    it('leaves focus where the user moved it before the value arrives', async () => {
      const { user, setProps } = await render(<Checkout rootProps={{ value: 'address' }} before />)

      await user.click(next())
      await focus(button('Before'))
      await setProps({ rootProps: { value: 'shipping' } })
      await settle()
      expect(current()).toEqual(['shipping'])
      expect(button('Before')).toHaveFocus()
    })

    it('leaves focus on another control of the Root the user moved it to', async () => {
      const { user, setProps } = await render(<Checkout rootProps={{ value: 'shipping' }} />)
      const heard = heardStatus()

      await user.click(next())
      await focus(previous())
      await setProps({ rootProps: { value: 'payment' } })
      await settle()
      expect(current()).toEqual(['payment'])
      expect(previous()).toHaveFocus()
      expect(heard).toEqual(['Step 3 of 4: Payment'])
    })

    it.each([
      { name: 'the pressed Next is removed', value: 'shipping', to: 'payment', controls: false },
      { name: 'the pressed Next is disabled', value: 'payment', to: 'review', controls: true },
    ])('moves focus to the Panel when $name', async ({ value, to, controls }) => {
      const { user, setProps } = await render(<Checkout rootProps={{ value }} />)

      await user.click(next())
      await settle()
      expect(next()).toHaveFocus()
      await setProps({ rootProps: { value: to }, options: { controls } })
      await waitFor(() => {
        expect(panel(to)).toHaveFocus()
      })
    })

    it('moves focus to the new Panel from a control of the Panel that is left', async () => {
      const options = {
        content: { address: <input aria-label="Note" data-testid="control-note" /> },
      }
      const { user, setProps } = await render(
        <Checkout rootProps={{ value: 'address' }} options={options} />,
      )

      await user.click(next())
      await focus(control('note'))
      await setProps({ rootProps: { value: 'shipping' }, options })
      await waitFor(() => {
        expect(panel('shipping')).toHaveFocus()
      })
    })

    it('completes the step and sets the direction when the value arrives', async () => {
      const onValueChange = vi.fn()
      const { user, setProps } = await render(
        <Checkout rootProps={{ value: 'address', onValueChange }} />,
      )

      await user.click(next())
      await settle()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(completed()).toEqual([])
      expect(panel('address')).toHaveAttribute('data-activation-direction', 'none')

      await setProps({ rootProps: { value: 'shipping', onValueChange } })
      await waitFor(() => {
        expect(completed()).toEqual(['address'])
      })
      expect(panel('shipping')).toHaveAttribute('data-activation-direction', 'forward')
    })
  })

  describe('announcements', () => {
    it('announces the status after Next', async () => {
      const { user } = await render(<Checkout />)

      expect(announced()).toBe('')
      await user.click(next())
      await waitFor(() => {
        expect(announced()).toBe('Step 2 of 4: Shipping')
      })
    })

    it("announces the status after a 'list' Trigger press, with the Title's text without its state", async () => {
      const { user } = await render(<Checkout rootProps={{ defaultValue: 'shipping' }} />)

      expect(title('address').textContent).toBe('Address, completed')
      await user.click(step('address'))
      await waitFor(() => {
        expect(announced()).toBe('Step 1 of 4: Address')
      })
    })

    it("stays silent after a 'tabs' Trigger press and announces after Next", async () => {
      const { user } = await render(<Checkout rootProps={{ ...TABS, defaultValue: 'shipping' }} />)

      await user.click(step('address'))
      expect(current()).toEqual(['address'])
      await settle()
      expect(announced()).toBe('')
      await user.click(next())
      await waitFor(() => {
        expect(announced()).toBe('Step 2 of 4: Shipping')
      })
    })

    it.each([
      { name: 'stays silent', inside: false, expected: '' },
      { name: 'announces', inside: true, expected: 'Step 2 of 4: Shipping' },
    ])('$name for a controlled change by focus inside: $inside', async ({ inside, expected }) => {
      const { setProps } = await render(<Checkout rootProps={{ value: 'address' }} before />)

      await focus(inside ? step('address') : button('Before'))
      await setProps({ rootProps: { value: 'shipping' } })
      expect(current()).toEqual(['shipping'])
      await settle()
      expect(announced()).toBe(expected)
    })

    it('changes the region text when the same text is announced twice', async () => {
      const { user } = await render(<Checkout rootProps={{ labels: { status: 'Moved' } }} />)

      await user.click(next())
      await waitFor(() => {
        expect(announced()).toBe('Moved')
      })
      await settle()
      const records: MutationRecord[] = []
      const observer = new MutationObserver((mutations) => records.push(...mutations))
      observer.observe(status(), { subtree: true, childList: true, characterData: true })
      onTestFinished(() => observer.disconnect())

      await user.click(next())
      expect(current()).toEqual(['payment'])
      await settle()
      records.push(...observer.takeRecords())
      expect(records.length).toBeGreaterThan(0)
      expect(announced()).toBe('Moved')
    })

    it('uses the Item label for {title}', async () => {
      const { user } = await render(
        <Checkout options={{ itemProps: { shipping: { label: 'Delivery' } } }} />,
      )

      await user.click(next())
      await waitFor(() => {
        expect(announced()).toBe('Step 2 of 4: Delivery')
      })
    })

    it('counts the position from document order after an Item is removed', async () => {
      const { user, setProps } = await render(<Checkout />)

      await setProps({ steps: ['address', 'payment', 'review'] })
      expect(screen.queryByTestId('item-shipping')).toBe(null)
      await user.click(next())
      expect(current()).toEqual(['payment'])
      await waitFor(() => {
        expect(announced()).toBe('Step 2 of 3: Payment')
      })
    })
  })

  describe('prop: labels', () => {
    it.each([
      {
        name: 'status',
        labels: { status: 'Now {index}/{count} {title}' },
        options: {},
        read: () => announced(),
        expected: 'Now 2/4 Shipping',
      },
      {
        name: 'blocked',
        labels: { blocked: 'Fix {title}' },
        options: { itemProps: { address: { invalid: true } } },
        read: () => announced(),
        expected: 'Fix Address',
      },
      {
        name: 'value',
        labels: { value: '{index} / {count}' },
        options: { value: true },
        read: () => screen.getByTestId('value').textContent,
        expected: '2 / 4',
      },
      {
        name: 'stateCompleted',
        labels: { stateCompleted: ' (done)' },
        options: {},
        read: () => title('address').textContent,
        expected: 'Address (done)',
      },
      {
        name: 'stateInvalid',
        labels: { stateInvalid: ' (fix)' },
        options: { itemProps: { review: { invalid: true } } },
        read: () => title('review').textContent,
        expected: 'Review (fix)',
      },
      {
        name: 'stateOptional',
        labels: { stateOptional: ' (may skip)' },
        options: { itemProps: { review: { optional: true } } },
        read: () => title('review').textContent,
        expected: 'Review (may skip)',
      },
    ])('replaces the $name text', async ({ labels, options, read, expected }) => {
      const { user } = await render(<Checkout rootProps={{ labels }} options={options} />)

      await user.click(next())
      await waitFor(() => {
        expect(read()).toBe(expected)
      })
    })

    it('an empty text is silent', async () => {
      const { user } = await render(<Checkout rootProps={{ labels: { status: '' } }} />)

      await user.click(next())
      expect(current()).toEqual(['shipping'])
      await settle()
      expect(announced()).toBe('')
    })

    it('an empty state text adds no text to the Title', async () => {
      await render(
        <Checkout rootProps={{ defaultValue: 'shipping', labels: { stateCompleted: '' } }} />,
      )

      expect(item('address')).toHaveAttribute('data-completed')
      expect(title('address').textContent).toBe('Address')
      expect(screen.getByRole('button', { name: 'Address' })).toBe(step('address'))
    })
  })

  describe('Value', () => {
    it('renders the position and follows the step', async () => {
      const { user } = await render(
        <Checkout rootProps={{ defaultValue: 'shipping' }} options={{ value: true }} />,
      )

      expect(screen.getByTestId('value').textContent).toBe('Step 2 of 4')
      await user.click(next())
      expect(screen.getByTestId('value').textContent).toBe('Step 3 of 4')
    })

    it('passes index, count, value and title to a function child', async () => {
      await render(
        <Checkout
          rootProps={{ defaultValue: 'payment' }}
          options={{
            value: (state: any) => [state.index, state.count, state.value, state.title].join('|'),
          }}
        />,
      )

      expect(screen.getByTestId('value').textContent).toBe('3|4|payment|Payment')
    })
  })

  describe('actionsRef', () => {
    it('next and previous move and return true', async () => {
      const actionsRef: { current: any } = { current: null }
      await render(<Checkout rootProps={{ actionsRef }} />)

      let result: boolean | undefined
      await act(async () => {
        result = actionsRef.current.next()
      })
      expect(result).toBe(true)
      expect(current()).toEqual(['shipping'])
      await act(async () => {
        result = actionsRef.current.previous()
      })
      expect(result).toBe(true)
      expect(current()).toEqual(['address'])
    })

    it.each([
      {
        name: 'previous at the first step',
        action: 'previous',
        defaultValue: 'address',
        itemProps: {},
      },
      { name: 'next at the last step', action: 'next', defaultValue: 'review', itemProps: {} },
      {
        name: 'next from an invalid step',
        action: 'next',
        defaultValue: 'address',
        itemProps: { address: { invalid: true } },
      },
    ])('$name returns false and keeps the step', async ({ action, defaultValue, itemProps }) => {
      const actionsRef: { current: any } = { current: null }
      await render(<Checkout rootProps={{ actionsRef, defaultValue }} options={{ itemProps }} />)

      let result: boolean | undefined
      await act(async () => {
        result = actionsRef.current[action]()
      })
      expect(result).toBe(false)
      expect(current()).toEqual([defaultValue])
    })

    it('validate validates the current step without moving', async () => {
      const actionsRef: { current: any } = { current: null }
      const { user } = await render(
        <Checkout rootProps={{ actionsRef }} options={{ content: STREET }} />,
      )

      let result: boolean | undefined
      await act(async () => {
        result = actionsRef.current.validate()
      })
      expect(result).toBe(false)
      expect(current()).toEqual(['address'])
      expect(field('street')).toHaveAttribute('data-invalid')
      expect(item('address')).toHaveAttribute('data-invalid')
      await user.type(control('street'), 'Main Street')
      await act(async () => {
        result = actionsRef.current.validate()
      })
      expect(result).toBe(true)
      expect(current()).toEqual(['address'])
      expect(item('address')).not.toHaveAttribute('data-invalid')
    })
  })

  describe('disabled', () => {
    it('Root disabled sets aria-disabled on every Trigger, Next and Previous and stops every change', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Checkout rootProps={{ disabled: true, defaultValue: 'shipping', onValueChange }} />,
      )

      STEPS.forEach((value) => {
        expect(step(value)).toHaveAttribute('aria-disabled', 'true')
      })
      expect(next()).toHaveAttribute('aria-disabled', 'true')
      expect(previous()).toHaveAttribute('aria-disabled', 'true')
      await user.click(next())
      await user.click(previous())
      await user.click(step('address'))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(current()).toEqual(['shipping'])
    })

    it('Root disabled leaves the fields alone', async () => {
      await render(<Checkout rootProps={{ disabled: true }} options={{ content: STREET }} />)

      expect(control('street')).not.toBeDisabled()
      expect(field('street')).not.toHaveAttribute('data-disabled')
    })

    it('an Item disabled cannot be activated and keeps its number', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Checkout
          rootProps={{ linear: false, onValueChange }}
          options={{ itemProps: { shipping: { disabled: true } }, value: true }}
        />,
      )

      expect(step('shipping')).toHaveAttribute('aria-disabled', 'true')
      await user.click(step('shipping'))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(current()).toEqual(['address'])
      expect(indicator('shipping').textContent).toBe('2')
      expect(indicator('payment').textContent).toBe('3')
      expect(screen.getByTestId('value').textContent).toBe('Step 1 of 4')
    })
  })

  describe('server rendering', () => {
    it('the server markup has aria-current on the current li and the status region after the Root', async () => {
      await renderToString(<Checkout rootProps={{ defaultValue: 'shipping' }} />)

      expect(item('shipping')).toHaveAttribute('aria-current', 'step')
      expect(step('shipping')).not.toHaveAttribute('aria-current')
      expect(status()).toHaveAttribute('role', 'status')
    })

    it('hydrates without a mismatch and then only the Trigger carries aria-current', async () => {
      const { hydrate } = await renderToString(
        <Checkout rootProps={{ defaultValue: 'shipping' }} />,
      )

      await hydrate()
      await waitFor(() => {
        expect(step('shipping')).toHaveAttribute('aria-current', 'step')
      })
      expect(item('shipping')).not.toHaveAttribute('aria-current')
      expect(stepper().querySelectorAll('[aria-current]')).toHaveLength(1)
    })

    it("in 'tabs' gives tabindex 0 to the current tab only in the server markup", async () => {
      await renderToString(<Checkout rootProps={{ ...TABS, defaultValue: 'shipping' }} />)

      expect(step('shipping')).toHaveAttribute('tabindex', '0')
      ;['address', 'payment', 'review'].forEach((value) => {
        expect(step(value)).toHaveAttribute('tabindex', '-1')
      })
    })
  })

  describe('development warnings', () => {
    it.each([
      { name: "'list'", rootProps: {} },
      { name: "'tabs'", rootProps: TABS },
    ])('does not warn for a complete $name stepper', async ({ rootProps }) => {
      await expect(async () => {
        await render(
          <Checkout
            rootProps={rootProps}
            options={{ description: true, separator: true, value: true }}
          />,
        )
        await wait(20)
      }).not.toWarnDev()
    })

    it('does not warn for an Item without a Panel', async () => {
      await expect(async () => {
        await render(
          <Stepper.Root defaultValue="address">
            <Stepper.List aria-label="Checkout">
              <Stepper.Item value="address">
                <Stepper.Trigger>Address</Stepper.Trigger>
              </Stepper.Item>
              <Stepper.Item value="shipping">
                <Stepper.Trigger>Shipping</Stepper.Trigger>
              </Stepper.Item>
            </Stepper.List>
          </Stepper.Root>,
        )
        await wait(20)
      }).not.toWarnDev()
    })

    it('warns without a List name', async () => {
      await expect(async () => {
        await render(<Checkout options={{ listLabel: false }} />)
        await wait(20)
      }).toWarnDev('aria-label')
    })

    it("warns for an Item without a Trigger in 'tabs'", async () => {
      await expect(async () => {
        await render(<Checkout rootProps={TABS} options={{ noTrigger: ['shipping'] }} />)
        await wait(20)
      }).toWarnDev('Trigger')
    })

    it("warns for a Panel inside the List in 'tabs'", async () => {
      await expect(async () => {
        await render(
          <Stepper.Root pattern="tabs" defaultValue="address">
            <Stepper.List aria-label="Checkout">
              <Stepper.Item value="address">
                <Stepper.Trigger>Address</Stepper.Trigger>
                <Stepper.Panel value="address">Address details</Stepper.Panel>
              </Stepper.Item>
            </Stepper.List>
          </Stepper.Root>,
        )
        await wait(20)
      }).toWarnDev('Panel')
    })

    it('warns for two Items with the same value', async () => {
      await expect(async () => {
        await render(
          <Stepper.Root defaultValue="address">
            <Stepper.List aria-label="Checkout">
              <Stepper.Item value="address">
                <Stepper.Trigger>Address</Stepper.Trigger>
              </Stepper.Item>
              <Stepper.Item value="address">
                <Stepper.Trigger>Billing address</Stepper.Trigger>
              </Stepper.Item>
            </Stepper.List>
          </Stepper.Root>,
        )
        await wait(20)
      }).toWarnDev('value')
    })

    it('warns for a Panel whose value matches no Item', async () => {
      await expect(async () => {
        await render(
          <Stepper.Root defaultValue="address">
            <Stepper.List aria-label="Checkout">
              <Stepper.Item value="address">
                <Stepper.Trigger>Address</Stepper.Trigger>
              </Stepper.Item>
            </Stepper.List>
            <Stepper.Panel value="address">Address details</Stepper.Panel>
            <Stepper.Panel value="billing">Billing details</Stepper.Panel>
          </Stepper.Root>,
        )
        await wait(20)
      }).toWarnDev('Panel')
    })
  })
})
