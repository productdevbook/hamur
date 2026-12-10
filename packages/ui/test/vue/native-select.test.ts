import { h } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/native-select.ts'
import { NativeSelect, NativeSelectOptGroup, NativeSelectOption } from '../../vue/native-select'
import { unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

afterEach(unmountAll)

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
      wrap: (child) => h('select', null, [child]),
      slot: 'native-select-option',
      tag: 'option',
      className: styles.nativeSelectOptionClassName,
    },
    {
      name: 'NativeSelectOptGroup',
      Component: NativeSelectOptGroup,
      wrap: (child) => h('select', null, [child]),
      slot: 'native-select-optgroup',
      tag: 'optgroup',
      className: styles.nativeSelectOptGroupClassName,
    },
  ])

  it('renders a native select with its attributes and size, and a hidden chevron', async () => {
    await render(() =>
      h(NativeSelect, { size: 'sm', name: 'status', disabled: true, value: 'done' }, () => [
        h(NativeSelectOption, { value: 'todo' }, () => 'Todo'),
        h(NativeSelectOption, { value: 'done' }, () => 'Done'),
      ]),
    )
    const select = slot('native-select') as HTMLSelectElement
    expect(select.tagName).toBe('SELECT')
    expect(select.getAttribute('class')).toBe(styles.nativeSelectClassName)
    expect(select.name).toBe('status')
    expect(select.disabled).toBe(true)
    expect(select.value).toBe('done')
    expect(select.getAttribute('data-size')).toBe('sm')
    const wrapper = slot('native-select-wrapper')!
    expect(wrapper.getAttribute('data-size')).toBe('sm')
    // Only `class` stays on the wrapper; the other attributes reach the <select>.
    expect(wrapper.hasAttribute('name')).toBe(false)
    const icon = slot('native-select-icon')!
    expect(icon.tagName.toLowerCase()).toBe('svg')
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(icon.getAttribute('class')).toBe(styles.nativeSelectIconClassName)
  })
})
