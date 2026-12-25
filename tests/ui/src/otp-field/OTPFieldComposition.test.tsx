import { describe, expect, it, vi } from 'vitest'
import { OTPField } from '@base-ui/react/otp-field'
import { createRenderer } from '#test-utils'
import { act, fireEvent, screen } from '@mui/internal-test-utils'

/** A slot replaced while an IME composes in it. Written once in the neutral form. */

function Code(props: { slot: string; onValueChange: (value: string) => void }) {
  return (
    <OTPField.Root length={2} onValueChange={props.onValueChange}>
      <OTPField.Input key={props.slot} data-testid="first" />
      <OTPField.Input data-testid="second" />
    </OTPField.Root>
  )
}

const first = () => screen.getByTestId<HTMLInputElement>('first')

describe('OTPField composition', () => {
  const { render } = createRenderer()

  it('counts each unrestricted Unicode code point as one slot', async () => {
    const onValueComplete = vi.fn()
    const { user } = await render(
      <OTPField.Root length={2} validationType="none" onValueComplete={onValueComplete}>
        <OTPField.Input data-testid="first" />
        <OTPField.Input data-testid="second" />
      </OTPField.Root>,
    )
    const second = screen.getByTestId('second')
    await user.click(first())
    await user.paste('😀')
    expect(onValueComplete).not.toHaveBeenCalled()
    expect(first()).toHaveValue('😀')
    expect(second).toHaveValue('')
    expect(second).toHaveFocus()
    await user.paste('B')
    expect(onValueComplete.mock.calls[0][0]).toBe('😀B')
    expect(second).toHaveValue('B')
    await user.keyboard('{Home}{Delete}')
    expect(first()).toHaveValue('B')
    expect(second).toHaveValue('')
  })

  it('takes what is typed in a slot that replaced the composing one', async () => {
    const onValueChange = vi.fn()
    const { setProps } = await render(<Code slot="one" onValueChange={onValueChange} />)
    const replaced = first()
    await act(async () => replaced.focus())
    await fireEvent.compositionStart(replaced, { data: '' })
    await fireEvent.input(replaced, { target: { value: 'い' } })
    expect(replaced.value).toBe('い')

    await setProps({ slot: 'two' })
    expect(first()).not.toBe(replaced)
    expect(first().value).toBe('')

    await act(async () => first().focus())
    await fireEvent.input(first(), { target: { value: '1' } })
    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual(['1'])
    expect(first().value).toBe('1')
  })
})
