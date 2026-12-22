import { describe, expect, it, vi } from 'vitest'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, fireEvent, flushMicrotasks, screen, waitFor } from '@mui/internal-test-utils'
import { afterReset, cancelledReset, realClick } from '../neutral/formReset'
import {
  Cropper,
  INITIAL,
  LARGE,
  area,
  current,
  focus,
  formValue,
  hiddenInput,
  json,
  keyDown,
  keyUp,
  measure,
  press,
  reasons,
  root,
  setupLayout,
  values,
} from './fixtures'

const entries = () =>
  Array.from(new FormData(screen.getByTestId('form') as HTMLFormElement).entries())

/** A form reset; the Root decides it one task after the event (inside `act` for React). */
async function resetForm() {
  await act(async () => {
    ;(screen.getByTestId('form') as HTMLFormElement).reset()
  })
  await afterReset()
  await flushMicrotasks()
}

/**
 * ImageCropper inside Field and Form: the hidden input with the JSON of the value and the
 * transform, `FormData`, `disabled`, the form reset of the four defaults with `form-reset` (and
 * none when prevented), `Field.Label`, `validate` on commit and on submit, `dirty`, `touched`,
 * `filled` and `focused`, and Form's `errors`. Decisions 50 and 51 and the "Field and Form
 * composition" section of `docs/design/log/image-cropper.md` (Neutral test suite group 12).
 */
describe('ImageCropper in Field and Form', () => {
  setupLayout()
  const { render } = createRenderer()

  describe('hidden input', () => {
    it('is a hidden input named by name with an empty value while the value is null', async () => {
      await render(<Cropper />)
      const input = hiddenInput()!
      expect(input).toHaveAttribute('type', 'hidden')
      expect(input.value).toBe('')
      expect(document.querySelectorAll('input').length).toBe(1)
    })

    it('holds the JSON of x, y, width, height, rotation, flip and zoom in that order', async () => {
      await render(<Cropper />)
      await measure()
      expect(hiddenInput()!.value).toBe(json(INITIAL))
      expect(hiddenInput()!.value).toBe(
        '{"x":120,"y":80,"width":960,"height":640,"rotation":0,"flip":"none","zoom":1}',
      )
    })

    it('carries the rotation, the flip and the zoom', async () => {
      const defaultValue = { x: 10, y: 20, width: 300, height: 200 }
      await render(
        <Cropper
          rootProps={{ defaultValue, defaultRotation: 90, defaultFlip: 'vertical', defaultZoom: 2 }}
        />,
      )
      expect(hiddenInput()!.value).toBe(json(defaultValue, 90, 'vertical', 2))
    })

    it('follows a key change', async () => {
      await render(<Cropper size={LARGE} />)
      await measure()
      await focus(area())
      await press(area(), 'ArrowRight')
      expect(formValue()).toEqual(JSON.parse(json({ ...INITIAL, x: 121 })))
    })

    it('takes the name of Field.Root', async () => {
      await render(
        <Field.Root name="avatar">
          <Cropper rootProps={{ name: undefined }} />
        </Field.Root>,
      )
      await measure()
      expect(hiddenInput('avatar')!.value).toBe(json(INITIAL))
    })

    it('is submitted in FormData', async () => {
      await render(
        <form data-testid="form">
          <Cropper />
        </form>,
      )
      expect(entries()).toEqual([['crop', '']])
      await measure()
      expect(entries()).toEqual([['crop', json(INITIAL)]])
    })

    it.each([
      { name: 'the Root', wrap: (node: any) => node, rootProps: { disabled: true } },
      {
        name: 'Field.Root',
        wrap: (node: any) => <Field.Root disabled>{node}</Field.Root>,
        rootProps: {},
      },
    ])('is disabled and not submitted while $name is disabled', async ({ wrap, rootProps }) => {
      await render(<form data-testid="form">{wrap(<Cropper rootProps={rootProps} />)}</form>)
      await measure()
      expect(hiddenInput()).toBeDisabled()
      expect(entries()).toEqual([])
    })
  })

  describe('form reset', () => {
    const defaultValue = { x: 10, y: 20, width: 300, height: 200 }

    async function setup(onReset?: (event: Event) => void) {
      const actionsRef: { current: any } = { current: null }
      const spies = {
        onValueChange: vi.fn(),
        onZoomChange: vi.fn(),
        onRotationChange: vi.fn(),
        onFlipChange: vi.fn(),
      }
      await render(
        <form data-testid="form">
          <Cropper
            rootProps={{
              actionsRef,
              defaultValue,
              defaultZoom: 2,
              defaultRotation: 90,
              defaultFlip: 'vertical',
              ...spies,
            }}
          />
        </form>,
      )
      if (onReset) {
        screen.getByTestId('form').addEventListener('reset', onReset)
      }
      await measure()
      await act(() => actionsRef.current.reset())
      expect(formValue()).toEqual(JSON.parse(json(INITIAL)))
      Object.values(spies).forEach((spy) => spy.mockClear())
      return spies
    }

    it('restores the four defaults with form-reset', async () => {
      const { onValueChange, onZoomChange, onRotationChange, onFlipChange } = await setup()
      await resetForm()
      expect(hiddenInput()!.value).toBe(json(defaultValue, 90, 'vertical', 2))
      expect(values(onValueChange).at(-1)).toEqual(defaultValue)
      expect(reasons(onValueChange).at(-1)).toBe('form-reset')
      expect(values(onZoomChange)).toEqual([2])
      expect(reasons(onZoomChange)).toEqual(['form-reset'])
      expect(values(onRotationChange)).toEqual([90])
      expect(reasons(onRotationChange)).toEqual(['form-reset'])
      expect(values(onFlipChange)).toEqual(['vertical'])
      expect(reasons(onFlipChange)).toEqual(['form-reset'])
    })

    it('does nothing for a prevented reset', async () => {
      const spies = await setup((event) => event.preventDefault())
      await resetForm()
      expect(formValue()).toEqual(JSON.parse(json(INITIAL)))
      Object.values(spies).forEach((spy) => {
        expect(spy).not.toHaveBeenCalled()
      })
    })

    it('restores a value changed by keys', async () => {
      const onValueChange = vi.fn()
      await render(
        <form data-testid="form">
          <Cropper size={LARGE} rootProps={{ defaultValue, onValueChange }} />
        </form>,
      )
      await measure()
      await focus(area())
      await press(area(), 'ArrowRight')
      expect(current()).toEqual({ ...defaultValue, x: 11 })
      await resetForm()
      expect(current()).toEqual(defaultValue)
      expect(reasons(onValueChange).at(-1)).toBe('form-reset')
    })

    it.skipIf(isJSDOM)(
      'keeps the value when an ancestor cancels the reset of a real press',
      async () => {
        const onValueChange = vi.fn()
        await render(
          <form data-testid="form">
            <Cropper size={LARGE} rootProps={{ defaultValue, onValueChange }} />
            <button type="reset">reset</button>
          </form>,
        )
        await measure()
        await focus(area())
        await press(area(), 'ArrowRight')
        onValueChange.mockClear()
        expect(await cancelledReset(() => realClick(screen.getByText('reset')))).toBe(1)
        expect(current()).toEqual({ ...defaultValue, x: 11 })
        expect(onValueChange).not.toHaveBeenCalled()
      },
    )
  })

  describe('Field', () => {
    it('validates on the commit of a key gesture, not on each key', async () => {
      const validate = vi.fn((value: any) => (value && value.x > 121 ? 'Too far right' : null))
      await render(
        <Field.Root name="crop" validate={validate} validationMode="onChange">
          <Cropper size={LARGE} rootProps={{ name: undefined }} />
          <Field.Error data-testid="error" />
        </Field.Root>,
      )
      await measure()
      await focus(area())
      validate.mockClear()
      await keyDown(area(), 'ArrowRight')
      await keyDown(area(), 'ArrowRight', { repeat: true })
      expect(validate).not.toHaveBeenCalled()
      await keyUp(area(), 'ArrowRight')
      expect(validate).toHaveBeenCalledTimes(1)
      expect(validate.mock.calls[0][0]).toEqual({ ...INITIAL, x: 122 })
      await waitFor(() => {
        expect(screen.getByTestId('error')).toHaveTextContent('Too far right')
      })
      expect(root()).toHaveAttribute('data-invalid')
    })

    it('validates the value on submit', async () => {
      const validate = vi.fn((value: any) => (value && value.width < 1000 ? 'Crop wider' : null))
      await render(
        <Form data-testid="form">
          <Field.Root name="crop" validate={validate}>
            <Cropper rootProps={{ name: undefined }} />
            <Field.Error data-testid="error" />
          </Field.Root>
          <button type="submit" data-testid="submit">
            Save
          </button>
        </Form>,
      )
      await measure()
      expect(root()).not.toHaveAttribute('data-invalid')
      await fireEvent.click(screen.getByTestId('submit'))
      expect(validate).toHaveBeenCalled()
      expect(validate.mock.lastCall![0]).toEqual(INITIAL)
      await waitFor(() => {
        expect(screen.getByTestId('error')).toHaveTextContent('Crop wider')
      })
      expect(root()).toHaveAttribute('data-invalid')
    })

    it('shows the errors of Form for its name', async () => {
      await render(
        <Form errors={{ crop: 'The server refused this crop' }}>
          <Field.Root name="crop">
            <Cropper rootProps={{ name: undefined }} />
            <Field.Error data-testid="error" />
          </Field.Root>
        </Form>,
      )
      await measure()
      expect(screen.getByTestId('error')).toHaveTextContent('The server refused this crop')
    })

    it('is dirty against the first non-null value, not the automatic crop', async () => {
      await render(
        <Field.Root name="crop">
          <Cropper size={LARGE} rootProps={{ name: undefined }} />
        </Field.Root>,
      )
      await measure()
      expect(root()).not.toHaveAttribute('data-dirty')
      await focus(area())
      await press(area(), 'ArrowRight')
      expect(root()).toHaveAttribute('data-dirty')
      await press(area(), 'ArrowLeft')
      expect(current()).toEqual(INITIAL)
      expect(root()).not.toHaveAttribute('data-dirty')
    })

    it('is touched when focus leaves the Root', async () => {
      await render(
        <Field.Root name="crop">
          <Cropper around rootProps={{ name: undefined }} />
        </Field.Root>,
      )
      await measure()
      await focus(area())
      expect(root()).toHaveAttribute('data-focused')
      expect(root()).not.toHaveAttribute('data-touched')
      await focus(screen.getByTestId('after'))
      expect(root()).toHaveAttribute('data-touched')
      expect(root()).not.toHaveAttribute('data-focused')
    })

    it('is filled once the value is not null', async () => {
      await render(
        <Field.Root name="crop">
          <Cropper rootProps={{ name: undefined }} />
        </Field.Root>,
      )
      expect(root()).not.toHaveAttribute('data-filled')
      await measure()
      expect(root()).toHaveAttribute('data-filled')
    })
  })
})
