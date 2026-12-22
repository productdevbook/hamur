import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Rating } from '@base-ui/react/rating'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { createRenderer } from '#test-utils'
import { fireEvent, screen } from '@mui/internal-test-utils'
import { cancelledReset } from '../neutral/formReset'

/**
 * The behavior tests of Rating. Upstream has no Rating, so this file is the spec
 * (`docs/design/log/rating.md`, on top of section 5 of `rating-research.md`, whose 5.10 lists the
 * titles): it is written once in the neutral form and runs on every adapter and on the React mirror.
 */

function Stars(props: {
  rootProps?: Record<string, any>
  itemProps?: Record<number, Record<string, any>>
  clear?: boolean
  clearProps?: Record<string, any>
  value?: boolean
  valueChildren?: (value: number | null, previewValue: number | null) => any
  around?: boolean
}) {
  const {
    rootProps = {},
    itemProps = {},
    clear = false,
    clearProps = {},
    value = false,
    valueChildren,
    around = false,
  } = props
  const max: number = rootProps.max ?? 5
  return (
    <div>
      {around ? <button type="button">before</button> : null}
      <Rating.Root aria-label="Rating" data-testid="root" {...rootProps}>
        {Array.from({ length: max }, (_, index) => (
          <Rating.Item
            key={index + 1}
            value={index + 1}
            data-testid={`star-${index + 1}`}
            {...itemProps[index + 1]}
          >
            ★
          </Rating.Item>
        ))}
        {clear ? <Rating.Clear data-testid="clear" {...clearProps} /> : null}
        {value ? <Rating.Value data-testid="value">{valueChildren}</Rating.Value> : null}
      </Rating.Root>
      {around ? <button type="button">after</button> : null}
    </div>
  )
}

const root = () => screen.getByTestId('root')
const star = (value: number) => screen.getByTestId(`star-${value}`)
const stars = () => Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="star-"]'))
const checked = () =>
  stars()
    .filter((element) => element.getAttribute('aria-checked') === 'true')
    .map((element) => element.getAttribute('data-testid'))
const fills = () => stars().map((element) => element.getAttribute('data-fill'))
const fillVariables = () =>
  stars().map((element) => element.style.getPropertyValue('--rating-item-fill'))
const submitted = () =>
  Array.from(new FormData(screen.getByTestId('form') as HTMLFormElement).entries())

const STAR_WIDTH = 20

/**
 * Gives every star a 20px box in a row, the first star at the inline start: left to right, or right
 * to left with `rtl`. jsdom has no layout, and in a browser the boxes are replaced the same way so
 * the press positions below mean the same thing in both.
 */
function layOut(direction: 'ltr' | 'rtl' = 'ltr') {
  const all = stars()
  all.forEach((element, index) => {
    const slot = direction === 'ltr' ? index : all.length - 1 - index
    const left = slot * STAR_WIDTH
    vi.spyOn(element, 'getBoundingClientRect').mockReturnValue({
      left,
      right: left + STAR_WIDTH,
      top: 0,
      bottom: STAR_WIDTH,
      width: STAR_WIDTH,
      height: STAR_WIDTH,
      x: left,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect)
  })
}

function zeroSize(element: HTMLElement) {
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue({
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    width: 0,
    height: 0,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  } as DOMRect)
}

/** `at` is the fraction of the star's box from its left edge (not its inline start). */
function point(element: HTMLElement, at: number) {
  const rect = element.getBoundingClientRect()
  return { clientX: rect.left + rect.width * at, clientY: rect.top + rect.height / 2 }
}

/** A primary press the way a browser sends it: pointer, compatibility mouse and click events. */
async function press(
  element: HTMLElement,
  { pointerType = 'mouse', at = 0.5 }: { pointerType?: string; at?: number } = {},
) {
  const coords = point(element, at)
  const pointer = { pointerType, pointerId: 1, isPrimary: true, button: 0, ...coords }
  const mouse = { button: 0, ...coords }
  await fireEvent.pointerDown(element, { ...pointer, buttons: 1 })
  if (pointerType !== 'touch') {
    await fireEvent.mouseDown(element, { ...mouse, buttons: 1 })
  }
  await fireEvent.pointerUp(element, { ...pointer, buttons: 0 })
  if (pointerType === 'touch') {
    await fireEvent.mouseDown(element, { ...mouse, buttons: 1 })
  }
  await fireEvent.mouseUp(element, mouse)
  await fireEvent(
    element,
    new PointerEvent('click', {
      bubbles: true,
      cancelable: true,
      composed: true,
      detail: 1,
      ...pointer,
    }),
  )
}

/** A pointer that moves onto `element` from outside the Root and stops at `at`. */
async function hover(
  element: HTMLElement,
  { pointerType = 'mouse', at = 0.5 }: { pointerType?: string; at?: number } = {},
) {
  const init = { pointerType, pointerId: 1, isPrimary: true, ...point(element, at) }
  await fireEvent.pointerOver(element, init)
  await fireEvent.pointerEnter(root(), init)
  await fireEvent.pointerEnter(element, init)
  await fireEvent.pointerMove(element, init)
}

async function leave(element: HTMLElement, pointerType = 'mouse') {
  const init = { pointerType, pointerId: 1, isPrimary: true, relatedTarget: document.body }
  await fireEvent.pointerOut(element, init)
  await fireEvent.pointerLeave(element, init)
  await fireEvent.pointerLeave(root(), init)
}

describe('<Rating />', () => {
  const { render } = createRenderer()

  describe('roles and names', () => {
    it('renders the Root as a radiogroup named by aria-label and every Item as a radio', async () => {
      await render(<Stars />)
      expect(screen.getByRole('radiogroup', { name: 'Rating' })).toBe(root())
      expect(screen.getAllByRole('radio')).toEqual(stars())
      expect(root()).not.toHaveAttribute('aria-roledescription')
      expect(star(1)).not.toHaveAttribute('aria-roledescription')
    })

    it('sets aria-readonly, aria-required and aria-disabled on the Root when set', async () => {
      const { setProps } = await render(<Stars />)
      expect(root()).not.toHaveAttribute('aria-readonly')
      expect(root()).not.toHaveAttribute('aria-required')
      expect(root()).not.toHaveAttribute('aria-disabled')

      await setProps({ rootProps: { readOnly: true, required: true, disabled: true } })
      expect(root()).toHaveAttribute('aria-readonly', 'true')
      expect(root()).toHaveAttribute('aria-required', 'true')
      expect(root()).toHaveAttribute('aria-disabled', 'true')
      expect(root()).toHaveAttribute('data-readonly')
      expect(root()).toHaveAttribute('data-required')
      expect(root()).toHaveAttribute('data-disabled')
    })

    it('names the stars "1 star" and "{value} stars" by default', async () => {
      await render(<Stars />)
      expect(stars().map((element) => element.getAttribute('aria-label'))).toEqual([
        '1 star',
        '2 stars',
        '3 stars',
        '4 stars',
        '5 stars',
      ])
    })

    it('names the checked star with the exact value when step is fractional', async () => {
      await render(<Stars rootProps={{ step: 0.5, defaultValue: 2.5 }} />)
      expect(star(3)).toHaveAttribute('aria-label', '2.5 stars')
      expect(star(2)).toHaveAttribute('aria-label', '2 stars')
      expect(star(4)).toHaveAttribute('aria-label', '4 stars')
    })

    it('overrides every name with labels', async () => {
      await render(
        <Stars
          clear
          value
          rootProps={{
            defaultValue: 3,
            labels: {
              item: '{value} hearts',
              itemOne: '{value} heart',
              clear: 'Remove rating',
              value: '{value} of {max}',
            },
          }}
        />,
      )
      expect(star(1)).toHaveAttribute('aria-label', '1 heart')
      expect(star(3)).toHaveAttribute('aria-label', '3 hearts')
      expect(screen.getByRole('button', { name: 'Remove rating' })).toBe(
        screen.getByTestId('clear'),
      )
      expect(screen.getByTestId('value').textContent).toBe('3 of 5')
    })

    it('lets a per-item aria-label win over labels', async () => {
      await render(<Stars itemProps={{ 1: { 'aria-label': 'Terrible' } }} />)
      expect(star(1)).toHaveAttribute('aria-label', 'Terrible')
      expect(star(2)).toHaveAttribute('aria-label', '2 stars')
    })

    it('formats the numbers in the names with locale', async () => {
      await render(
        <Stars
          value
          rootProps={{
            step: 0.5,
            defaultValue: 2.5,
            locale: 'de-DE',
            labels: { item: '{value} Sterne', itemOne: '{value} Stern' },
          }}
        />,
      )
      expect(star(3)).toHaveAttribute('aria-label', '2,5 Sterne')
      expect(star(1)).toHaveAttribute('aria-label', '1 Stern')
    })

    it('formats the default names with locale', async () => {
      await render(<Stars value rootProps={{ step: 0.5, defaultValue: 2.5, locale: 'de-DE' }} />)
      expect(star(3)).toHaveAttribute('aria-label', '2,5 stars')
      expect(screen.getByTestId('value').textContent).toBe('2,5 out of 5')
    })

    it('warns in development when the group has no label', async () => {
      await expect(async () => {
        await render(<Stars rootProps={{ 'aria-label': undefined }} />)
        await new Promise((resolve) => {
          setTimeout(resolve, 20)
        })
      }).toWarnDev('Rating')
    })

    it('does not warn when a Field.Label names the group', async () => {
      await expect(async () => {
        await render(
          <Field.Root>
            <Field.Label>Your rating</Field.Label>
            <Stars rootProps={{ 'aria-label': undefined }} />
          </Field.Root>,
        )
        await new Promise((resolve) => {
          setTimeout(resolve, 20)
        })
      }).not.toWarnDev()
      expect(screen.getByRole('radiogroup', { name: 'Your rating' })).toBe(root())
    })
  })

  describe('the value', () => {
    it('checks no star and makes the first star the tab stop when there is no value', async () => {
      await render(<Stars />)
      expect(checked()).toEqual([])
      expect(star(1)).toHaveAttribute('tabindex', '0')
      for (const value of [2, 3, 4, 5]) {
        expect(star(value)).toHaveAttribute('tabindex', '-1')
      }
    })

    it('checks nothing when Tab moves focus into the group', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Stars around rootProps={{ onValueChange }} />)
      await user.click(screen.getByText('before'))
      await user.tab()
      expect(star(1)).toHaveFocus()
      expect(checked()).toEqual([])
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('checks exactly one star, the star of the value, and makes it the only tab stop', async () => {
      const { user } = await render(<Stars around rootProps={{ defaultValue: 3 }} />)
      expect(checked()).toEqual(['star-3'])
      expect(star(3)).toHaveAttribute('data-checked')
      expect(star(2)).toHaveAttribute('data-unchecked')
      expect(star(2)).not.toHaveAttribute('data-checked')

      await user.click(screen.getByText('before'))
      await user.tab()
      expect(star(3)).toHaveFocus()
      await user.tab()
      expect(screen.getByText('after')).toHaveFocus()
    })

    it('checks the star that holds a fractional value, 3 for 2.5', async () => {
      await render(<Stars rootProps={{ step: 0.5, defaultValue: 2.5 }} />)
      expect(checked()).toEqual(['star-3'])
    })

    it('checks star 3 for 2.25, the star that holds it, not the nearest whole star', async () => {
      await render(<Stars rootProps={{ step: 0.25, defaultValue: 2.25 }} />)
      expect(checked()).toEqual(['star-3'])
      expect(star(3)).toHaveAttribute('aria-label', '2.25 stars')
    })

    it('fills the stars from the value: full, partial with the CSS variable, empty', async () => {
      await render(<Stars rootProps={{ step: 0.5, defaultValue: 2.5 }} />)
      expect(fills()).toEqual(['full', 'full', 'partial', 'empty', 'empty'])
      expect(fillVariables()).toEqual(['100%', '100%', '50%', '0%', '0%'])
    })

    it('renders one star per max', async () => {
      await render(<Stars rootProps={{ max: 10, defaultValue: 7 }} />)
      expect(screen.getAllByRole('radio')).toHaveLength(10)
      expect(checked()).toEqual(['star-7'])
      expect(star(10)).toHaveAttribute('aria-label', '10 stars')
    })

    it('keeps a controlled value until the prop changes', async () => {
      const onValueChange = vi.fn()
      const { user, setProps } = await render(<Stars rootProps={{ value: 2, onValueChange }} />)
      await user.click(star(4))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe(4)
      expect(checked()).toEqual(['star-2'])

      await setProps({ rootProps: { value: 4, onValueChange } })
      expect(checked()).toEqual(['star-4'])
    })

    it('checks no star for a controlled null', async () => {
      const { setProps } = await render(<Stars rootProps={{ value: 3 }} />)
      expect(checked()).toEqual(['star-3'])
      await setProps({ rootProps: { value: null } })
      expect(checked()).toEqual([])
      expect(fills()).toEqual(['empty', 'empty', 'empty', 'empty', 'empty'])
    })

    it('keeps the value when the change is canceled', async () => {
      const onValueChange = vi.fn((_value: number | null, details: any) => details.cancel())
      const { user } = await render(<Stars rootProps={{ defaultValue: 2, onValueChange }} />)
      await user.click(star(4))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(checked()).toEqual(['star-2'])
    })

    it('shows an off-grid controlled value rounded to the nearest step, without an event, and warns once', async () => {
      const onValueChange = vi.fn()
      await expect(async () => {
        const { setProps } = await render(<Stars rootProps={{ value: 3.2, onValueChange }} />)
        await setProps({ rootProps: { value: 3.2, onValueChange, max: 5 } })
      }).toWarnDev('Rating')
      expect(checked()).toEqual(['star-3'])
      expect(star(3)).toHaveAttribute('aria-label', '3 stars')
      expect(fills()).toEqual(['full', 'full', 'full', 'empty', 'empty'])
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('shows a controlled value above max as max, without an event, and warns once', async () => {
      const onValueChange = vi.fn()
      await expect(async () => {
        const { setProps } = await render(<Stars rootProps={{ value: 7, onValueChange }} />)
        await setProps({ rootProps: { value: 7, onValueChange, max: 5 } })
      }).toWarnDev('Rating')
      expect(checked()).toEqual(['star-5'])
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('prop: step', () => {
    it('warns once for a step that is not 1/n and rounds it to the nearest allowed one', async () => {
      const onValueChange = vi.fn()
      let user: any
      await expect(async () => {
        const result = await render(<Stars rootProps={{ step: 0.45, onValueChange }} />)
        user = result.user
        await result.setProps({ rootProps: { step: 0.45, onValueChange, max: 5 } })
      }).toWarnDev('step')
      await user.keyboard('{Tab}')
      expect(star(1)).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(onValueChange.mock.calls[0][0]).toBe(0.5)
      expect(star(1)).toHaveAttribute('aria-label', '0.5 stars')
    })

    it.each([
      { name: '1/4', step: 0.25, from: 2, expected: 2.25 },
      { name: '1/10', step: 0.1, from: 2.7, expected: 2.8 },
      { name: '1/5', step: 0.2, from: 0.4, expected: 0.6 },
    ])('moves by a step of $name to the exact grid value', async ({ step, from, expected }) => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Stars rootProps={{ step, defaultValue: from, onValueChange }} />,
      )
      await user.keyboard('{Tab}')
      await user.keyboard('{ArrowRight}')
      expect(onValueChange.mock.calls[0][0]).toBe(expected)
    })
  })

  describe('keyboard', () => {
    it.each([
      { name: 'ArrowRight raises', key: '{ArrowRight}', expected: 4 },
      { name: 'ArrowDown raises', key: '{ArrowDown}', expected: 4 },
      { name: 'ArrowLeft lowers', key: '{ArrowLeft}', expected: 2 },
      { name: 'ArrowUp lowers', key: '{ArrowUp}', expected: 2 },
      { name: 'Home goes to the first star', key: '{Home}', expected: 1 },
      { name: 'End goes to the last star', key: '{End}', expected: 5 },
    ])('$name, with focus on the new star', async ({ key, expected }) => {
      const onValueChange = vi.fn()
      const { user } = await render(<Stars rootProps={{ defaultValue: 3, onValueChange }} />)
      await user.keyboard('{Tab}')
      expect(star(3)).toHaveFocus()
      await user.keyboard(key)
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe(expected)
      expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
      expect(checked()).toEqual([`star-${expected}`])
      expect(star(expected)).toHaveFocus()
    })

    it.each([
      { name: 'ArrowRight lowers', key: '{ArrowRight}', expected: 2 },
      { name: 'ArrowLeft raises', key: '{ArrowLeft}', expected: 4 },
      { name: 'ArrowUp still lowers', key: '{ArrowUp}', expected: 2 },
      { name: 'ArrowDown still raises', key: '{ArrowDown}', expected: 4 },
    ])('in RTL, $name', async ({ key, expected }) => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <DirectionProvider direction="rtl">
          <Stars rootProps={{ defaultValue: 3, onValueChange }} />
        </DirectionProvider>,
      )
      await user.keyboard('{Tab}')
      await user.keyboard(key)
      expect(onValueChange.mock.calls[0][0]).toBe(expected)
      expect(star(expected)).toHaveFocus()
    })

    it('starts at step when an arrow raises from no value', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Stars rootProps={{ onValueChange }} />)
      await user.keyboard('{Tab}')
      await user.keyboard('{ArrowRight}')
      expect(onValueChange.mock.calls[0][0]).toBe(1)
      expect(checked()).toEqual(['star-1'])
      expect(star(1)).toHaveFocus()
    })

    it('moves by step within a star and renames it, then moves focus to the next star', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Stars rootProps={{ step: 0.5, defaultValue: 2.5, onValueChange }} />,
      )
      await user.keyboard('{Tab}')
      expect(star(3)).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(onValueChange.mock.calls[0][0]).toBe(3)
      expect(star(3)).toHaveFocus()
      expect(star(3)).toHaveAttribute('aria-label', '3 stars')
      expect(checked()).toEqual(['star-3'])

      await user.keyboard('{ArrowRight}')
      expect(onValueChange.mock.calls[1][0]).toBe(3.5)
      expect(star(4)).toHaveFocus()
      expect(star(4)).toHaveAttribute('aria-label', '3.5 stars')
      expect(checked()).toEqual(['star-4'])
    })

    it('goes to step with Home and to max with End when step is fractional', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Stars rootProps={{ step: 0.5, defaultValue: 2.5, onValueChange }} />,
      )
      await user.keyboard('{Tab}')
      await user.keyboard('{Home}')
      expect(onValueChange.mock.calls[0][0]).toBe(0.5)
      expect(star(1)).toHaveFocus()
      await user.keyboard('{End}')
      expect(onValueChange.mock.calls[1][0]).toBe(5)
      expect(star(5)).toHaveFocus()
    })

    it('stops at the last and first star by default', async () => {
      const onValueChange = vi.fn()
      const { user, setProps } = await render(<Stars rootProps={{ value: 5, onValueChange }} />)
      await user.keyboard('{Tab}')
      await user.keyboard('{ArrowRight}')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(checked()).toEqual(['star-5'])
      expect(star(5)).toHaveFocus()

      await setProps({ rootProps: { value: 1, onValueChange } })
      star(1).focus()
      await user.keyboard('{ArrowLeft}')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(star(1)).toHaveFocus()
    })

    it('wraps from the last star to the first and back with loopFocus', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Stars rootProps={{ defaultValue: 5, loopFocus: true, onValueChange }} />,
      )
      await user.keyboard('{Tab}')
      await user.keyboard('{ArrowRight}')
      expect(onValueChange.mock.calls[0][0]).toBe(1)
      expect(star(1)).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(onValueChange.mock.calls[1][0]).toBe(5)
      expect(star(5)).toHaveFocus()
    })

    it('wraps to step, not to 1, with loopFocus and a fractional step', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Stars rootProps={{ defaultValue: 5, step: 0.5, loopFocus: true, onValueChange }} />,
      )
      await user.keyboard('{Tab}')
      await user.keyboard('{ArrowRight}')
      expect(onValueChange.mock.calls[0][0]).toBe(0.5)
    })

    it('sets aria-orientation="horizontal" by default', async () => {
      await render(<Stars />)
      expect(root()).toHaveAttribute('aria-orientation', 'horizontal')
    })

    it('moves with ArrowDown and ArrowUp and ignores ArrowRight and ArrowLeft with orientation="vertical"', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Stars rootProps={{ defaultValue: 3, orientation: 'vertical', onValueChange }} />,
      )
      expect(root()).toHaveAttribute('aria-orientation', 'vertical')
      await user.keyboard('{Tab}')
      await user.keyboard('{ArrowRight}{ArrowLeft}')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.keyboard('{ArrowDown}')
      expect(onValueChange.mock.calls[0][0]).toBe(4)
      await user.keyboard('{ArrowUp}')
      expect(onValueChange.mock.calls[1][0]).toBe(3)
    })

    it('checks the focused star with Space', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Stars rootProps={{ onValueChange }} />)
      await user.keyboard('{Tab}')
      await user.keyboard(' ')
      expect(onValueChange.mock.calls[0][0]).toBe(1)
      expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
      expect(checked()).toEqual(['star-1'])
    })

    it('keeps the exact value with Space on the star that holds it', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Stars rootProps={{ step: 0.5, defaultValue: 2.5, onValueChange }} />,
      )
      await user.keyboard('{Tab}')
      expect(star(3)).toHaveFocus()
      await user.keyboard(' ')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(star(3)).toHaveAttribute('aria-label', '2.5 stars')
    })

    it('does nothing on Enter', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Stars rootProps={{ onValueChange }} />)
      await user.keyboard('{Tab}')
      await user.keyboard('{Enter}')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(checked()).toEqual([])
    })

    it('sets the whole value of a digit key from 1 to max', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Stars rootProps={{ step: 0.5, defaultValue: 1, onValueChange }} />,
      )
      await user.keyboard('{Tab}')
      await user.keyboard('4')
      expect(onValueChange.mock.calls[0][0]).toBe(4)
      expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
      expect(star(4)).toHaveFocus()
      expect(checked()).toEqual(['star-4'])
    })

    it('ignores a digit above max', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Stars rootProps={{ defaultValue: 2, onValueChange }} />)
      await user.keyboard('{Tab}')
      await user.keyboard('7')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(checked()).toEqual(['star-2'])
    })

    it('clears with 0 when allowClear', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Stars rootProps={{ defaultValue: 2, allowClear: true, onValueChange }} />,
      )
      await user.keyboard('{Tab}')
      await user.keyboard('0')
      expect(onValueChange.mock.calls[0][0]).toBe(null)
      expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
      expect(checked()).toEqual([])
    })

    it('ignores 0 without allowClear', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Stars rootProps={{ defaultValue: 2, onValueChange }} />)
      await user.keyboard('{Tab}')
      await user.keyboard('0')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(checked()).toEqual(['star-2'])
    })
  })

  describe('pointer', () => {
    it('sets the value of the pressed star with reason item-press', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Stars rootProps={{ onValueChange }} />)
      await user.click(star(4))
      expect(onValueChange.mock.calls[0][0]).toBe(4)
      expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
      expect(checked()).toEqual(['star-4'])
    })

    it('does not call onValueChange when the checked star is pressed without allowClear', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Stars rootProps={{ defaultValue: 3, onValueChange }} />)
      await user.click(star(3))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(checked()).toEqual(['star-3'])
    })

    it.each([
      { name: 'mouse', pointerType: 'mouse' },
      { name: 'touch', pointerType: 'touch' },
      { name: 'pen', pointerType: 'pen' },
    ])(
      'takes the step from the $name press position: 25% of star 3 gives 2.5, 75% gives 3',
      async ({ pointerType }) => {
        const onValueChange = vi.fn()
        await render(<Stars rootProps={{ step: 0.5, onValueChange }} />)
        layOut()
        await press(star(3), { pointerType, at: 0.25 })
        expect(onValueChange.mock.calls[0][0]).toBe(2.5)
        expect(checked()).toEqual(['star-3'])
        await press(star(3), { pointerType, at: 0.75 })
        expect(onValueChange.mock.calls[1][0]).toBe(3)
      },
    )

    it('measures the press position from the right edge in RTL', async () => {
      const onValueChange = vi.fn()
      await render(
        <DirectionProvider direction="rtl">
          <Stars rootProps={{ step: 0.5, onValueChange }} />
        </DirectionProvider>,
      )
      layOut('rtl')
      await press(star(3), { at: 0.25 })
      expect(onValueChange.mock.calls[0][0]).toBe(3)
      await press(star(3), { at: 0.75 })
      expect(onValueChange.mock.calls[1][0]).toBe(2.5)
    })

    it('gives the whole star for a zero-size box', async () => {
      const onValueChange = vi.fn()
      await render(<Stars rootProps={{ step: 0.5, onValueChange }} />)
      zeroSize(star(3))
      await press(star(3), { at: 0.25 })
      expect(onValueChange.mock.calls[0][0]).toBe(3)
    })

    it('takes a touch press position from the press, not from an earlier hover', async () => {
      const onValueChange = vi.fn()
      await render(<Stars rootProps={{ step: 0.5, onValueChange }} />)
      layOut()
      await hover(star(3), { at: 0.25 })
      await leave(star(3))
      await press(star(3), { pointerType: 'touch', at: 0.75 })
      expect(onValueChange.mock.calls[0][0]).toBe(3)
    })

    it('does not move the checked star when another star is hovered', async () => {
      await render(<Stars rootProps={{ defaultValue: 2 }} />)
      layOut()
      await hover(star(4))
      expect(checked()).toEqual(['star-2'])
      expect(star(4)).toHaveAttribute('aria-checked', 'false')
    })
  })

  describe('clearing', () => {
    it('clears with a press on the checked star when allowClear, with reason item-press', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Stars rootProps={{ defaultValue: 3, allowClear: true, onValueChange }} />,
      )
      await user.click(star(3))
      expect(onValueChange.mock.calls[0][0]).toBe(null)
      expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
      expect(checked()).toEqual([])
    })

    it('clears a fractional value with a press at the same step, and sets the other step', async () => {
      const onValueChange = vi.fn()
      await render(
        <Stars rootProps={{ step: 0.5, defaultValue: 2.5, allowClear: true, onValueChange }} />,
      )
      layOut()
      await press(star(3), { at: 0.75 })
      expect(onValueChange.mock.calls[0][0]).toBe(3)
      await press(star(3), { at: 0.75 })
      expect(onValueChange.mock.calls[1][0]).toBe(null)
    })

    it('clears with Space on the checked star when allowClear, with reason keyboard', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Stars rootProps={{ defaultValue: 3, allowClear: true, onValueChange }} />,
      )
      await user.keyboard('{Tab}')
      expect(star(3)).toHaveFocus()
      await user.keyboard(' ')
      expect(onValueChange.mock.calls[0][0]).toBe(null)
      expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
      expect(checked()).toEqual([])
    })

    it('does not clear with Space on the checked star without allowClear', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Stars rootProps={{ defaultValue: 3, onValueChange }} />)
      await user.keyboard('{Tab}')
      await user.keyboard(' ')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(checked()).toEqual(['star-3'])
    })

    it('renders Clear as a type="button" named "Clear rating"', async () => {
      await render(<Stars clear rootProps={{ defaultValue: 3 }} />)
      const clear = screen.getByRole('button', { name: 'Clear rating' })
      expect(clear).toBe(screen.getByTestId('clear'))
      expect(clear.tagName).toBe('BUTTON')
      expect(clear).toHaveAttribute('type', 'button')
      expect(clear).not.toHaveAttribute('aria-disabled', 'true')
    })

    it('names Clear by its text when it has text', async () => {
      await render(
        <Stars clear clearProps={{ children: 'Reset' }} rootProps={{ defaultValue: 3 }} />,
      )
      expect(screen.getByRole('button', { name: 'Reset' })).toBe(screen.getByTestId('clear'))
      expect(screen.getByTestId('clear')).not.toHaveAttribute('aria-label')
    })

    it('names Clear by the text of an element child', async () => {
      await render(
        <Stars
          clear
          clearProps={{ children: <span>Reset</span> }}
          rootProps={{ defaultValue: 3 }}
        />,
      )
      expect(screen.getByRole('button', { name: 'Reset' })).toBe(screen.getByTestId('clear'))
      expect(screen.getByTestId('clear')).not.toHaveAttribute('aria-label')
    })

    it('keeps "Clear rating" with an icon child that has no text', async () => {
      await render(
        <Stars
          clear
          clearProps={{
            children: (
              <svg aria-hidden="true" data-testid="icon" viewBox="0 0 10 10">
                <path d="M0 0L10 10" />
              </svg>
            ),
          }}
          rootProps={{ defaultValue: 3 }}
        />,
      )
      expect(screen.getByTestId('icon').closest('button')).toBe(screen.getByTestId('clear'))
      expect(screen.getByRole('button', { name: 'Clear rating' })).toBe(screen.getByTestId('clear'))
    })

    it('clears with Clear, reason clear-press, and keeps focus on it', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Stars clear rootProps={{ defaultValue: 3, onValueChange }} />)
      const clear = screen.getByTestId('clear')
      await user.click(clear)
      expect(onValueChange.mock.calls[0][0]).toBe(null)
      expect(onValueChange.mock.calls[0][1].reason).toBe('clear-press')
      expect(checked()).toEqual([])
      expect(clear).toHaveFocus()
      expect(clear).toHaveAttribute('aria-disabled', 'true')
      expect(clear).toHaveAttribute('data-disabled')
    })

    it('disables Clear when there is no value, and a press does nothing', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Stars clear rootProps={{ onValueChange }} />)
      const clear = screen.getByTestId('clear')
      expect(clear).toHaveAttribute('aria-disabled', 'true')
      await user.click(clear)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it.each([
      { name: 'read-only', prop: 'readOnly' },
      { name: 'disabled', prop: 'disabled' },
    ])('disables Clear when the Root is $name', async ({ prop }) => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Stars clear rootProps={{ defaultValue: 3, [prop]: true, onValueChange }} />,
      )
      const clear = screen.getByTestId('clear')
      expect(clear).toHaveAttribute('data-disabled')
      await user.click(clear)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(checked()).toEqual(['star-3'])
    })
  })

  describe('hover preview', () => {
    it('previews the value under a mouse: data-previewing, data-fill and onPreviewValueChange', async () => {
      const onPreviewValueChange = vi.fn()
      await render(<Stars rootProps={{ defaultValue: 2, onPreviewValueChange }} />)
      layOut()
      expect(root()).not.toHaveAttribute('data-previewing')
      await hover(star(4))
      expect(root()).toHaveAttribute('data-previewing')
      expect(fills()).toEqual(['full', 'full', 'full', 'full', 'empty'])
      expect(onPreviewValueChange).toHaveBeenLastCalledWith(4, expect.anything())
      expect(onPreviewValueChange.mock.lastCall![1].reason).toBe('pointer')
    })

    it('previews the step under the pointer when step is fractional', async () => {
      const onPreviewValueChange = vi.fn()
      await render(
        <Stars
          value
          valueChildren={(value, previewValue) => `${value}|${previewValue}`}
          rootProps={{ step: 0.5, defaultValue: 1, onPreviewValueChange }}
        />,
      )
      layOut()
      await hover(star(3), { at: 0.25 })
      expect(onPreviewValueChange).toHaveBeenLastCalledWith(2.5, expect.anything())
      expect(fills()).toEqual(['full', 'full', 'partial', 'empty', 'empty'])
      expect(star(3).style.getPropertyValue('--rating-item-fill')).toBe('50%')
      expect(screen.getByTestId('value').textContent).toBe('1|2.5')
      expect(screen.getByTestId('value')).toHaveAttribute('data-previewing')
    })

    it('ends the preview when the pointer leaves', async () => {
      const onPreviewValueChange = vi.fn()
      await render(<Stars rootProps={{ defaultValue: 2, onPreviewValueChange }} />)
      layOut()
      await hover(star(4))
      expect(root()).toHaveAttribute('data-previewing')
      await leave(star(4))
      expect(root()).not.toHaveAttribute('data-previewing')
      expect(fills()).toEqual(['full', 'full', 'empty', 'empty', 'empty'])
      expect(onPreviewValueChange.mock.lastCall![0]).toBe(null)
    })

    it('ends the preview when the value changes', async () => {
      const onPreviewValueChange = vi.fn()
      await render(<Stars rootProps={{ defaultValue: 2, onPreviewValueChange }} />)
      layOut()
      await hover(star(4))
      expect(root()).toHaveAttribute('data-previewing')
      await press(star(4))
      expect(checked()).toEqual(['star-4'])
      expect(root()).not.toHaveAttribute('data-previewing')
      expect(onPreviewValueChange.mock.lastCall![0]).toBe(null)
    })

    it('previews under a pen', async () => {
      const onPreviewValueChange = vi.fn()
      await render(<Stars rootProps={{ onPreviewValueChange }} />)
      layOut()
      await hover(star(3), { pointerType: 'pen' })
      expect(root()).toHaveAttribute('data-previewing')
      expect(onPreviewValueChange).toHaveBeenLastCalledWith(3, expect.anything())
    })

    it('does not preview under touch', async () => {
      const onPreviewValueChange = vi.fn()
      await render(<Stars rootProps={{ onPreviewValueChange }} />)
      layOut()
      await hover(star(3), { pointerType: 'touch' })
      expect(root()).not.toHaveAttribute('data-previewing')
      expect(fills()).toEqual(['empty', 'empty', 'empty', 'empty', 'empty'])
      expect(onPreviewValueChange).not.toHaveBeenCalled()
    })

    it('does not preview with previewOnHover={false}', async () => {
      const onPreviewValueChange = vi.fn()
      await render(<Stars rootProps={{ previewOnHover: false, onPreviewValueChange }} />)
      layOut()
      await hover(star(3))
      expect(root()).not.toHaveAttribute('data-previewing')
      expect(fills()).toEqual(['empty', 'empty', 'empty', 'empty', 'empty'])
      expect(onPreviewValueChange).not.toHaveBeenCalled()
    })
  })

  describe('prop: readOnly', () => {
    it('keeps the checked star focusable and named', async () => {
      const { user } = await render(
        <Stars around rootProps={{ defaultValue: 3, readOnly: true }} />,
      )
      await user.click(screen.getByText('before'))
      await user.tab()
      expect(star(3)).toHaveFocus()
      expect(star(3)).toHaveAttribute('aria-label', '3 stars')
      expect(star(3)).toHaveAttribute('data-readonly')
    })

    it('changes nothing on arrows, Home, End, Space, digits or presses', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Stars rootProps={{ defaultValue: 3, readOnly: true, allowClear: true, onValueChange }} />,
      )
      await user.keyboard('{Tab}')
      await user.keyboard('{ArrowRight}{ArrowLeft}{Home}{End} 4')
      await user.click(star(5))
      await user.click(star(3))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(checked()).toEqual(['star-3'])
    })

    it('does not preview', async () => {
      const onPreviewValueChange = vi.fn()
      await render(<Stars rootProps={{ defaultValue: 2, readOnly: true, onPreviewValueChange }} />)
      layOut()
      await hover(star(4))
      expect(root()).not.toHaveAttribute('data-previewing')
      expect(fills()).toEqual(['full', 'full', 'empty', 'empty', 'empty'])
      expect(onPreviewValueChange).not.toHaveBeenCalled()
    })

    it('submits the value', async () => {
      await render(
        <form data-testid="form">
          <Stars rootProps={{ name: 'rating', defaultValue: 3, readOnly: true }} />
        </form>,
      )
      expect(submitted()).toEqual([['rating', '3']])
    })
  })

  describe('prop: disabled', () => {
    it('takes every star out of the tab order', async () => {
      const { user } = await render(
        <Stars around rootProps={{ defaultValue: 3, disabled: true }} />,
      )
      for (const element of stars()) {
        expect(element).toHaveAttribute('tabindex', '-1')
        expect(element).toHaveAttribute('data-disabled')
      }
      await user.click(screen.getByText('before'))
      await user.tab()
      expect(screen.getByText('after')).toHaveFocus()
    })

    it('ignores presses, keys and hover', async () => {
      const onValueChange = vi.fn()
      const onPreviewValueChange = vi.fn()
      const { user } = await render(
        <Stars
          rootProps={{ defaultValue: 3, disabled: true, onValueChange, onPreviewValueChange }}
        />,
      )
      layOut()
      await user.click(star(5))
      star(3).focus()
      await user.keyboard('{ArrowRight}{Home} 2')
      await hover(star(4))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onPreviewValueChange).not.toHaveBeenCalled()
      expect(root()).not.toHaveAttribute('data-previewing')
      expect(checked()).toEqual(['star-3'])
    })

    it('does not submit the value', async () => {
      await render(
        <form data-testid="form">
          <Stars rootProps={{ name: 'rating', defaultValue: 3, disabled: true }} />
        </form>,
      )
      expect(submitted()).toEqual([])
    })
  })

  describe('Item prop: disabled', () => {
    it('skips a disabled star with the arrows', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Stars
          itemProps={{ 3: { disabled: true } }}
          rootProps={{ defaultValue: 2, onValueChange }}
        />,
      )
      expect(star(3)).toHaveAttribute('data-disabled')
      await user.keyboard('{Tab}')
      await user.keyboard('{ArrowRight}')
      expect(onValueChange.mock.calls[0][0]).toBe(4)
      expect(star(4)).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(onValueChange.mock.calls[1][0]).toBe(2)
      expect(star(2)).toHaveFocus()
    })

    it('ignores a press on a disabled star', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Stars
          itemProps={{ 3: { disabled: true } }}
          rootProps={{ defaultValue: 2, onValueChange }}
        />,
      )
      await user.click(star(3))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(checked()).toEqual(['star-2'])
      await user.click(star(4))
      expect(onValueChange.mock.calls[0][0]).toBe(4)
    })
  })

  describe('prop: min', () => {
    it('sets no value below min by press, arrow, Home or digit', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Stars rootProps={{ min: 2, defaultValue: 3, onValueChange }} />,
      )
      await user.click(star(1))
      expect(onValueChange).not.toHaveBeenCalled()
      await user.keyboard('1')
      expect(onValueChange).not.toHaveBeenCalled()

      await user.keyboard('{Home}')
      expect(onValueChange.mock.calls[0][0]).toBe(2)
      expect(star(2)).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(checked()).toEqual(['star-2'])
    })
  })

  describe('Value', () => {
    it('renders "{value} out of {max}", hidden from assistive technology', async () => {
      await render(<Stars value rootProps={{ defaultValue: 3 }} />)
      const value = screen.getByTestId('value')
      expect(value.textContent).toBe('3 out of 5')
      expect(value).toHaveAttribute('aria-hidden', 'true')
      expect(value).not.toHaveAttribute('data-previewing')
    })

    it('follows the value', async () => {
      const { user } = await render(<Stars value rootProps={{ defaultValue: 3 }} />)
      await user.click(star(5))
      expect(screen.getByTestId('value').textContent).toBe('5 out of 5')
    })

    it('passes the value and the preview to a children function', async () => {
      await render(
        <Stars
          value
          valueChildren={(value, previewValue) => `${value}|${previewValue}`}
          rootProps={{ defaultValue: 2 }}
        />,
      )
      layOut()
      expect(screen.getByTestId('value').textContent).toBe('2|null')
      await hover(star(4))
      expect(screen.getByTestId('value').textContent).toBe('2|4')
    })
  })

  describe('forms', () => {
    it('submits the exact value under the name', async () => {
      await render(
        <form data-testid="form">
          <Stars rootProps={{ name: 'rating', step: 0.5, defaultValue: 2.5 }} />
        </form>,
      )
      expect(submitted()).toEqual([['rating', '2.5']])
    })

    it('submits an empty string for no rating', async () => {
      await render(
        <form data-testid="form">
          <Stars rootProps={{ name: 'rating' }} />
        </form>,
      )
      expect(submitted()).toEqual([['rating', '']])
    })

    it('submits the new value after a press', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Stars rootProps={{ name: 'rating' }} />
        </form>,
      )
      await user.click(star(4))
      expect(submitted()).toEqual([['rating', '4']])
    })

    it('submits with the form named by form, from outside it', async () => {
      await render(
        <div>
          <form id="review" data-testid="form" />
          <Stars rootProps={{ name: 'rating', form: 'review', defaultValue: 4 }} />
        </div>,
      )
      expect(submitted()).toEqual([['rating', '4']])
    })

    it('hands focus from the hidden input to the checked star', async () => {
      const inputRef = React.createRef<HTMLInputElement>()
      await render(<Stars rootProps={{ name: 'rating', defaultValue: 3, inputRef }} />)
      expect(star(3)).not.toHaveFocus()
      inputRef.current!.focus()
      await fireEvent.focus(inputRef.current!)
      expect(star(3)).toHaveFocus()
    })

    it('submits nothing without a name', async () => {
      await render(
        <form data-testid="form">
          <Stars rootProps={{ defaultValue: 4 }} />
        </form>,
      )
      expect(submitted()).toEqual([])
    })

    it('restores defaultValue on the form reset', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Stars rootProps={{ name: 'rating', defaultValue: 2 }} />
          <button type="reset">reset</button>
        </form>,
      )
      await user.click(star(4))
      expect(submitted()).toEqual([['rating', '4']])
      await user.click(screen.getByText('reset'))
      expect(checked()).toEqual(['star-2'])
      expect(submitted()).toEqual([['rating', '2']])
    })

    it('keeps the value when an ancestor calls preventDefault()', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <form data-testid="form">
          <Stars rootProps={{ name: 'rating', defaultValue: 2, onValueChange }} />
          <button type="reset">reset</button>
        </form>,
      )
      await user.click(star(4))
      expect(submitted()).toEqual([['rating', '4']])
      expect(await cancelledReset(() => user.click(screen.getByText('reset')))).toBe(1)
      expect(checked()).toEqual(['star-4'])
      expect(submitted()).toEqual([['rating', '4']])
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })
  })

  describe('Field and Form integration', () => {
    it('is labelled by Field.Label, described by Field.Description and takes the Field name', async () => {
      await render(
        <form data-testid="form">
          <Field.Root name="score">
            <Field.Label data-testid="label">Your rating</Field.Label>
            <Stars rootProps={{ 'aria-label': undefined, defaultValue: 4 }} />
            <Field.Description data-testid="description">One to five</Field.Description>
          </Field.Root>
        </form>,
      )
      expect(root().getAttribute('aria-labelledby')).toBe(screen.getByTestId('label').id)
      expect(root().getAttribute('aria-describedby')).toContain(
        screen.getByTestId('description').id,
      )
      expect(submitted()).toEqual([['score', '4']])
    })

    it('is disabled by a disabled Field', async () => {
      await render(
        <Field.Root disabled>
          <Stars />
        </Field.Root>,
      )
      expect(root()).toHaveAttribute('aria-disabled', 'true')
      expect(star(1)).toHaveAttribute('tabindex', '-1')
    })

    it('shows the Field state: dirty and filled after a change, touched after blur', async () => {
      const { user } = await render(
        <div>
          <Field.Root name="score" data-testid="field">
            <Stars />
          </Field.Root>
          <button type="button">after</button>
        </div>,
      )
      const field = screen.getByTestId('field')
      expect(field).not.toHaveAttribute('data-filled')
      expect(field).not.toHaveAttribute('data-dirty')
      expect(field).not.toHaveAttribute('data-touched')

      await user.click(star(3))
      expect(field).toHaveAttribute('data-filled')
      expect(field).toHaveAttribute('data-dirty')
      expect(root()).toHaveAttribute('data-dirty')
      expect(field).toHaveAttribute('data-focused')

      await user.click(screen.getByText('after'))
      expect(field).toHaveAttribute('data-touched')
      expect(field).not.toHaveAttribute('data-focused')
    })

    it('blocks a required submit without a value, focuses the first star, then submits once rated', async () => {
      const onFormSubmit = vi.fn()
      const { user } = await render(
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="score" data-testid="field">
            <Stars rootProps={{ required: true }} />
            <Field.Error match="valueMissing" data-testid="error">
              Rate it
            </Field.Error>
          </Field.Root>
          <button type="submit">submit</button>
        </Form>,
      )
      expect(screen.queryByTestId('error')).toBe(null)
      await user.click(screen.getByText('submit'))
      expect(onFormSubmit).not.toHaveBeenCalled()
      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
      expect(root()).toHaveAttribute('aria-invalid', 'true')
      expect(screen.getByTestId('error')).not.toBe(null)
      expect(star(1)).toHaveFocus()

      await user.click(star(4))
      await user.click(screen.getByText('submit'))
      expect(screen.getByTestId('field')).not.toHaveAttribute('data-invalid')
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
      expect(onFormSubmit.mock.calls[0][0]).toEqual({ score: 4 })
    })

    it('focuses the checked star of an invalid Field on submit', async () => {
      const { user } = await render(
        <Form>
          <Field.Root name="score" validate={(value: unknown) => (value === 2 ? 'Too low' : null)}>
            <Stars rootProps={{ defaultValue: 2 }} />
            <Field.Error data-testid="error" />
          </Field.Root>
          <button type="submit">submit</button>
        </Form>,
      )
      await user.click(screen.getByText('submit'))
      expect(screen.getByTestId('error').textContent).toBe('Too low')
      expect(star(2)).toHaveFocus()
    })

    it('passes the number or null to validate', async () => {
      const validate = vi.fn((value: unknown) =>
        value === null || (value as number) < 3 ? 'Too low' : null,
      )
      const { user } = await render(
        <Field.Root name="score" validate={validate} validationMode="onChange" data-testid="field">
          <Stars rootProps={{ allowClear: true }} />
          <Field.Error data-testid="error" />
        </Field.Root>,
      )
      await user.click(star(2))
      expect(validate.mock.lastCall![0]).toBe(2)
      expect(screen.getByTestId('error').textContent).toBe('Too low')

      await user.click(star(4))
      expect(validate.mock.lastCall![0]).toBe(4)
      expect(screen.queryByTestId('error')).toBe(null)

      await user.click(star(4))
      expect(validate.mock.lastCall![0]).toBe(null)
      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
    })

    it('shows a Form error given for the name', async () => {
      await render(
        <Form errors={{ score: 'Already rated' }}>
          <Field.Root name="score" data-testid="field">
            <Stars />
            <Field.Error data-testid="error" />
          </Field.Root>
        </Form>,
      )
      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
      expect(screen.getByTestId('error').textContent).toBe('Already rated')
      expect(root()).toHaveAttribute('aria-invalid', 'true')
    })
  })
})
