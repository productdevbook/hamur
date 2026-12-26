import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Listbox } from '@base-ui/react/listbox'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { createRenderer } from '#test-utils'
import { fireEvent, screen, waitFor } from '@mui/internal-test-utils'

/**
 * The behavior tests of Listbox. Upstream has no Listbox, so this file is the spec: it is written
 * once in the neutral form and runs on every adapter (and on the React mirror).
 */

const FRUITS = ['apple', 'banana', 'cherry', 'date'] as const

function Fruits(props: {
  disabled?: readonly string[]
  rootProps?: Record<string, any>
  children?: any
}) {
  const { disabled = [], rootProps = {} } = props
  return (
    <Listbox.Root aria-label="Fruits" {...rootProps}>
      {FRUITS.map((fruit) => (
        <Listbox.Item key={fruit} value={fruit} disabled={disabled.includes(fruit)}>
          <Listbox.ItemText>{fruit[0].toUpperCase() + fruit.slice(1)}</Listbox.ItemText>
          <Listbox.ItemIndicator data-testid={`indicator-${fruit}`} />
        </Listbox.Item>
      ))}
    </Listbox.Root>
  )
}

function Items(props: { rows: number }) {
  return (
    <Listbox.Root aria-label="Items">
      {Array.from({ length: props.rows }, (_, index) => (
        <Listbox.Item key={index} value={index}>
          {`Item ${index}`}
        </Listbox.Item>
      ))}
      <Listbox.Empty data-testid="empty">Nothing here</Listbox.Empty>
    </Listbox.Root>
  )
}

const ROWS = Array.from({ length: 100 }, (_, index) => ({
  id: index,
  name: `${String.fromCharCode(97 + (index % 26))}${index}`,
}))
const WINDOW = 8

/** The first row of a window that shows `index`, as a scroll position would give it. */
const windowFor = (index: number) => Math.min(Math.max(index - 3, 0), ROWS.length - WINDOW)

/**
 * A list of 100 rows of which only `WINDOW` are mounted. It scrolls the way an app answers
 * `onItemHighlighted` (the window follows the requested index); `first` is where it starts, and
 * a new `first` scrolls it from outside.
 */
function Windowed(props: {
  first: number
  onHighlighted: (row: unknown, details: { index: number }) => void
  rootProps?: Record<string, any>
  before?: boolean
}) {
  const { first, onHighlighted, rootProps = {}, before = false } = props
  const [requested, setRequested] = React.useState<number | null>(null)
  const start = requested ?? first
  const data: typeof ROWS = rootProps.items ?? ROWS
  return (
    <div>
      {before ? <button type="button">Outside</button> : null}
      <Listbox.Root
        aria-label="Rows"
        items={ROWS}
        virtualized
        itemToStringLabel={(row: (typeof ROWS)[number]) => row.name}
        onItemHighlighted={(row: unknown, details: { index: number }) => {
          onHighlighted(row, details)
          setRequested(windowFor(details.index))
        }}
        {...rootProps}
      >
        {data.slice(start, start + WINDOW).map((row, offset) => (
          <Listbox.Item key={row.id} value={row} index={start + offset}>
            {`Row ${row.id}`}
          </Listbox.Item>
        ))}
      </Listbox.Root>
    </div>
  )
}

async function renderWindowed(
  render: (element: any) => Promise<any>,
  rootProps: Record<string, any> = {},
  extra: { before?: boolean } = {},
) {
  const onItemHighlighted = vi.fn()
  const result = await render(
    <Windowed first={0} onHighlighted={onItemHighlighted} rootProps={rootProps} {...extra} />,
  )
  return { ...result, onItemHighlighted }
}

const preventEnter = (event: KeyboardEvent) => {
  if (event.key === 'Enter') {
    event.preventDefault()
  }
}

const getOptions = () => screen.getAllByRole('option')
const getOption = (name: string) => screen.getByRole('option', { name })
const submitted = (form: HTMLFormElement) => Array.from(new FormData(form).entries())
const getSelected = () =>
  getOptions()
    .filter((option) => option.getAttribute('aria-selected') === 'true')
    .map((option) => option.textContent?.toLowerCase().replace(/✔️/g, '') ?? '')

describe('<Listbox />', () => {
  const { render } = createRenderer()

  describe('structure and ARIA', () => {
    it('renders a listbox of options with roving focus instead of aria-activedescendant', async () => {
      await render(<Fruits />)

      const listbox = screen.getByRole('listbox')
      expect(listbox).not.toHaveAttribute('aria-multiselectable')
      expect(listbox).toHaveAttribute('aria-orientation', 'vertical')
      expect(listbox).not.toHaveAttribute('aria-activedescendant')
      expect(listbox).not.toHaveAttribute('aria-disabled')
      expect(listbox).not.toHaveAttribute('aria-readonly')
      expect(listbox).not.toHaveAttribute('aria-required')
      expect(getOptions()).toHaveLength(4)
      getOptions().forEach((option) => {
        expect(option).toHaveAttribute('aria-selected', 'false')
        expect(option).not.toHaveAttribute('aria-disabled')
      })
    })

    it('reflects the root flags in ARIA and data attributes', async () => {
      await render(
        <Fruits rootProps={{ multiple: true, disabled: true, readOnly: true, required: true }} />,
      )

      const listbox = screen.getByRole('listbox')
      expect(listbox).toHaveAttribute('aria-multiselectable', 'true')
      expect(listbox).toHaveAttribute('aria-disabled', 'true')
      expect(listbox).toHaveAttribute('aria-readonly', 'true')
      expect(listbox).toHaveAttribute('aria-required', 'true')
      expect(listbox).toHaveAttribute('data-disabled')
      expect(listbox).toHaveAttribute('data-readonly')
      expect(listbox).toHaveAttribute('data-required')
      expect(listbox).toHaveAttribute('data-multiple')
    })

    it('marks the selected item with aria-selected and data-selected', async () => {
      await render(<Fruits rootProps={{ defaultValue: 'banana' }} />)

      expect(getOption('Banana')).toHaveAttribute('aria-selected', 'true')
      expect(getOption('Banana')).toHaveAttribute('data-selected')
      expect(getOption('Apple')).toHaveAttribute('aria-selected', 'false')
      expect(getOption('Apple')).not.toHaveAttribute('data-selected')
    })

    it('marks a disabled item with aria-disabled and data-disabled', async () => {
      await render(<Fruits disabled={['cherry']} />)

      expect(getOption('Cherry')).toHaveAttribute('aria-disabled', 'true')
      expect(getOption('Cherry')).toHaveAttribute('data-disabled')
      expect(getOption('Apple')).not.toHaveAttribute('data-disabled')
    })

    it('renders the item indicator only for selected items unless keepMounted', async () => {
      await render(
        <Listbox.Root aria-label="Fruits" defaultValue="apple">
          <Listbox.Item value="apple">
            Apple
            <Listbox.ItemIndicator data-testid="a" />
          </Listbox.Item>
          <Listbox.Item value="banana">
            Banana
            <Listbox.ItemIndicator data-testid="b" />
            <Listbox.ItemIndicator keepMounted data-testid="b-kept" />
          </Listbox.Item>
        </Listbox.Root>,
      )

      expect(screen.queryByTestId('a')).not.toBe(null)
      expect(screen.queryByTestId('b')).toBe(null)
      expect(screen.queryByTestId('b-kept')).not.toBe(null)
    })

    it('labels a group with its group label and renders a presentational separator', async () => {
      await render(
        <Listbox.Root aria-label="Food">
          <Listbox.Group data-testid="group">
            <Listbox.GroupLabel data-testid="group-label">Fruit</Listbox.GroupLabel>
            <Listbox.Item value="apple">Apple</Listbox.Item>
          </Listbox.Group>
          <Listbox.Separator data-testid="separator" />
        </Listbox.Root>,
      )

      const group = screen.getByTestId('group')
      expect(group).toHaveAttribute('role', 'group')
      expect(group.getAttribute('aria-labelledby')).toBe(screen.getByTestId('group-label').id)
      expect(screen.getByTestId('separator')).toHaveAttribute('role', 'presentation')
    })

    it('forwards the id prop and lets render replace the element', async () => {
      await render(
        <Listbox.Root id="my-listbox" render={<section />} aria-label="Fruits">
          <Listbox.Item value="a">A</Listbox.Item>
        </Listbox.Root>,
      )

      const listbox = screen.getByRole('listbox')
      expect(listbox.tagName).toBe('SECTION')
      expect(listbox).toHaveAttribute('id', 'my-listbox')
    })
  })

  describe('prop: value / defaultValue', () => {
    it('is uncontrolled with defaultValue and updates on click', async () => {
      const { user } = await render(<Fruits rootProps={{ defaultValue: 'apple' }} />)

      expect(getSelected()).toEqual(['apple'])
      await user.click(getOption('Cherry'))
      expect(getSelected()).toEqual(['cherry'])
    })

    it('keeps a controlled value until the prop changes', async () => {
      const onValueChange = vi.fn()
      const { user, setProps } = await render(
        <Fruits rootProps={{ value: 'apple', onValueChange }} />,
      )

      await user.click(getOption('Banana'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('banana')
      expect(getSelected()).toEqual(['apple'])

      await setProps({ rootProps: { value: 'banana', onValueChange } })
      expect(getSelected()).toEqual(['banana'])
    })

    it('selects nothing by default', async () => {
      await render(<Fruits />)
      expect(getSelected()).toEqual([])
    })

    it('compares object values with isItemEqualToValue', async () => {
      await render(
        <Listbox.Root
          aria-label="Users"
          value={{ id: 2 }}
          isItemEqualToValue={(item: { id: number }, value: { id: number }) => item.id === value.id}
        >
          <Listbox.Item value={{ id: 1 }}>One</Listbox.Item>
          <Listbox.Item value={{ id: 2 }}>Two</Listbox.Item>
        </Listbox.Root>,
      )

      expect(getOption('Two')).toHaveAttribute('aria-selected', 'true')
      expect(getOption('One')).toHaveAttribute('aria-selected', 'false')
    })
  })

  describe('prop: onValueChange', () => {
    it('reports the value and a pointer reason on click', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Fruits rootProps={{ onValueChange }} />)

      await user.click(getOption('Banana'))

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('banana')
      expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
    })

    it('does not update an uncontrolled listbox when the change is canceled', async () => {
      const { user } = await render(
        <Fruits
          rootProps={{
            defaultValue: 'apple',
            onValueChange: (_value: string, details: { cancel(): void }) => details.cancel(),
          }}
        />,
      )

      await user.click(getOption('Banana'))
      expect(getSelected()).toEqual(['apple'])
    })
  })

  describe('single selection', () => {
    it('replaces the selection on click and ignores a click on the selected item', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Fruits rootProps={{ onValueChange }} />)

      await user.click(getOption('Apple'))
      await user.click(getOption('Banana'))
      expect(getSelected()).toEqual(['banana'])
      expect(onValueChange).toHaveBeenCalledTimes(2)

      await user.click(getOption('Banana'))
      expect(getSelected()).toEqual(['banana'])
      expect(onValueChange).toHaveBeenCalledTimes(2)
    })

    it.each([{ key: '{Enter}' }, { key: ' ' }])(
      'selects the focused item on $key',
      async ({ key }) => {
        const onValueChange = vi.fn()
        const { user } = await render(<Fruits rootProps={{ onValueChange }} />)

        await user.tab()
        await user.keyboard('{ArrowDown}')
        expect(getOption('Banana')).toHaveFocus()
        expect(onValueChange).not.toHaveBeenCalled()

        await user.keyboard(key)
        expect(onValueChange).toHaveBeenCalledTimes(1)
        expect(onValueChange.mock.calls[0][0]).toBe('banana')
        expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
        expect(getSelected()).toEqual(['banana'])
      },
    )

    it('does not select when only moving focus with the arrow keys', async () => {
      const { user } = await render(<Fruits rootProps={{ defaultValue: 'apple' }} />)

      await user.tab()
      await user.keyboard('{ArrowDown}{ArrowDown}')
      expect(getOption('Cherry')).toHaveFocus()
      expect(getSelected()).toEqual(['apple'])
    })
  })

  describe('prop: multiple', () => {
    it('toggles items on click and reports arrays', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Fruits rootProps={{ multiple: true, onValueChange }} />)

      await user.click(getOption('Apple'))
      await user.click(getOption('Cherry'))
      expect(getSelected()).toEqual(['apple', 'cherry'])
      expect(onValueChange.mock.calls[1][0]).toEqual(['apple', 'cherry'])

      await user.click(getOption('Apple'))
      expect(getSelected()).toEqual(['cherry'])
      expect(onValueChange.mock.calls[2][0]).toEqual(['cherry'])
    })

    it('toggles the focused item with Space', async () => {
      const { user } = await render(
        <Fruits rootProps={{ multiple: true, defaultValue: ['apple'] }} />,
      )

      await user.tab()
      expect(getOption('Apple')).toHaveFocus()
      await user.keyboard(' ')
      expect(getSelected()).toEqual([])
      await user.keyboard(' ')
      expect(getSelected()).toEqual(['apple'])
    })

    it('toggles the focused item with Enter like Space', async () => {
      const { user } = await render(
        <Fruits rootProps={{ multiple: true, defaultValue: ['apple'] }} />,
      )

      await user.tab()
      await user.keyboard('{ArrowDown}{Enter}')
      expect(getSelected()).toEqual(['apple', 'banana'])
      await user.keyboard('{Enter}')
      expect(getSelected()).toEqual(['apple'])
    })

    it('a key whose default an earlier handler prevented does nothing', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Listbox.Root aria-label="Fruits" multiple onValueChange={onValueChange}>
          <Listbox.Item value="apple" onKeyDown={preventEnter}>
            Apple
          </Listbox.Item>
          <Listbox.Item value="banana">Banana</Listbox.Item>
        </Listbox.Root>,
      )

      await user.tab()
      expect(getOption('Apple')).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(getSelected()).toEqual([])
      expect(onValueChange).not.toHaveBeenCalled()

      await user.keyboard('{ArrowDown}{Enter}')
      expect(getSelected()).toEqual(['banana'])
    })

    it('selects the range from the anchor to the focused item with Shift+Space', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Fruits rootProps={{ multiple: true, onValueChange }} />)

      await user.click(getOption('Apple'))
      await user.keyboard('{ArrowDown}{ArrowDown}')
      expect(getSelected()).toEqual(['apple'])
      await user.keyboard('{Shift>} {/Shift}')
      expect(getSelected()).toEqual(['apple', 'banana', 'cherry'])
      expect(onValueChange).toHaveBeenCalledTimes(2)
      expect(onValueChange.mock.calls[1][1].reason).toBe('keyboard')
    })

    it('selects to the last and first item with Ctrl+Shift+End and Ctrl+Shift+Home', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Fruits rootProps={{ multiple: true, onValueChange }} />)

      await user.click(getOption('Banana'))
      await user.keyboard('{Control>}{Shift>}{End}{/Shift}{/Control}')
      expect(getOption('Date')).toHaveFocus()
      expect(getSelected()).toEqual(['banana', 'cherry', 'date'])
      await user.keyboard('{Control>}{Shift>}{Home}{/Shift}{/Control}')
      expect(getOption('Apple')).toHaveFocus()
      expect(getSelected()).toEqual(['apple', 'banana'])
      // One change per gesture: the click and the two ranges.
      expect(onValueChange).toHaveBeenCalledTimes(3)
    })

    it('does not keep the anchor of a canceled first range', async () => {
      const onValueChange = vi.fn().mockImplementationOnce((_value, details) => details.cancel())
      const { user } = await render(<Fruits rootProps={{ multiple: true, onValueChange }} />)
      await user.tab()
      await user.keyboard('{Shift>}{ArrowDown}{/Shift}')
      expect(getSelected()).toEqual([])
      await user.keyboard('{Shift>}{ArrowDown}{/Shift}')
      expect(getSelected()).toEqual(['banana', 'cherry'])
    })

    it('discards the anchor of a refused controlled press', async () => {
      const onValueChange = vi.fn((_value, details) => {
        if (customElements.get('hamur-listbox')) details.cancel()
      })
      const rootProps = { multiple: true, value: [], onValueChange }
      const { user } = await render(<Fruits rootProps={rootProps} />)
      await user.click(getOption('Apple'))
      await user.keyboard('{Shift>}')
      await user.click(getOption('Cherry'))
      await user.keyboard('{/Shift}')
      expect(onValueChange.mock.calls[1][0]).toEqual(['cherry'])
    })

    it('ignores a composing arrow while an option has focus', async () => {
      const { user } = await render(<Fruits rootProps={{ multiple: true }} />)
      await user.click(getOption('Apple'))
      await fireEvent.keyDown(getOption('Apple'), { key: 'ArrowDown', isComposing: true })
      expect(getOption('Apple')).toHaveFocus()
    })

    it('selects the range with Shift+click and toggles with Ctrl+click', async () => {
      const { user } = await render(<Fruits rootProps={{ multiple: true }} />)

      await user.click(getOption('Apple'))
      await user.keyboard('{Shift>}')
      await user.click(getOption('Cherry'))
      await user.keyboard('{/Shift}')
      expect(getSelected()).toEqual(['apple', 'banana', 'cherry'])

      await user.keyboard('{Control>}')
      await user.click(getOption('Banana'))
      await user.keyboard('{/Control}')
      expect(getSelected()).toEqual(['apple', 'cherry'])
    })

    it('extends the selection with Shift+ArrowDown and shrinks it with Shift+ArrowUp', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Fruits rootProps={{ multiple: true, defaultValue: ['apple'], onValueChange }} />,
      )

      await user.tab()
      await user.keyboard('{Shift>}{ArrowDown}{ArrowDown}{/Shift}')
      expect(getOption('Cherry')).toHaveFocus()
      expect(getSelected()).toEqual(['apple', 'banana', 'cherry'])
      expect(onValueChange.mock.calls.at(-1)[1].reason).toBe('keyboard')

      await user.keyboard('{Shift>}{ArrowUp}{/Shift}')
      expect(getOption('Banana')).toHaveFocus()
      expect(getSelected()).toEqual(['apple', 'banana'])
    })

    it('extends to the first and last item with Shift+Home and Shift+End', async () => {
      const { user } = await render(<Fruits rootProps={{ multiple: true }} />)

      await user.click(getOption('Banana'))
      await user.keyboard('{Shift>}{End}{/Shift}')
      expect(getSelected()).toEqual(['banana', 'cherry', 'date'])
      await user.keyboard('{Shift>}{Home}{/Shift}')
      expect(getSelected()).toEqual(['apple', 'banana'])
    })

    it('does not select a disabled item in a Shift range', async () => {
      const { user } = await render(<Fruits disabled={['banana']} rootProps={{ multiple: true }} />)

      await user.click(getOption('Apple'))
      await user.keyboard('{Shift>}{ArrowDown}{/Shift}')
      expect(getOption('Cherry')).toHaveFocus()
      expect(getSelected()).toEqual(['apple', 'cherry'])
    })

    it.each([{ modifier: 'Control' }, { modifier: 'Meta' }])(
      'selects every enabled item with $modifier+A',
      async ({ modifier }) => {
        const onValueChange = vi.fn()
        const { user } = await render(
          <Fruits
            disabled={['banana']}
            rootProps={{ multiple: true, defaultValue: ['banana'], onValueChange }}
          />,
        )

        await user.tab()
        await user.keyboard(`{${modifier}>}a{/${modifier}}`)
        expect(getSelected()).toEqual(['apple', 'banana', 'cherry', 'date'])
        expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
      },
    )

    it('clears the enabled items with Ctrl+A when all of them are selected already', async () => {
      const { user } = await render(
        <Fruits
          disabled={['banana']}
          rootProps={{ multiple: true, defaultValue: ['apple', 'banana', 'cherry', 'date'] }}
        />,
      )

      await user.tab()
      await user.keyboard('{Control>}a{/Control}')
      expect(getSelected()).toEqual(['banana'])
    })

    it('does not deselect the last item with disallowEmptySelection', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Fruits
          rootProps={{
            multiple: true,
            disallowEmptySelection: true,
            defaultValue: ['apple', 'banana'],
            onValueChange,
          }}
        />,
      )

      await user.click(getOption('Apple'))
      expect(getSelected()).toEqual(['banana'])
      await user.click(getOption('Banana'))
      expect(getSelected()).toEqual(['banana'])
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('does not clear everything with Ctrl+A when disallowEmptySelection', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Fruits
          rootProps={{
            multiple: true,
            disallowEmptySelection: true,
            defaultValue: ['apple', 'banana', 'cherry', 'date'],
            onValueChange,
          }}
        />,
      )

      await user.tab()
      await user.keyboard('{Control>}a{/Control}')
      expect(getSelected()).toEqual(['apple', 'banana', 'cherry', 'date'])
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('ends the range at Select All, so Shift+click afterwards toggles', async () => {
      const { user } = await render(<Fruits rootProps={{ multiple: true }} />)

      await user.click(getOption('Apple'))
      await user.keyboard('{Control>}a{/Control}')
      expect(getSelected()).toEqual(['apple', 'banana', 'cherry', 'date'])
      await user.keyboard('{Shift>}')
      await user.click(getOption('Cherry'))
      await user.keyboard('{/Shift}')
      expect(getSelected()).toEqual(['apple', 'banana', 'date'])
    })

    it('does not select all in a single listbox', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Fruits rootProps={{ onValueChange }} />)

      await user.tab()
      await user.keyboard('{Control>}a{/Control}')
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('keyboard navigation', () => {
    it('moves focus with ArrowDown, ArrowUp, Home and End', async () => {
      const { user } = await render(<Fruits />)

      await user.tab()
      expect(getOption('Apple')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(getOption('Banana')).toHaveFocus()
      await user.keyboard('{End}')
      expect(getOption('Date')).toHaveFocus()
      await user.keyboard('{ArrowUp}')
      expect(getOption('Cherry')).toHaveFocus()
      await user.keyboard('{Home}')
      expect(getOption('Apple')).toHaveFocus()
    })

    it('moves ten items with PageDown and PageUp, clamps at the ends and does not select', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Listbox.Root aria-label="Numbers" onValueChange={onValueChange}>
          {Array.from({ length: 25 }, (_, index) => (
            <Listbox.Item key={index} value={index}>
              {`Item ${index}`}
            </Listbox.Item>
          ))}
        </Listbox.Root>,
      )

      await user.tab()
      await user.keyboard('{PageDown}')
      expect(getOption('Item 10')).toHaveFocus()
      await user.keyboard('{PageDown}{PageDown}')
      expect(getOption('Item 24')).toHaveFocus()
      await user.keyboard('{PageUp}')
      expect(getOption('Item 14')).toHaveFocus()
      await user.keyboard('{PageUp}{PageUp}')
      expect(getOption('Item 0')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('ignores the horizontal arrow keys when vertical', async () => {
      const { user } = await render(<Fruits />)

      await user.tab()
      await user.keyboard('{ArrowRight}')
      expect(getOption('Apple')).toHaveFocus()
    })

    it('loops focus by default and stops at the ends with loopFocus={false}', async () => {
      const { user, unmount } = await render(<Fruits />)

      await user.tab()
      await user.keyboard('{ArrowUp}')
      expect(getOption('Date')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(getOption('Apple')).toHaveFocus()
      unmount()

      const second = await render(<Fruits rootProps={{ loopFocus: false }} />)
      await second.user.tab()
      await second.user.keyboard('{ArrowUp}')
      expect(getOption('Apple')).toHaveFocus()
      await second.user.keyboard('{End}{ArrowDown}')
      expect(getOption('Date')).toHaveFocus()
    })

    it('skips disabled items', async () => {
      const { user } = await render(<Fruits disabled={['banana', 'cherry']} />)

      await user.tab()
      await user.keyboard('{ArrowDown}')
      expect(getOption('Date')).toHaveFocus()
      await user.keyboard('{ArrowUp}')
      expect(getOption('Apple')).toHaveFocus()
    })

    it('reports a horizontal orientation and navigates with ArrowRight and ArrowLeft', async () => {
      const { user } = await render(<Fruits rootProps={{ orientation: 'horizontal' }} />)

      expect(screen.getByRole('listbox')).toHaveAttribute('aria-orientation', 'horizontal')
      expect(screen.getByRole('listbox')).toHaveAttribute('data-orientation', 'horizontal')
      await user.tab()
      await user.keyboard('{ArrowDown}')
      expect(getOption('Apple')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(getOption('Banana')).toHaveFocus()
      await user.keyboard('{ArrowLeft}{ArrowLeft}')
      expect(getOption('Date')).toHaveFocus()
    })

    it('swaps the horizontal arrow keys in a right-to-left direction', async () => {
      const { user } = await render(
        <DirectionProvider direction="rtl">
          <Fruits rootProps={{ orientation: 'horizontal' }} />
        </DirectionProvider>,
      )

      await user.tab()
      await user.keyboard('{ArrowLeft}')
      expect(getOption('Banana')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(getOption('Apple')).toHaveFocus()
    })

    it('extends a range with the direction-aware arrows when horizontal and right-to-left', async () => {
      const { user } = await render(
        <DirectionProvider direction="rtl">
          <Fruits rootProps={{ orientation: 'horizontal', multiple: true }} />
        </DirectionProvider>,
      )

      await user.click(getOption('Apple'))
      await user.keyboard('{Shift>}{ArrowLeft}{/Shift}')
      expect(getOption('Banana')).toHaveFocus()
      expect(getSelected()).toEqual(['apple', 'banana'])
    })

    it('puts the tab stop on the selected item, else the first enabled one', async () => {
      const { unmount } = await render(<Fruits rootProps={{ defaultValue: 'cherry' }} />)
      expect(getOption('Apple')).toHaveAttribute('tabindex', '-1')
      unmount()

      await render(<Fruits disabled={['apple']} />)
      expect(getOption('Banana')).toHaveAttribute('tabindex', '0')
      expect(getOption('Apple')).toHaveAttribute('tabindex', '-1')
    })

    it('marks the focused item with data-highlighted', async () => {
      const { user } = await render(<Fruits />)

      expect(getOption('Apple')).not.toHaveAttribute('data-highlighted')
      await user.tab()
      expect(getOption('Apple')).toHaveAttribute('data-highlighted')
      await user.keyboard('{ArrowDown}')
      expect(getOption('Apple')).not.toHaveAttribute('data-highlighted')
      expect(getOption('Banana')).toHaveAttribute('data-highlighted')
    })
  })

  describe('highlight', () => {
    it('reports the focused item with onHighlightChange and null when focus leaves', async () => {
      const onHighlightChange = vi.fn()
      const { user } = await render(
        <div>
          <Fruits rootProps={{ onHighlightChange }} />
          <button type="button">after</button>
        </div>,
      )

      await user.tab()
      expect(onHighlightChange).toHaveBeenLastCalledWith('apple')
      await user.keyboard('{ArrowDown}')
      expect(onHighlightChange).toHaveBeenLastCalledWith('banana')
      await user.tab()
      expect(onHighlightChange).toHaveBeenLastCalledWith(null)
    })

    it('moves focus to highlightedValue while focus is inside the listbox', async () => {
      const { user, setProps } = await render(<Fruits rootProps={{ highlightedValue: 'apple' }} />)

      // Focus is outside: the prop never takes it.
      await setProps({ rootProps: { highlightedValue: 'cherry' } })
      expect(getOption('Cherry')).not.toHaveFocus()

      await user.tab()
      await setProps({ rootProps: { highlightedValue: 'date' } })
      expect(getOption('Date')).toHaveFocus()
      expect(getOption('Date')).toHaveAttribute('data-highlighted')
    })

    it('does not move focus to a disabled highlightedValue', async () => {
      const { user, setProps } = await render(
        <Fruits disabled={['cherry']} rootProps={{ highlightedValue: 'apple' }} />,
      )

      await user.tab()
      await setProps({ rootProps: { highlightedValue: 'cherry' } })
      expect(getOption('Apple')).toHaveFocus()
    })

    it('does not move focus into the listbox on mount', async () => {
      await render(<Fruits rootProps={{ defaultValue: 'banana' }} />)
      expect(document.activeElement).toBe(document.body)
    })
  })

  describe('empty state', () => {
    it('marks the root and renders Listbox.Empty when there are no items', async () => {
      await render(
        <Listbox.Root aria-label="None">
          <Listbox.Empty data-testid="empty">Nothing here</Listbox.Empty>
        </Listbox.Root>,
      )

      expect(screen.getByRole('listbox')).toHaveAttribute('data-empty')
      expect(screen.getByTestId('empty').textContent).toBe('Nothing here')
      expect(screen.getByTestId('empty')).not.toHaveAttribute('role')
    })

    it('renders neither the attribute nor Listbox.Empty when there are items', async () => {
      await render(
        <Listbox.Root aria-label="Some">
          <Listbox.Item value="a">A</Listbox.Item>
          <Listbox.Empty data-testid="empty">Nothing here</Listbox.Empty>
        </Listbox.Root>,
      )

      expect(screen.getByRole('listbox')).not.toHaveAttribute('data-empty')
      expect(screen.queryByTestId('empty')).toBe(null)
    })

    it('follows the items as they come and go', async () => {
      const { setProps } = await render(<Items rows={0} />)
      expect(screen.getByRole('listbox')).toHaveAttribute('data-empty')

      await setProps({ rows: 2 })
      expect(screen.getByRole('listbox')).not.toHaveAttribute('data-empty')
      expect(screen.queryByTestId('empty')).toBe(null)

      await setProps({ rows: 0 })
      expect(screen.getByRole('listbox')).toHaveAttribute('data-empty')
      expect(screen.getByTestId('empty')).not.toBe(null)
    })
  })

  describe('virtualized lists', () => {
    it('restores focus by value after sorting offscreen rows', async () => {
      const { user, setProps } = await render(<Windowed first={0} onHighlighted={vi.fn()} />)
      await user.tab()
      expect(getOption('Row 0')).toHaveFocus()
      await setProps({ first: 40 })
      const data = [ROWS[1], ROWS[0], ...ROWS.slice(2)]
      await setProps({ first: 0, rootProps: { items: data } })
      await waitFor(() => expect(getOption('Row 0')).toHaveFocus())
    })

    it('sets aria-posinset and aria-setsize from index and count', async () => {
      await render(
        <Listbox.Root aria-label="Rows">
          <Listbox.Item value="a" index={41} count={500}>
            Row 42
          </Listbox.Item>
          <Listbox.Item value="b">Plain</Listbox.Item>
        </Listbox.Root>,
      )

      expect(getOption('Row 42')).toHaveAttribute('aria-posinset', '42')
      expect(getOption('Row 42')).toHaveAttribute('aria-setsize', '500')
      expect(getOption('Plain')).not.toHaveAttribute('aria-posinset')
      expect(getOption('Plain')).not.toHaveAttribute('aria-setsize')
    })

    it('takes aria-setsize from items and the position from the index or the value', async () => {
      await render(
        <Listbox.Root aria-label="Rows" items={ROWS} virtualized>
          <Listbox.Item value={ROWS[40]} index={40}>
            By index
          </Listbox.Item>
          <Listbox.Item value={ROWS[7]}>By value</Listbox.Item>
        </Listbox.Root>,
      )

      expect(getOption('By index')).toHaveAttribute('aria-posinset', '41')
      expect(getOption('By index')).toHaveAttribute('aria-setsize', '100')
      expect(getOption('By value')).toHaveAttribute('aria-posinset', '8')
      expect(getOption('By value')).toHaveAttribute('aria-setsize', '100')
    })

    it('marks the root empty when items is empty', async () => {
      await render(<Listbox.Root aria-label="Rows" items={[]} virtualized />)

      expect(screen.getByRole('listbox')).toHaveAttribute('data-empty')
    })

    describe('Home and End', () => {
      it('ask the app to scroll to the first and last item and focus them once they mount', async () => {
        const { user, onItemHighlighted } = await renderWindowed(render)

        await user.tab()
        expect(getOption('Row 0')).toHaveFocus()
        expect(screen.queryByRole('option', { name: 'Row 99' })).toBe(null)

        await user.keyboard('{End}')
        expect(onItemHighlighted).toHaveBeenCalledTimes(1)
        expect(onItemHighlighted.mock.calls[0][0]).toBe(ROWS[99])
        expect(onItemHighlighted.mock.calls[0][1]).toMatchObject({ index: 99, reason: 'keyboard' })
        expect(getOption('Row 99')).toHaveFocus()
        expect(getOption('Row 99')).toHaveAttribute('aria-posinset', '100')
        expect(screen.queryByRole('option', { name: 'Row 0' })).toBe(null)

        await user.keyboard('{Home}')
        expect(onItemHighlighted).toHaveBeenCalledTimes(2)
        expect(onItemHighlighted.mock.calls[1][1]).toMatchObject({ index: 0 })
        expect(getOption('Row 0')).toHaveFocus()
      })

      it('only reach the mounted rows without virtualized', async () => {
        const { user, onItemHighlighted } = await renderWindowed(render, { virtualized: false })

        await user.tab()
        await user.keyboard('{End}')
        expect(getOption(`Row ${WINDOW - 1}`)).toHaveFocus()
        expect(onItemHighlighted).not.toHaveBeenCalled()
      })

      it('skip items that isItemDisabled reports as disabled', async () => {
        const { user } = await renderWindowed(render, {
          isItemDisabled: (row: (typeof ROWS)[number]) => row.id === 99,
        })

        await user.tab()
        await user.keyboard('{End}')
        expect(getOption('Row 98')).toHaveFocus()
      })
    })

    describe('PageUp and PageDown', () => {
      it('move ten items past the edge of the mounted window', async () => {
        const { user, onItemHighlighted } = await renderWindowed(render)

        await user.tab()
        await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}')
        expect(getOption('Row 5')).toHaveFocus()
        expect(screen.queryByRole('option', { name: 'Row 15' })).toBe(null)

        await user.keyboard('{PageDown}')
        expect(onItemHighlighted).toHaveBeenLastCalledWith(
          ROWS[15],
          expect.objectContaining({ index: 15 }),
        )
        expect(getOption('Row 15')).toHaveFocus()

        await user.keyboard('{PageUp}')
        expect(getOption('Row 5')).toHaveFocus()
      })
    })

    describe('prop: loopFocus', () => {
      it('loops from the last item to the first and back, across unmounted items', async () => {
        const { user } = await renderWindowed(render)

        await user.tab()
        await user.keyboard('{ArrowUp}')
        expect(getOption('Row 99')).toHaveFocus()
        await user.keyboard('{ArrowDown}')
        expect(getOption('Row 0')).toHaveFocus()
      })

      it('stops at the first and last item when false', async () => {
        const { user } = await renderWindowed(render, { loopFocus: false })

        await user.tab()
        await user.keyboard('{ArrowUp}')
        expect(getOption('Row 0')).toHaveFocus()
        await user.keyboard('{End}')
        expect(getOption('Row 99')).toHaveFocus()
        await user.keyboard('{ArrowDown}')
        expect(getOption('Row 99')).toHaveFocus()
      })
    })

    describe('typeahead', () => {
      it('moves focus to a matching item that is not mounted', async () => {
        const { user, onItemHighlighted } = await renderWindowed(render)

        await user.tab()
        expect(screen.queryByRole('option', { name: 'Row 25' })).toBe(null)
        await user.keyboard('z')
        expect(onItemHighlighted).toHaveBeenLastCalledWith(
          ROWS[25],
          expect.objectContaining({ index: 25 }),
        )
        expect(getOption('Row 25')).toHaveFocus()
        await user.keyboard('{Escape}')
      })
    })

    describe('multiple', () => {
      it('starts a new range at focus when the data loses its anchor', async () => {
        const onValueChange = vi.fn()
        const rootProps = { multiple: true, onValueChange }
        const { user, setProps } = await renderWindowed(render, rootProps)
        await user.tab()
        await user.keyboard('{End}  {Home}')
        expect(onValueChange.mock.lastCall?.[0]).toEqual([])
        expect(getOption('Row 0')).toHaveFocus()
        await setProps({ rootProps: { ...rootProps, items: ROWS.slice(0, WINDOW) } })
        await user.keyboard('{Shift>}{ArrowDown}{/Shift}')
        expect(onValueChange.mock.lastCall?.[0]).toEqual(ROWS.slice(0, 2))
      })

      it('selects every item from the anchor to the end with Shift+End, mounted or not', async () => {
        const onValueChange = vi.fn()
        const { user } = await renderWindowed(render, { multiple: true, onValueChange })

        await user.tab()
        await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}')
        expect(getOption('Row 3')).toHaveFocus()

        await user.keyboard('{Shift>}{End}{/Shift}')
        expect(getOption('Row 99')).toHaveFocus()
        expect(onValueChange).toHaveBeenCalledTimes(1)
        expect(onValueChange.mock.calls[0][0]).toEqual(ROWS.slice(3))

        // The anchor row is unmounted by now; the range still starts from it.
        expect(screen.queryByRole('option', { name: 'Row 3' })).toBe(null)
        await user.keyboard('{Shift>}{Home}{/Shift}')
        expect(onValueChange).toHaveBeenCalledTimes(2)
        expect(onValueChange.mock.calls[1][0]).toEqual(ROWS.slice(0, 4))
      })

      it('selects all items with Ctrl+A and clears them when all are selected', async () => {
        const onValueChange = vi.fn()
        const { user } = await renderWindowed(render, { multiple: true, onValueChange })

        await user.tab()
        await user.keyboard('{Control>}a{/Control}')
        expect(onValueChange).toHaveBeenCalledTimes(1)
        expect(onValueChange.mock.calls[0][0]).toEqual(ROWS)
        expect(onValueChange.mock.calls[0][0]).toHaveLength(100)
      })

      it('marks mounted options disabled by isItemDisabled', async () => {
        await renderWindowed(render, {
          multiple: true,
          isItemDisabled: (row: (typeof ROWS)[number]) => row.id === 1,
        })
        expect(getOption('Row 1')).toHaveAttribute('aria-disabled', 'true')
        expect(getOption('Row 1')).toHaveAttribute('data-disabled')
        expect(getOption('Row 0')).not.toHaveAttribute('aria-disabled')
      })

      it('leaves items out that isItemDisabled reports as disabled', async () => {
        const onValueChange = vi.fn()
        const { user } = await renderWindowed(render, {
          multiple: true,
          onValueChange,
          isItemDisabled: (row: (typeof ROWS)[number]) => row.id % 10 === 0,
        })

        await user.tab()
        await user.keyboard('{Control>}a{/Control}')
        expect(onValueChange.mock.calls[0][0]).toHaveLength(90)
      })
    })

    describe('focus after a row unmounts', () => {
      it('returns to the row when it mounts again', async () => {
        const { user, setProps } = await renderWindowed(render)

        await user.tab()
        await user.keyboard('{ArrowDown}{ArrowDown}')
        expect(getOption('Row 2')).toHaveFocus()

        await setProps({ first: 50 })
        expect(screen.queryByRole('option', { name: 'Row 2' })).toBe(null)
        expect(document.body).toHaveFocus()

        await setProps({ first: 0 })
        await waitFor(() => expect(getOption('Row 2')).toHaveFocus())
      })

      it('does not take focus back once it moved elsewhere', async () => {
        const { user, setProps } = await renderWindowed(render, {}, { before: true })

        await user.tab()
        await user.tab()
        expect(getOption('Row 0')).toHaveFocus()
        await setProps({ first: 50 })
        expect(document.body).toHaveFocus()

        await user.click(screen.getByRole('button', { name: 'Outside' }))
        await setProps({ first: 0 })
        // Long enough for a focus that was wrongly queued to have run.
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 50)
        })
        expect(getOption('Row 0')).not.toHaveFocus()
        expect(screen.getByRole('button', { name: 'Outside' })).toHaveFocus()
      })
    })
  })

  describe('accessible name', () => {
    it('warns in development when the listbox has no accessible name', async () => {
      await expect(async () => {
        await render(
          <Listbox.Root>
            <Listbox.Item value="a">A</Listbox.Item>
          </Listbox.Root>,
        )
        await new Promise((resolve) => {
          setTimeout(resolve, 20)
        })
      }).toWarnDev('Base UI: A Listbox has no accessible name.')
    })
  })

  describe('typeahead', () => {
    it('moves focus to the item whose text starts with the typed characters', async () => {
      const { user } = await render(<Fruits />)

      await user.tab()
      await user.keyboard('d')
      expect(getOption('Date')).toHaveFocus()
      await user.keyboard('{Escape}')
    })

    it('matches several characters typed in a row', async () => {
      const { user } = await render(
        <Listbox.Root aria-label="Letters">
          <Listbox.Item value="ba">Bar</Listbox.Item>
          <Listbox.Item value="bz">Baz</Listbox.Item>
          <Listbox.Item value="c">Car</Listbox.Item>
        </Listbox.Root>,
      )

      await user.tab()
      await user.keyboard('baz')
      expect(getOption('Baz')).toHaveFocus()
    })

    it('does not select the item it moves to', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Fruits rootProps={{ onValueChange }} />)

      await user.tab()
      await user.keyboard('c')
      expect(getOption('Cherry')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('matches the label prop instead of the text content', async () => {
      const { user } = await render(
        <Listbox.Root aria-label="Fruits">
          <Listbox.Item value="a" label="zebra">
            Apple
          </Listbox.Item>
          <Listbox.Item value="b">Banana</Listbox.Item>
        </Listbox.Root>,
      )

      await user.tab()
      await user.keyboard('{ArrowDown}z')
      expect(getOption('Apple')).toHaveFocus()
    })

    it('does not match the text content of an item that has a label', async () => {
      const { user } = await render(
        <Listbox.Root aria-label="Fruits">
          <Listbox.Item value="a" label="zebra">
            Apple
          </Listbox.Item>
          <Listbox.Item value="b">Banana</Listbox.Item>
          <Listbox.Item value="c">Avocado</Listbox.Item>
        </Listbox.Root>,
      )

      await user.tab()
      await user.keyboard('a')
      expect(getOption('Avocado')).toHaveFocus()
    })

    it('cycles through the items that share the first letter', async () => {
      const { user } = await render(
        <Listbox.Root aria-label="Fruits">
          <Listbox.Item value="1">Apple</Listbox.Item>
          <Listbox.Item value="2">Avocado</Listbox.Item>
          <Listbox.Item value="3">Apricot</Listbox.Item>
          <Listbox.Item value="4">Banana</Listbox.Item>
        </Listbox.Root>,
      )

      await user.tab()
      await user.keyboard('a')
      expect(getOption('Avocado')).toHaveFocus()
      await user.keyboard('a')
      expect(getOption('Apricot')).toHaveFocus()
      await user.keyboard('a')
      expect(getOption('Apple')).toHaveFocus()
    })

    it('skips disabled items', async () => {
      const { user } = await render(<Fruits disabled={['date']} />)

      await user.tab()
      await user.keyboard('d')
      expect(getOption('Apple')).toHaveFocus()
    })

    it('treats Space as part of the typed text while typing', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Listbox.Root aria-label="Names" onValueChange={onValueChange}>
          <Listbox.Item value="a">Apple</Listbox.Item>
          <Listbox.Item value="ps">Pine apple</Listbox.Item>
          <Listbox.Item value="p">Pear</Listbox.Item>
        </Listbox.Root>,
      )

      await user.tab()
      await user.keyboard('pine a')
      expect(getOption('Pine apple')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('disabled and readOnly', () => {
    it('ignores clicks and keyboard selection on a disabled item', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Fruits disabled={['banana']} rootProps={{ onValueChange }} />)

      await user.click(getOption('Banana'))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(getSelected()).toEqual([])
    })

    it('does not select a disabled item with Select All', async () => {
      const { user } = await render(<Fruits disabled={['banana']} rootProps={{ multiple: true }} />)

      await user.tab()
      await user.keyboard('{Control>}a{/Control}')
      expect(getSelected()).toEqual(['apple', 'cherry', 'date'])
    })

    it('ignores every interaction and removes the tab stops when disabled', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Fruits rootProps={{ disabled: true, onValueChange }} />)

      getOptions().forEach((option) => {
        expect(option).toHaveAttribute('tabindex', '-1')
        expect(option).toHaveAttribute('aria-disabled', 'true')
      })
      await user.click(getOption('Banana'))
      await user.keyboard(' ')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('does not change the value when readOnly but still moves focus', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Fruits rootProps={{ readOnly: true, defaultValue: 'apple', onValueChange }} />,
      )

      await user.click(getOption('Cherry'))
      await user.keyboard('{Enter}')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(getSelected()).toEqual(['apple'])

      await user.keyboard('{ArrowDown}')
      expect(getOption('Date')).toHaveFocus()
    })

    it('does not change a multiple value when readOnly', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Fruits rootProps={{ readOnly: true, multiple: true, onValueChange }} />,
      )

      await user.click(getOption('Apple'))
      await user.keyboard('{Shift>}{ArrowDown}{/Shift}{Control>}a{/Control}')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(getOption('Banana')).toHaveFocus()
    })
  })

  describe('forms', () => {
    it('submits the single value under the name', async () => {
      await render(
        <form data-testid="form">
          <Fruits rootProps={{ name: 'fruit', defaultValue: 'cherry' }} />
        </form>,
      )

      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([
        ['fruit', 'cherry'],
      ])
    })

    it('submits the new value after a click', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Fruits rootProps={{ name: 'fruit' }} />
        </form>,
      )

      await user.click(getOption('Date'))
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([['fruit', 'date']])
    })

    it('submits one entry per selected value when multiple', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Fruits rootProps={{ name: 'fruit', multiple: true, defaultValue: ['apple', 'date'] }} />
        </form>,
      )

      await user.click(getOption('Banana'))
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([
        ['fruit', 'apple'],
        ['fruit', 'date'],
        ['fruit', 'banana'],
      ])
    })

    it('submits nothing without a name', async () => {
      await render(
        <form data-testid="form">
          <Fruits rootProps={{ defaultValue: 'apple' }} />
        </form>,
      )

      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([])
    })

    it('does not submit when disabled', async () => {
      await render(
        <form data-testid="form">
          <Fruits rootProps={{ name: 'fruit', defaultValue: 'apple', disabled: true }} />
        </form>,
      )

      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([])
    })

    it('serializes object values with itemToStringValue', async () => {
      await render(
        <form data-testid="form">
          <Listbox.Root
            aria-label="Users"
            name="user"
            defaultValue={{ id: 2 }}
            isItemEqualToValue={(a: { id: number }, b: { id: number }) => a.id === b.id}
            itemToStringValue={(item: { id: number }) => String(item.id)}
          >
            <Listbox.Item value={{ id: 1 }}>One</Listbox.Item>
            <Listbox.Item value={{ id: 2 }}>Two</Listbox.Item>
          </Listbox.Root>
        </form>,
      )

      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([['user', '2']])
    })
  })

  describe('Field integration', () => {
    it('is labelled by Field.Label and takes the Field name', async () => {
      await render(
        <form data-testid="form">
          <Field.Root name="fruit">
            <Field.Label data-testid="label">Fruit</Field.Label>
            <Fruits rootProps={{ defaultValue: 'banana', 'aria-label': undefined }} />
          </Field.Root>
        </form>,
      )

      const listbox = screen.getByRole('listbox')
      expect(listbox.getAttribute('aria-labelledby')).toBe(screen.getByTestId('label').id)
      expect(Array.from(new FormData(screen.getByTestId('form') as HTMLFormElement))).toEqual([
        ['fruit', 'banana'],
      ])
    })

    it('is disabled by a disabled Field', async () => {
      await render(
        <Field.Root disabled>
          <Fruits />
        </Field.Root>,
      )

      expect(screen.getByRole('listbox')).toHaveAttribute('aria-disabled', 'true')
    })

    it('shows the Field state as data attributes: touched and dirty after use, filled with a value', async () => {
      const { user } = await render(
        <div>
          <Field.Root name="fruit" data-testid="field">
            <Fruits />
          </Field.Root>
          <button type="button">after</button>
        </div>,
      )

      const field = screen.getByTestId('field')
      expect(field).not.toHaveAttribute('data-filled')
      expect(field).not.toHaveAttribute('data-dirty')

      await user.click(getOption('Apple'))
      expect(field).toHaveAttribute('data-filled')
      expect(field).toHaveAttribute('data-dirty')
      expect(field).toHaveAttribute('data-focused')

      await user.click(screen.getByText('after'))
      expect(field).toHaveAttribute('data-touched')
      expect(field).not.toHaveAttribute('data-focused')
    })

    it('reports a required Field without a value as invalid on submit and clears it once chosen', async () => {
      const onFormSubmit = vi.fn()
      const { user } = await render(
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="fruit" data-testid="field">
            <Fruits rootProps={{ required: true }} />
            <Field.Error match="valueMissing" data-testid="error">
              Choose a fruit
            </Field.Error>
          </Field.Root>
          <button type="submit">submit</button>
        </Form>,
      )

      expect(screen.queryByTestId('error')).toBe(null)
      await user.click(screen.getByText('submit'))
      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
      expect(screen.getByTestId('error')).not.toBe(null)
      expect(onFormSubmit).not.toHaveBeenCalled()

      await user.click(getOption('Banana'))
      await user.click(screen.getByText('submit'))
      expect(screen.getByTestId('field')).not.toHaveAttribute('data-invalid')
      expect(screen.queryByTestId('error')).toBe(null)
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
    })

    it('shows a Form error given for the name', async () => {
      await render(
        <Form errors={{ fruit: 'Sold out' }}>
          <Field.Root name="fruit" data-testid="field">
            <Fruits />
            <Field.Error data-testid="error" />
          </Field.Root>
        </Form>,
      )

      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
      expect(screen.getByTestId('error').textContent).toBe('Sold out')
      expect(screen.getByRole('listbox')).toHaveAttribute('aria-invalid', 'true')
    })
  })
})
