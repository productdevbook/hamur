import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ColorPicker } from '@base-ui/react/color-picker'
import { Field } from '@base-ui/react/field'
import { createRenderer } from '#test-utils'
import { screen, waitFor } from '@mui/internal-test-utils'
import {
  BLUE,
  Inline,
  Parts,
  type Part,
  areaX,
  focus,
  reasons,
  textInput,
  values,
} from './fixtures'

/**
 * ColorPicker with a Trigger (Popover's parts, as DatePicker composes them) and
 * ColorPicker.EyeDropper. The spec is `docs/design/log/color-picker.md` (rows 9, 12) and section
 * 5.5 of `color-picker-research.md`: a pending Input text is committed before the popup closes, an
 * Escape in an edited Input only restores the text, and a swatch press does not close.
 */

const ocean = () => 'Ocean'

function Popup(props: {
  rootProps?: Record<string, any>
  triggerProps?: Record<string, any>
  triggerChildren?: any
  parts?: Part[]
  field?: boolean
}) {
  const {
    rootProps = {},
    triggerProps = {},
    triggerChildren,
    parts = ['area', 'hue', 'input', 'swatches'],
    field = false,
  } = props
  const picker = (
    <ColorPicker.Root
      locale="en-US"
      data-testid="root"
      {...(field ? {} : { 'aria-label': 'Background' })}
      {...rootProps}
    >
      <ColorPicker.Trigger data-testid="trigger" {...triggerProps}>
        {triggerChildren}
      </ColorPicker.Trigger>
      <ColorPicker.Portal>
        <ColorPicker.Positioner>
          <ColorPicker.Popup data-testid="popup">
            <Parts parts={parts} />
            <ColorPicker.Close>Done</ColorPicker.Close>
          </ColorPicker.Popup>
        </ColorPicker.Positioner>
      </ColorPicker.Portal>
    </ColorPicker.Root>
  )
  return (
    <div>
      {field ? (
        <Field.Root name="color">
          <Field.Label>Background</Field.Label>
          {picker}
        </Field.Root>
      ) : (
        picker
      )}
      <div data-testid="blank">blank</div>
    </div>
  )
}

const trigger = () => screen.getByTestId('trigger')
const dialog = () => screen.queryByRole('dialog')

async function open(user: any) {
  await user.click(trigger())
  await screen.findByRole('dialog')
}

describe('<ColorPicker.Trigger /> and the popup', () => {
  const { render } = createRenderer()

  describe('roles and names', () => {
    it('renders inline without a dialog when there is no Trigger', async () => {
      await render(<Inline rootProps={{ defaultValue: BLUE }} />)
      expect(dialog()).toBe(null)
      expect(areaX()).toBeVisible()
    })

    it('gives the Trigger the dialog popup role and tracks the open state', async () => {
      const { user } = await render(<Popup rootProps={{ defaultValue: BLUE }} />)
      expect(trigger()).toHaveAttribute('aria-haspopup', 'dialog')
      expect(trigger()).toHaveAttribute('aria-expanded', 'false')
      expect(trigger()).not.toHaveAttribute('data-popup-open')
      await open(user)
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
      expect(trigger()).toHaveAttribute('data-popup-open')
      expect(trigger().getAttribute('aria-controls')).toBe(screen.getByTestId('popup').id)
    })

    it('names the Trigger "Choose color" with the color description', async () => {
      await render(<Popup rootProps={{ defaultValue: BLUE, getColorName: ocean }} />)
      expect(trigger()).toHaveAccessibleName('Choose color, Ocean')
    })

    it('names the Trigger with labels.trigger', async () => {
      await render(
        <Popup
          rootProps={{
            defaultValue: BLUE,
            getColorName: ocean,
            labels: { trigger: 'Farbe wählen' },
          }}
        />,
      )
      expect(trigger()).toHaveAccessibleName('Farbe wählen, Ocean')
    })

    it('keeps the name of a Trigger that has text or aria-label', async () => {
      const { setProps } = await render(
        <Popup triggerChildren="Pick" rootProps={{ defaultValue: BLUE, getColorName: ocean }} />,
      )
      expect(trigger()).toHaveAccessibleName('Pick')
      await setProps({ triggerChildren: undefined, triggerProps: { 'aria-label': 'Paint' } })
      expect(trigger()).toHaveAccessibleName('Paint')
    })

    it('shows the current color with a Swatch in the Trigger', async () => {
      await render(
        <Popup
          triggerChildren={<ColorPicker.Swatch data-testid="trigger-swatch" />}
          rootProps={{ defaultValue: BLUE, getColorName: ocean }}
        />,
      )
      expect(screen.getByTestId('trigger-swatch')).toHaveAttribute('role', 'img')
      expect(screen.getByTestId('trigger-swatch')).toHaveAccessibleName('Ocean')
    })

    it('sets data-empty on the Trigger for null', async () => {
      const { setProps } = await render(<Popup rootProps={{ value: null }} />)
      expect(trigger()).toHaveAttribute('data-empty')
      await setProps({ rootProps: { value: BLUE } })
      expect(trigger()).not.toHaveAttribute('data-empty')
    })

    it('names the Root group, the Trigger and the Popup dialog by Field.Label', async () => {
      const { user } = await render(<Popup field rootProps={{ defaultValue: BLUE }} />)
      expect(screen.getByRole('group', { name: 'Background' })).toBe(screen.getByTestId('root'))
      expect(trigger()).toHaveAccessibleName('Background Choose color, blue')
      await open(user)
      expect(screen.getByRole('dialog', { name: 'Background' })).toBe(screen.getByTestId('popup'))
    })

    it('names the Popup dialog by the Root aria-label', async () => {
      const { user } = await render(<Popup rootProps={{ defaultValue: BLUE }} />)
      await open(user)
      expect(screen.getByRole('dialog', { name: 'Background' })).toBe(screen.getByTestId('popup'))
    })

    it('disables the Trigger when the picker is disabled', async () => {
      const { user } = await render(<Popup rootProps={{ defaultValue: BLUE, disabled: true }} />)
      expect(trigger()).toBeDisabled()
      expect(trigger()).toHaveAttribute('data-disabled')
      await user.click(trigger())
      expect(dialog()).toBe(null)
    })
  })

  describe('opening and closing', () => {
    it('opens from the Trigger, reports trigger-press and focuses the Area x input', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Popup rootProps={{ defaultValue: BLUE, onOpenChange }} />)
      expect(dialog()).toBe(null)
      await open(user)
      expect(onOpenChange.mock.calls[0][0]).toBe(true)
      expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
      await waitFor(() => expect(areaX()).toHaveFocus())
    })

    it('focuses the first input when there is no Area', async () => {
      const { user } = await render(
        <Popup parts={['input', 'hue']} rootProps={{ defaultValue: BLUE }} />,
      )
      await open(user)
      await waitFor(() => expect(textInput()).toHaveFocus())
    })

    it('can be controlled with open and onOpenChange', async () => {
      const onOpenChange = vi.fn()
      const { user, setProps } = await render(
        <Popup rootProps={{ defaultValue: BLUE, open: false, onOpenChange }} />,
      )
      await user.click(trigger())
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(dialog()).toBe(null)
      await setProps({ rootProps: { defaultValue: BLUE, open: true, onOpenChange } })
      expect(await screen.findByRole('dialog')).toBe(screen.getByTestId('popup'))
    })

    it('closes with Escape and returns focus to the Trigger', async () => {
      const { user } = await render(<Popup rootProps={{ defaultValue: BLUE }} />)
      await open(user)
      await waitFor(() => expect(areaX()).toHaveFocus())
      await user.keyboard('{Escape}')
      await waitFor(() => expect(dialog()).toBe(null))
      expect(trigger()).toHaveFocus()
    })

    it('restores edited Input text with Escape and stays open; a second Escape closes', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Popup rootProps={{ defaultValue: BLUE, onValueChange }} />)
      await open(user)
      await user.click(textInput())
      await user.clear(textInput())
      await user.type(textInput(), '#ff0000')
      await user.keyboard('{Escape}')
      expect(textInput().value).toBe(BLUE)
      expect(dialog()).toBeVisible()
      expect(onValueChange).not.toHaveBeenCalled()
      await user.keyboard('{Escape}')
      await waitFor(() => expect(dialog()).toBe(null))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('closes with Escape from an unedited Input', async () => {
      const { user } = await render(<Popup rootProps={{ defaultValue: BLUE }} />)
      await open(user)
      await user.click(textInput())
      expect(textInput()).toHaveFocus()
      await user.keyboard('{Escape}')
      await waitFor(() => expect(dialog()).toBe(null))
    })

    it('commits edited Input text before closing on an outside press', async () => {
      const onValueChange = vi.fn()
      const onValueCommitted = vi.fn()
      const { user } = await render(
        <Popup rootProps={{ defaultValue: BLUE, onValueChange, onValueCommitted }} />,
      )
      await open(user)
      await user.click(textInput())
      await user.clear(textInput())
      await user.type(textInput(), '#ff0000')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.click(screen.getByTestId('blank'))
      await waitFor(() => expect(dialog()).toBe(null))
      expect(values(onValueChange)).toEqual(['#ff0000'])
      expect(values(onValueCommitted)).toEqual(['#ff0000'])
    })

    it('commits edited Input text before closing with Close', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Popup rootProps={{ defaultValue: BLUE, onValueChange }} />)
      await open(user)
      await user.click(textInput())
      await user.clear(textInput())
      await user.type(textInput(), '#00ff00')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.click(screen.getByRole('button', { name: 'Done' }))
      await waitFor(() => expect(dialog()).toBe(null))
      expect(values(onValueChange)).toEqual(['#00ff00'])
    })

    it('does not close on a swatch press, which sets the value', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Popup rootProps={{ defaultValue: BLUE, onValueChange }} />)
      await open(user)
      await user.click(screen.getByTestId('item-#ff0000'))
      expect(values(onValueChange)).toEqual(['#ff0000'])
      expect(reasons(onValueChange)).toEqual(['item-press'])
      expect(dialog()).toBeVisible()
    })

    it('does not close on key presses in the Area', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Popup rootProps={{ defaultValue: BLUE, onValueChange }} />)
      await open(user)
      await waitFor(() => expect(areaX()).toHaveFocus())
      await user.keyboard('{ArrowRight}{ArrowUp}')
      expect(onValueChange).toHaveBeenCalledTimes(2)
      expect(dialog()).toBeVisible()
    })
  })
})

function stubEyeDropper(
  pick: (options?: { signal?: AbortSignal }) => Promise<{ sRGBHex: string }>,
) {
  const calls: Array<{ signal?: AbortSignal } | undefined> = []
  class EyeDropper {
    open(options?: { signal?: AbortSignal }) {
      calls.push(options)
      return pick(options)
    }
  }
  Object.defineProperty(window, 'EyeDropper', {
    configurable: true,
    writable: true,
    value: EyeDropper,
  })
  return calls
}

function removeEyeDropper() {
  Reflect.deleteProperty(window, 'EyeDropper')
}

const eyeDropper = () => screen.getByTestId('eye-dropper')

describe('<ColorPicker.EyeDropper />', () => {
  const { render } = createRenderer()
  let original: PropertyDescriptor | undefined

  beforeEach(() => {
    original = Object.getOwnPropertyDescriptor(window, 'EyeDropper')
  })

  afterEach(() => {
    if (original) {
      Object.defineProperty(window, 'EyeDropper', original)
    } else {
      Reflect.deleteProperty(window, 'EyeDropper')
    }
  })

  it('is a button named "Pick a color from the screen"', async () => {
    stubEyeDropper(() => new Promise(() => {}))
    await render(<Inline parts={['eye-dropper']} rootProps={{ defaultValue: BLUE }} />)
    expect(eyeDropper().tagName).toBe('BUTTON')
    expect(eyeDropper()).toHaveAttribute('type', 'button')
    expect(eyeDropper()).toHaveAccessibleName('Pick a color from the screen')
    await waitFor(() => expect(eyeDropper()).not.toHaveAttribute('data-unsupported'))
    expect(eyeDropper()).not.toHaveAttribute('aria-disabled')
  })

  it('sets the picked hex, keeps the alpha and reports eye-dropper', async () => {
    stubEyeDropper(() => Promise.resolve({ sRGBHex: '#ff0000' }))
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const { user } = await render(
      <Inline
        parts={['eye-dropper']}
        rootProps={{ defaultValue: '#6699cc80', onValueChange, onValueCommitted }}
      />,
    )
    await waitFor(() => expect(eyeDropper()).not.toHaveAttribute('data-unsupported'))
    await user.click(eyeDropper())
    await waitFor(() => expect(onValueChange).toHaveBeenCalledTimes(1))
    expect(values(onValueChange)).toEqual(['#ff000080'])
    expect(reasons(onValueChange)).toEqual(['eye-dropper'])
    expect(values(onValueCommitted)).toEqual(['#ff000080'])
  })

  it('sets data-active while the eyedropper is open', async () => {
    let resolve: ((result: { sRGBHex: string }) => void) | undefined
    stubEyeDropper(
      () =>
        new Promise((done) => {
          resolve = done
        }),
    )
    const onValueChange = vi.fn()
    const { user } = await render(
      <Inline parts={['eye-dropper']} rootProps={{ defaultValue: BLUE, onValueChange }} />,
    )
    await waitFor(() => expect(eyeDropper()).not.toHaveAttribute('data-unsupported'))
    expect(eyeDropper()).not.toHaveAttribute('data-active')
    await user.click(eyeDropper())
    expect(eyeDropper()).toHaveAttribute('data-active')
    resolve!({ sRGBHex: '#00ff00' })
    await waitFor(() => expect(eyeDropper()).not.toHaveAttribute('data-active'))
    expect(values(onValueChange)).toEqual(['#00ff00'])
  })

  it('changes nothing when the eyedropper is aborted', async () => {
    stubEyeDropper(() => Promise.reject(new DOMException('The user canceled.', 'AbortError')))
    const onValueChange = vi.fn()
    const { user } = await render(
      <Inline parts={['eye-dropper', 'value']} rootProps={{ defaultValue: BLUE, onValueChange }} />,
    )
    await waitFor(() => expect(eyeDropper()).not.toHaveAttribute('data-unsupported'))
    await user.click(eyeDropper())
    await waitFor(() => expect(eyeDropper()).not.toHaveAttribute('data-active'))
    expect(onValueChange).not.toHaveBeenCalled()
    expect(screen.getByTestId('value').textContent).toBe(BLUE)
  })

  it('aborts an open eyedropper on unmount', async () => {
    const calls = stubEyeDropper(() => new Promise(() => {}))
    const { user, unmount } = await render(
      <Inline parts={['eye-dropper']} rootProps={{ defaultValue: BLUE }} />,
    )
    await waitFor(() => expect(eyeDropper()).not.toHaveAttribute('data-unsupported'))
    await user.click(eyeDropper())
    expect(calls).toHaveLength(1)
    const signal = calls[0]?.signal
    expect(signal).toBeInstanceOf(AbortSignal)
    expect(signal!.aborted).toBe(false)
    unmount()
    expect(signal!.aborted).toBe(true)
  })

  it('sets data-unsupported and aria-disabled without EyeDropper, and stays focusable', async () => {
    removeEyeDropper()
    const onValueChange = vi.fn()
    const { user } = await render(
      <Inline parts={['eye-dropper']} rootProps={{ defaultValue: BLUE, onValueChange }} />,
    )
    expect(eyeDropper()).toHaveAttribute('data-unsupported')
    expect(eyeDropper()).toHaveAttribute('aria-disabled', 'true')
    expect(eyeDropper()).not.toBeDisabled()
    await focus(eyeDropper())
    expect(eyeDropper()).toHaveFocus()
    await user.click(eyeDropper())
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('is disabled with the picker', async () => {
    stubEyeDropper(() => Promise.resolve({ sRGBHex: '#ff0000' }))
    const onValueChange = vi.fn()
    const { user } = await render(
      <Inline
        parts={['eye-dropper']}
        rootProps={{ defaultValue: BLUE, disabled: true, onValueChange }}
      />,
    )
    expect(eyeDropper()).toHaveAttribute('data-disabled')
    await user.click(eyeDropper())
    await new Promise((resolve) => {
      setTimeout(resolve, 20)
    })
    expect(onValueChange).not.toHaveBeenCalled()
  })
})
