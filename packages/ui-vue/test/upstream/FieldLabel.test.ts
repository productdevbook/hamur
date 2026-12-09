import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { Field } from '../../src/field'
import { describeConformance } from './describeConformance'
import { render, screen } from './helpers'

describe('<Field.Label />', () => {
  describeConformance(
    (props) => h(Field.Label, props),
    () => ({
      refInstanceof: window.HTMLLabelElement,
      testRenderPropWith: 'label',
      wrap: (create) => () => h(Field.Root, null, () => create()),
    }),
  )

  it('should set htmlFor referencing the control automatically', async () => {
    await render(() =>
      h(Field.Root, { 'data-testid': 'field' }, () => [
        h(Field.Control),
        h(Field.Label, { 'data-testid': 'label' }, () => 'Label'),
      ]),
    )

    expect(screen.getByTestId('label')).toHaveAttribute('for', screen.getByRole('textbox').id)
  })

  it('when nativeLabel={false}, clicking focuses the associated control', async () => {
    const { user } = await render(() =>
      h(Field.Root, null, () => [
        h(Field.Control, { 'data-testid': 'control' }),
        h(
          Field.Label,
          { nativeLabel: false, render: h('div'), 'data-testid': 'label' },
          () => 'Label',
        ),
      ]),
    )

    const label = screen.getByTestId('label')
    const control = screen.getByTestId('control')

    expect(label).not.toHaveAttribute('for')

    await user.click(label)
    expect(control).toHaveFocus()
  })

  describe('control selection', () => {
    const Fields = (props: { first?: boolean; second?: boolean }) => {
      const { first = true, second = true } = props
      return h(Field.Root, null, () => [
        first && h(Field.Control, { id: 'a' }),
        second && h(Field.Control, { id: 'b' }),
        h(Field.Label, { 'data-testid': 'label' }, () => 'Label'),
      ])
    }

    it('keeps the selected control id when another control unmounts', async () => {
      const { setProps } = await render(Fields, {} as { first?: boolean; second?: boolean })

      expect(screen.getByTestId('label')).toHaveAttribute('for', 'a')

      await setProps({ second: false })

      expect(screen.getByTestId('label')).toHaveAttribute('for', 'a')
    })

    it('falls over to the remaining control when the selected one unmounts', async () => {
      const { setProps } = await render(Fields, {} as { first?: boolean; second?: boolean })

      expect(screen.getByTestId('label')).toHaveAttribute('for', 'a')

      await setProps({ first: false })

      expect(screen.getByTestId('label')).toHaveAttribute('for', 'b')
    })
  })

  it('reflects the disabled state from Field.Item', async () => {
    await render(() =>
      h(Field.Root, null, () =>
        h(Field.Item, { disabled: true }, () =>
          h(Field.Label, { 'data-testid': 'label' }, () => 'Label'),
        ),
      ),
    )

    expect(screen.getByTestId('label')).toHaveAttribute('data-disabled')
  })

  describe('dev warnings', () => {
    it('does not warn by default', async () => {
      const errorSpy = vi
        .spyOn(console, 'error')
        .mockName('console.error')
        .mockImplementation(() => {})

      await render(() =>
        h(Field.Root, null, () => [h(Field.Control), h(Field.Label, null, () => 'Label')]),
      )

      expect(errorSpy).not.toHaveBeenCalled()
      errorSpy.mockRestore()
    })

    it('does not warn when the render function returns no element', async () => {
      const errorSpy = vi
        .spyOn(console, 'error')
        .mockName('console.error')
        .mockImplementation(() => {})

      const EmptyLabel = defineComponent({ setup: () => () => null })

      await render(() =>
        h(Field.Root, null, () => h(Field.Label, { render: h(EmptyLabel) }, () => 'Label')),
      )

      expect(errorSpy).not.toHaveBeenCalled()
      errorSpy.mockRestore()
    })

    it('errors if nativeLabel=true but ref is not a label', async () => {
      const errorSpy = vi
        .spyOn(console, 'error')
        .mockName('console.error')
        .mockImplementation(() => {})

      try {
        await render(() =>
          h(Field.Root, null, () => [
            h(Field.Control),
            h(Field.Label, { nativeLabel: true, render: h('div') }, () => 'Label'),
          ]),
        )

        expect(errorSpy).toHaveBeenCalledTimes(1)
        expect(errorSpy).toHaveBeenCalledWith(
          expect.stringContaining(
            'Base UI: <Field.Label> expected a <label> element because the `nativeLabel` prop is true. ' +
              'Rendering a non-<label> disables native label association, so `for` will not ' +
              'work. Use a real <label> in the `render` prop, or set `nativeLabel` to `false`.',
          ),
        )
      } finally {
        errorSpy.mockRestore()
      }
    })

    it('errors if nativeLabel=false but ref is a label', async () => {
      const errorSpy = vi
        .spyOn(console, 'error')
        .mockName('console.error')
        .mockImplementation(() => {})

      try {
        await render(() =>
          h(Field.Root, null, () => [
            h(Field.Control),
            h(Field.Label, { nativeLabel: false }, () => 'Label'),
          ]),
        )

        expect(errorSpy).toHaveBeenCalledTimes(1)
        expect(errorSpy).toHaveBeenCalledWith(
          expect.stringContaining(
            'Base UI: <Field.Label> expected a non-<label> element because the `nativeLabel` prop is false. ' +
              'Rendering a <label> assumes native label behavior while Base UI treats it as ' +
              'non-native, which can cause unexpected pointer behavior. Use a non-<label> in the ' +
              '`render` prop, or set `nativeLabel` to `true`.',
          ),
        )
      } finally {
        errorSpy.mockRestore()
      }
    })
  })
})
