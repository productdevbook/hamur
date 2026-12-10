import { afterEach, describe, expect, it } from 'vitest'
import {
  NativeSelect,
  NativeSelectOptGroup,
  NativeSelectOption,
} from '../../solid/native-select.tsx'
import * as styles from '../../styles/native-select.ts'
import { itRendersParts, slot } from './parts.tsx'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

describe('NativeSelect', () => {
  itRendersParts([
    {
      name: 'NativeSelect (wrapper)',
      Component: NativeSelect,
      slot: 'native-select-wrapper',
      tag: 'div',
      className: styles.nativeSelectWrapperClassName,
    },
    {
      name: 'NativeSelectOption',
      Component: NativeSelectOption,
      wrap: (child) => <select>{child()}</select>,
      slot: 'native-select-option',
      tag: 'option',
      className: styles.nativeSelectOptionClassName,
    },
    {
      name: 'NativeSelectOptGroup',
      Component: NativeSelectOptGroup,
      wrap: (child) => <select>{child()}</select>,
      slot: 'native-select-optgroup',
      tag: 'optgroup',
      className: styles.nativeSelectOptGroupClassName,
    },
  ])

  it('renders a native select with its props and size, and a hidden chevron', async () => {
    await render(() => (
      <NativeSelect size="sm" name="status" disabled value="done">
        <NativeSelectOption value="todo">Todo</NativeSelectOption>
        <NativeSelectOption value="done">Done</NativeSelectOption>
      </NativeSelect>
    ))
    const select = slot('native-select') as HTMLSelectElement
    expect(select.tagName).toBe('SELECT')
    expect(select.getAttribute('class')).toBe(styles.nativeSelectClassName)
    expect(select.name).toBe('status')
    expect(select.disabled).toBe(true)
    expect(select.value).toBe('done')
    expect(select.getAttribute('data-size')).toBe('sm')
    expect(slot('native-select-wrapper')!.getAttribute('data-size')).toBe('sm')
    const icon = slot('native-select-icon')!
    expect(icon.tagName.toLowerCase()).toBe('svg')
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(icon.getAttribute('class')).toBe(styles.nativeSelectIconClassName)
  })
})
