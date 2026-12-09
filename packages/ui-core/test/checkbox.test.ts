import { describe, expect, it, vi } from 'vitest'
import { getCheckboxInputProps, type CheckboxInputOptions } from '../src/checkbox'

function setup(overrides: Partial<CheckboxInputOptions> = {}, defaultPrevented = false) {
  const input = { checked: true }
  const options = {
    checked: false,
    disabled: false,
    readOnly: false,
    required: false,
    parent: false,
    form: undefined,
    name: undefined,
    id: undefined,
    value: undefined,
    grouped: false,
    getRoot: () => null,
    setChecked: vi.fn(),
    onInputChanged: vi.fn(),
    ...overrides,
  } as CheckboxInputOptions
  const props = getCheckboxInputProps(options)
  const change = () =>
    (props.onChange as (event: unknown) => void)({
      currentTarget: input,
      nativeEvent: { defaultPrevented },
      preventDefault() {},
    })
  return { input, options, change }
}

describe('getCheckboxInputProps onChange', () => {
  it('calls onInputChanged after a committed change', () => {
    const { input, options, change } = setup()
    change()
    expect(options.setChecked).toHaveBeenCalledWith(true)
    expect(options.onInputChanged).toHaveBeenCalledWith(input)
  })

  it('calls onInputChanged when onCheckedChange cancels', () => {
    const { input, options, change } = setup({
      onCheckedChange: (_checked, details) => details.cancel(),
    })
    change()
    expect(options.setChecked).not.toHaveBeenCalled()
    expect(options.onInputChanged).toHaveBeenCalledTimes(1)
    expect(options.onInputChanged).toHaveBeenCalledWith(input)
  })

  it('calls onInputChanged when groupOnChange cancels', () => {
    const { input, options, change } = setup({
      groupOnChange: (_checked, details) => details.cancel(),
    })
    change()
    expect(options.setChecked).not.toHaveBeenCalled()
    expect(options.onInputChanged).toHaveBeenCalledTimes(1)
    expect(options.onInputChanged).toHaveBeenCalledWith(input)
  })

  it('calls onInputChanged when the event is already default-prevented', () => {
    const onCheckedChange = vi.fn()
    const { input, options, change } = setup({ onCheckedChange }, true)
    change()
    expect(onCheckedChange).not.toHaveBeenCalled()
    expect(options.onInputChanged).toHaveBeenCalledTimes(1)
    expect(options.onInputChanged).toHaveBeenCalledWith(input)
  })

  it('calls onInputChanged when read-only', () => {
    const { input, options, change } = setup({ readOnly: true })
    change()
    expect(options.setChecked).not.toHaveBeenCalled()
    expect(options.onInputChanged).toHaveBeenCalledWith(input)
  })
})
