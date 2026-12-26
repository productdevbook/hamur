import { composingKey } from '../neutral/composingKey'
import { describe, expect, it, vi } from 'vitest'
import { TreeSelect } from '@base-ui/react/tree-select'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { Dialog } from '@base-ui/react/dialog'
import { createRenderer } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'

/**
 * The behavior tests of TreeSelect. Upstream has no tree select, so this file is the spec
 * (`docs/design/log/tree.md`, on top of section 5.10 of `tree-research.md`): it is written once in
 * the neutral form and runs on every adapter and on the React mirror. The tree inside the popup is
 * Tree's (`src/tree/Tree.test.tsx` covers its keyboard, cascade and loading); this file covers the
 * shell: the trigger, opening and closing, focus, the Input, the filter, the value text and forms.
 */

const NAMES: Record<string, string> = {
  docs: 'Docs',
  intro: 'Intro.md',
  api: 'API',
  'api-tree': 'Tree.md',
  'api-select': 'Select.md',
  reports: 'Reports',
  q3: 'Q3 summary.pdf',
  q4: 'Q4 summary.pdf',
  readme: 'Readme.md',
}

const CHILDREN: Record<string, readonly string[]> = {
  docs: ['intro', 'api'],
  api: ['api-tree', 'api-select'],
  reports: ['q3', 'q4'],
}

const ROOTS = ['docs', 'reports', 'readme'] as const

/** The whole tree as data, so the value text is known while the popup is closed. */
const DATA = {
  items: ROOTS,
  getItemChildren: (value: string) => CHILDREN[value],
  itemToStringLabel: (value: string) => NAMES[value],
}

interface NodeOptions {
  itemProps?: Record<string, Record<string, any>>
  disabled?: readonly string[]
}

function renderNodes(values: readonly string[], options: NodeOptions = {}): any[] {
  return values.map((value) => (
    <TreeSelect.Item
      key={value}
      value={value}
      disabled={options.disabled?.includes(value) ? true : undefined}
      data-testid={`item-${value}`}
      {...options.itemProps?.[value]}
    >
      <TreeSelect.ItemContent data-testid={`content-${value}`}>
        <TreeSelect.ItemToggle data-testid={`toggle-${value}`} />
        <TreeSelect.ItemIndicator keepMounted data-testid={`indicator-${value}`} />
        <TreeSelect.ItemText>{NAMES[value]}</TreeSelect.ItemText>
      </TreeSelect.ItemContent>
      {CHILDREN[value] ? (
        <TreeSelect.Group data-testid={`group-${value}`}>
          {renderNodes(CHILDREN[value], options)}
        </TreeSelect.Group>
      ) : null}
    </TreeSelect.Item>
  ))
}

function Picker(props: {
  rootProps?: Record<string, any>
  options?: NodeOptions
  input?: boolean
  inputProps?: Record<string, any>
  clear?: boolean
  valueProps?: Record<string, any>
  statusChildren?: any
}) {
  const {
    rootProps = {},
    options = {},
    input = false,
    inputProps = {},
    clear = false,
    valueProps = {},
    statusChildren,
  } = props
  return (
    <div>
      <TreeSelect.Root {...DATA} {...rootProps}>
        <TreeSelect.Trigger data-testid="trigger">
          <TreeSelect.Value data-testid="value" placeholder="Pick a file" {...valueProps} />
          <TreeSelect.Icon data-testid="icon" />
        </TreeSelect.Trigger>
        {clear ? <TreeSelect.Clear data-testid="clear" /> : null}
        <TreeSelect.Portal>
          <TreeSelect.Positioner>
            <TreeSelect.Popup data-testid="popup">
              {input ? <TreeSelect.Input data-testid="input" {...inputProps} /> : null}
              <TreeSelect.Tree aria-label="Files" data-testid="tree">
                {renderNodes(ROOTS, options)}
              </TreeSelect.Tree>
              <TreeSelect.Empty data-testid="empty">No files</TreeSelect.Empty>
              {statusChildren === undefined ? null : (
                <TreeSelect.Status data-testid="filter-status">{statusChildren}</TreeSelect.Status>
              )}
            </TreeSelect.Popup>
          </TreeSelect.Positioner>
        </TreeSelect.Portal>
      </TreeSelect.Root>
      <button type="button">After</button>
    </div>
  )
}

const trigger = () => screen.getByTestId('trigger')
const valueText = () => screen.getByTestId('value').textContent
const input = () => screen.getByTestId('input') as HTMLInputElement
const item = (value: string) => screen.getByTestId(`item-${value}`)
const queryItem = (value: string) => screen.queryByTestId(`item-${value}`)
const content = (value: string) => screen.getByTestId(`content-${value}`)
const valueOf = (element: Element) => element.getAttribute('data-testid')!.replace(/^item-/, '')
const visible = () => screen.queryAllByRole('treeitem').map(valueOf)
const submitted = (form: HTMLFormElement) => Array.from(new FormData(form).entries())

async function open(user: any) {
  await user.click(trigger())
  return screen.findByRole('tree')
}

async function settle() {
  await act(async () => {
    for (let index = 0; index < 5; index += 1) {
      await new Promise((resolve) => {
        setTimeout(resolve, 0)
      })
    }
  })
}

describe('<TreeSelect />', () => {
  const { render } = createRenderer()

  describe('Trigger', () => {
    it('the trigger has role="combobox" and aria-haspopup="tree", with aria-expanded and aria-controls following the popup', async () => {
      const { user } = await render(<Picker />)

      expect(trigger()).toHaveAttribute('role', 'combobox')
      expect(trigger()).toHaveAttribute('aria-haspopup', 'tree')
      expect(trigger()).toHaveAttribute('aria-expanded', 'false')
      expect(trigger().tagName).toBe('BUTTON')
      expect(screen.queryByRole('tree')).toBe(null)

      const tree = await open(user)
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
      const controlled = document.getElementById(trigger().getAttribute('aria-controls') ?? '')
      expect(controlled).not.toBe(null)
      expect(controlled === tree || controlled!.contains(tree)).toBe(true)
    })

    it('renders TreeSelect.Icon hidden from assistive technology', async () => {
      await render(<Picker />)
      expect(screen.getByTestId('icon')).toHaveAttribute('aria-hidden', 'true')
    })

    it('opens on click with reason trigger-press', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onOpenChange }} />)

      await open(user)
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0][0]).toBe(true)
      expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    })

    it.each([
      { name: 'Enter', key: '{Enter}' },
      { name: 'Space', key: ' ' },
      { name: 'ArrowDown', key: '{ArrowDown}' },
      { name: 'ArrowUp', key: '{ArrowUp}' },
    ])('opens with $name', async ({ key }) => {
      const { user } = await render(<Picker />)

      await act(async () => {
        trigger().focus()
      })
      await user.keyboard(key)
      expect(await screen.findByRole('tree')).toBeInTheDocument()
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
    })

    it('is labelled by Field.Label', async () => {
      await render(
        <Field.Root>
          <Field.Label data-testid="label">File</Field.Label>
          <Picker />
        </Field.Root>,
      )

      expect(trigger().getAttribute('aria-labelledby')?.split(' ')).toContain(
        screen.getByTestId('label').id,
      )
    })
  })

  describe('focus without an Input', () => {
    it('opening focuses the selected item', async () => {
      const { user } = await render(
        <Picker rootProps={{ defaultValue: 'q3', defaultExpanded: ['reports'] }} />,
      )

      await open(user)
      await waitFor(() => {
        expect(item('q3')).toHaveFocus()
      })
      expect(item('q3')).toHaveAttribute('tabindex', '0')
    })

    it('opening focuses the nearest visible ancestor of a selected item in a collapsed branch', async () => {
      const { user } = await render(<Picker rootProps={{ defaultValue: 'q3' }} />)

      await open(user)
      await waitFor(() => {
        expect(item('reports')).toHaveFocus()
      })
    })

    it('opening focuses the first item without a value', async () => {
      const { user } = await render(<Picker />)

      await open(user)
      await waitFor(() => {
        expect(item('docs')).toHaveFocus()
      })
    })

    it('runs the tree keyboard inside the popup', async () => {
      const { user } = await render(<Picker />)

      await open(user)
      await waitFor(() => {
        expect(item('docs')).toHaveFocus()
      })
      await user.keyboard('{ArrowRight}')
      expect(item('docs')).toHaveAttribute('aria-expanded', 'true')
      await user.keyboard('{ArrowRight}{ArrowDown}')
      expect(item('api')).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(item('docs')).toHaveFocus()
      await user.keyboard('r')
      expect(item('reports')).toHaveFocus()
    })

    it('Escape closes the popup and returns focus to the trigger', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onOpenChange }} />)

      await open(user)
      await waitFor(() => {
        expect(item('docs')).toHaveFocus()
      })
      await user.keyboard('{Escape}')
      await waitFor(() => {
        expect(screen.queryByRole('tree')).toBe(null)
      })
      expect(trigger()).toHaveFocus()
      expect(onOpenChange.mock.calls.at(-1)![0]).toBe(false)
      expect(onOpenChange.mock.calls.at(-1)![1].reason).toBe('escape-key')
    })

    it('Tab closes the popup', async () => {
      const { user } = await render(<Picker />)

      await open(user)
      await waitFor(() => {
        expect(item('docs')).toHaveFocus()
      })
      await user.tab()
      await waitFor(() => {
        expect(trigger()).toHaveAttribute('aria-expanded', 'false')
      })
    })
  })

  describe('selection', () => {
    it('Enter on an item selects it, closes the popup and returns focus to the trigger', async () => {
      const onValueChange = vi.fn()
      const onOpenChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onValueChange, onOpenChange }} />)

      await open(user)
      await waitFor(() => {
        expect(item('docs')).toHaveFocus()
      })
      await user.keyboard('{End}{Enter}')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('readme')
      expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
      await waitFor(() => {
        expect(trigger()).toHaveAttribute('aria-expanded', 'false')
      })
      expect(onOpenChange.mock.calls.at(-1)![1].reason).toBe('item-press')
      await waitFor(() => {
        expect(trigger()).toHaveFocus()
      })
      expect(valueText()).toBe('Readme.md')
    })

    it('a click on an item selects it and closes the popup', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onValueChange }} />)

      await open(user)
      await user.click(content('readme'))
      expect(onValueChange.mock.calls[0][0]).toBe('readme')
      expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
      await waitFor(() => {
        expect(trigger()).toHaveAttribute('aria-expanded', 'false')
      })
      expect(valueText()).toBe('Readme.md')
    })

    it('a click on ItemToggle expands without selecting or closing', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onValueChange }} />)

      await open(user)
      await user.click(screen.getByTestId('toggle-reports'))
      expect(item('reports')).toHaveAttribute('aria-expanded', 'true')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
    })

    it('a parent with selectable={false} toggles on Enter, is not selected and keeps the popup open', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Picker
          rootProps={{ onValueChange }}
          options={{ itemProps: { docs: { selectable: false }, reports: { selectable: false } } }}
        />,
      )

      await open(user)
      await waitFor(() => {
        expect(item('docs')).toHaveFocus()
      })
      expect(item('docs')).not.toHaveAttribute('aria-selected')
      await user.keyboard('{Enter}')
      expect(item('docs')).toHaveAttribute('aria-expanded', 'true')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
    })

    it('multiple stays open after a selection and reports arrays', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ multiple: true, onValueChange }} />)

      const tree = await open(user)
      expect(tree).toHaveAttribute('aria-multiselectable', 'true')
      await user.click(content('readme'))
      await user.click(content('reports'))
      expect(onValueChange.mock.calls.at(-1)![0]).toEqual(['readme', 'reports'])
      await settle()
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
    })

    it('multiple with cascade stays open after a check', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Picker
          rootProps={{ multiple: true, cascade: true, defaultExpanded: ['reports'], onValueChange }}
        />,
      )

      await open(user)
      await user.click(screen.getByTestId('indicator-reports'))
      expect(item('reports')).toHaveAttribute('aria-checked', 'true')
      expect(item('q3')).toHaveAttribute('aria-checked', 'true')
      expect(onValueChange.mock.calls[0][0].toSorted()).toEqual(['q3', 'q4', 'reports'])
      await settle()
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
    })

    it('keeps a controlled value until the prop changes', async () => {
      const onValueChange = vi.fn()
      const { user, setProps } = await render(
        <Picker rootProps={{ value: 'readme', onValueChange }} />,
      )

      expect(valueText()).toBe('Readme.md')
      await open(user)
      await user.click(content('docs'))
      expect(onValueChange.mock.calls[0][0]).toBe('docs')
      expect(valueText()).toBe('Readme.md')
      await setProps({ rootProps: { value: 'docs', onValueChange } })
      expect(valueText()).toBe('Docs')
    })
  })

  describe('Value', () => {
    it('TreeSelect.Value shows the text of a selected item inside a collapsed branch', async () => {
      await render(<Picker rootProps={{ defaultValue: 'api-tree' }} />)

      expect(screen.queryByRole('tree')).toBe(null)
      expect(valueText()).toBe('Tree.md')
    })

    it('shows the placeholder without a value', async () => {
      await render(<Picker />)
      expect(valueText()).toBe('Pick a file')
    })

    it('joins the labels in multiple', async () => {
      await render(<Picker rootProps={{ multiple: true, defaultValue: ['readme', 'q3'] }} />)
      expect(valueText()).toBe('Readme.md, Q3 summary.pdf')
    })

    it('takes a children function of the value', async () => {
      await render(
        <Picker
          rootProps={{ multiple: true, defaultValue: ['readme', 'q3'] }}
          valueProps={{ children: (value: string[]) => `${value.length} files` }}
        />,
      )
      expect(valueText()).toBe('2 files')
    })

    it('reads the item label prop when there is no itemToStringLabel', async () => {
      await render(
        <TreeSelect.Root
          defaultValue="b"
          items={['a', 'b']}
          getItemChildren={() => undefined}
          defaultOpen
        >
          <TreeSelect.Trigger data-testid="trigger">
            <TreeSelect.Value data-testid="value" />
          </TreeSelect.Trigger>
          <TreeSelect.Portal>
            <TreeSelect.Positioner>
              <TreeSelect.Popup>
                <TreeSelect.Tree aria-label="Letters">
                  <TreeSelect.Item value="a" label="Alpha">
                    <TreeSelect.ItemContent>A</TreeSelect.ItemContent>
                  </TreeSelect.Item>
                  <TreeSelect.Item value="b" label="Beta">
                    <TreeSelect.ItemContent>B</TreeSelect.ItemContent>
                  </TreeSelect.Item>
                </TreeSelect.Tree>
              </TreeSelect.Popup>
            </TreeSelect.Positioner>
          </TreeSelect.Portal>
        </TreeSelect.Root>,
      )

      await screen.findByRole('tree')
      expect(valueText()).toBe('Beta')
    })
  })

  describe('Clear', () => {
    it('Clear empties the value with reason clear-press', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Picker clear rootProps={{ defaultValue: 'readme', onValueChange }} />,
      )

      expect(valueText()).toBe('Readme.md')
      expect(trigger().contains(screen.getByTestId('clear'))).toBe(false)
      await user.click(screen.getByTestId('clear'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe(null)
      expect(onValueChange.mock.calls[0][1].reason).toBe('clear-press')
      expect(valueText()).toBe('Pick a file')
    })

    it('Clear empties a multiple value to an empty array', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Picker clear rootProps={{ multiple: true, defaultValue: ['readme'], onValueChange }} />,
      )

      await user.click(screen.getByTestId('clear'))
      expect(onValueChange.mock.calls[0][0]).toEqual([])
    })
  })

  describe('Input', () => {
    it('with an Input, focus stays in the input and aria-activedescendant names the highlighted item', async () => {
      const { user } = await render(<Picker input />)

      const tree = await open(user)
      await waitFor(() => {
        expect(input()).toHaveFocus()
      })
      expect(input().getAttribute('aria-controls')).toBe(tree.id)

      await user.keyboard('{ArrowDown}')
      const first = input().getAttribute('aria-activedescendant')
      expect(first).not.toBe(null)
      const highlighted = document.getElementById(first!)!
      expect(highlighted).toHaveAttribute('role', 'treeitem')
      expect(highlighted).toHaveAttribute('data-highlighted')
      expect(input()).toHaveFocus()

      await user.keyboard('{ArrowDown}')
      const next = document.getElementById(input().getAttribute('aria-activedescendant')!)!
      const order = visible()
      expect(order.indexOf(valueOf(next))).toBe(order.indexOf(valueOf(highlighted)) + 1)
      expect(highlighted).not.toHaveAttribute('data-highlighted')
      expect(input()).toHaveFocus()
    })

    it('keeps the query when Escape cancels an IME candidate', async () => {
      const { user } = await render(<Picker input />)
      await open(user)
      await waitFor(() => expect(input()).toHaveFocus())
      await user.keyboard('api')
      await fireEvent.keyDown(input(), { key: 'Escape', isComposing: true })
      expect(composingKey(input(), 'Escape')).toBe(true)
      expect(input().value).toBe('api')
      expect(input()).toHaveFocus()
    })

    it('Enter selects the highlighted item and closes the popup', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Picker input rootProps={{ onValueChange }} />)

      await open(user)
      await waitFor(() => {
        expect(input()).toHaveFocus()
      })
      await user.keyboard('{End}')
      const highlighted = document.getElementById(input().getAttribute('aria-activedescendant')!)!
      expect(valueOf(highlighted)).toBe('readme')
      await user.keyboard('{Enter}')
      expect(onValueChange.mock.calls[0][0]).toBe('readme')
      expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
      await waitFor(() => {
        expect(trigger()).toHaveAttribute('aria-expanded', 'false')
      })
    })

    it('printable characters type into the input and do no typeahead', async () => {
      const { user } = await render(<Picker input rootProps={{ filter: null }} />)

      await open(user)
      await waitFor(() => {
        expect(input()).toHaveFocus()
      })
      await user.keyboard('{ArrowDown}')
      const before = input().getAttribute('aria-activedescendant')
      await user.keyboard('r')
      expect(input().value).toBe('r')
      expect(input().getAttribute('aria-activedescendant')).toBe(before)
    })

    it('Left inside the text moves the caret, and at its start collapses the highlighted parent', async () => {
      const { user } = await render(
        <Picker input rootProps={{ filter: null, defaultExpanded: ['docs'] }} />,
      )

      await open(user)
      await waitFor(() => {
        expect(input()).toHaveFocus()
      })
      await user.keyboard('{Home}')
      const highlighted = document.getElementById(input().getAttribute('aria-activedescendant')!)!
      expect(valueOf(highlighted)).toBe('docs')
      await user.keyboard('ab')
      expect(input().selectionStart).toBe(2)

      await user.keyboard('{ArrowLeft}')
      expect(input().selectionStart).toBe(1)
      expect(item('docs')).toHaveAttribute('aria-expanded', 'true')
      await user.keyboard('{ArrowLeft}')
      expect(input().selectionStart).toBe(0)
      expect(item('docs')).toHaveAttribute('aria-expanded', 'true')
      await user.keyboard('{ArrowLeft}')
      expect(item('docs')).toHaveAttribute('aria-expanded', 'false')
      expect(input()).toHaveFocus()
    })

    it('Right at the end of the text expands the highlighted parent', async () => {
      const { user } = await render(<Picker input rootProps={{ filter: null }} />)

      await open(user)
      await waitFor(() => {
        expect(input()).toHaveFocus()
      })
      await user.keyboard('{Home}a')
      expect(item('docs')).toHaveAttribute('aria-expanded', 'false')
      await user.keyboard('{ArrowRight}')
      expect(item('docs')).toHaveAttribute('aria-expanded', 'true')
      expect(input()).toHaveFocus()
    })

    it('typing "q3" shows the matches with their ancestors expanded, marks only the matches, and clearing the text restores the previous expansion', async () => {
      const onExpandedChange = vi.fn()
      const { user } = await render(
        <Picker input rootProps={{ defaultExpanded: ['docs'], onExpandedChange }} />,
      )

      await open(user)
      await waitFor(() => {
        expect(input()).toHaveFocus()
      })
      expect(visible()).toEqual(['docs', 'intro', 'api', 'reports', 'readme'])

      await user.keyboard('q3')
      expect(visible()).toEqual(['reports', 'q3'])
      expect(item('reports')).toHaveAttribute('aria-expanded', 'true')
      expect(item('q3')).toHaveAttribute('data-match')
      expect(item('reports')).not.toHaveAttribute('data-match')
      expect(onExpandedChange).not.toHaveBeenCalled()

      await user.clear(input())
      expect(visible()).toEqual(['docs', 'intro', 'api', 'reports', 'readme'])
      expect(item('docs')).toHaveAttribute('aria-expanded', 'true')
      expect(item('reports')).toHaveAttribute('aria-expanded', 'false')
      expect(queryItem('q3')).toBe(null)
      expect(onExpandedChange).not.toHaveBeenCalled()
    })

    it('matches case and diacritic insensitively, anywhere in the text', async () => {
      const { user } = await render(<Picker input />)

      await open(user)
      await waitFor(() => {
        expect(input()).toHaveFocus()
      })
      await user.keyboard('SUMMÁRY')
      expect(visible()).toEqual(['reports', 'q3', 'q4'])
    })

    it('shows TreeSelect.Empty when nothing matches, and only then', async () => {
      const { user } = await render(<Picker input />)

      await open(user)
      await waitFor(() => {
        expect(input()).toHaveFocus()
      })
      expect(screen.queryByTestId('empty')).toBe(null)
      await user.keyboard('zzz')
      expect(visible()).toEqual([])
      expect(screen.getByTestId('empty').textContent).toBe('No files')
    })

    it('renders TreeSelect.Status as a polite status region', async () => {
      const { user } = await render(<Picker input statusChildren="2 results" />)

      await open(user)
      const region = screen.getByTestId('filter-status')
      expect(region).toHaveAttribute('role', 'status')
      expect(region).toHaveAttribute('aria-live', 'polite')
      expect(region.textContent).toBe('2 results')
    })

    it('reports the text with onInputValueChange and reason input-change, and leaves the value', async () => {
      const onInputValueChange = vi.fn()
      const onValueChange = vi.fn()
      const { user } = await render(
        <Picker input rootProps={{ onInputValueChange, onValueChange }} />,
      )

      await open(user)
      await waitFor(() => {
        expect(input()).toHaveFocus()
      })
      await user.keyboard('q')
      expect(onInputValueChange).toHaveBeenCalledTimes(1)
      expect(onInputValueChange.mock.calls[0][0]).toBe('q')
      expect(onInputValueChange.mock.calls[0][1].reason).toBe('input-change')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('filters by a controlled inputValue', async () => {
      const { user } = await render(<Picker input rootProps={{ inputValue: 'tree' }} />)

      await open(user)
      expect(visible()).toEqual(['docs', 'api', 'api-tree'])
      expect(item('api-tree')).toHaveAttribute('data-match')
    })

    it('leaves the items to the app with filter={null}', async () => {
      const { user } = await render(<Picker input rootProps={{ filter: null }} />)

      await open(user)
      await waitFor(() => {
        expect(input()).toHaveFocus()
      })
      await user.keyboard('zzz')
      expect(visible()).toEqual(['docs', 'reports', 'readme'])
    })

    it('does not load an unloaded branch while filtering', async () => {
      const loadChildren = vi.fn(() => new Promise<string[]>(() => {}))
      const { user } = await render(
        <TreeSelect.Root
          items={['reports', 'readme']}
          getItemChildren={(value: string) => (value === 'reports' ? null : undefined)}
          itemToStringLabel={(value: string) => NAMES[value]}
          loadChildren={loadChildren}
        >
          <TreeSelect.Trigger data-testid="trigger">
            <TreeSelect.Value />
          </TreeSelect.Trigger>
          <TreeSelect.Portal>
            <TreeSelect.Positioner>
              <TreeSelect.Popup>
                <TreeSelect.Input data-testid="input" />
                <TreeSelect.Tree aria-label="Files">
                  <TreeSelect.Item value="reports" data-testid="item-reports">
                    <TreeSelect.ItemContent>
                      <TreeSelect.ItemText>Reports</TreeSelect.ItemText>
                    </TreeSelect.ItemContent>
                  </TreeSelect.Item>
                  <TreeSelect.Item value="readme" data-testid="item-readme">
                    <TreeSelect.ItemContent>
                      <TreeSelect.ItemText>Readme.md</TreeSelect.ItemText>
                    </TreeSelect.ItemContent>
                  </TreeSelect.Item>
                </TreeSelect.Tree>
              </TreeSelect.Popup>
            </TreeSelect.Positioner>
          </TreeSelect.Portal>
        </TreeSelect.Root>,
      )

      await open(user)
      await waitFor(() => {
        expect(input()).toHaveFocus()
      })
      await user.keyboard('q3')
      await settle()
      expect(loadChildren).not.toHaveBeenCalled()
    })
  })

  describe('announcements', () => {
    it('inside a modal Dialog, the status region is not aria-hidden', async () => {
      const { user } = await render(
        <Dialog.Root defaultOpen modal>
          <Dialog.Portal>
            <Dialog.Popup>
              <Dialog.Title>Move</Dialog.Title>
              <Picker />
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>,
      )

      const tree = await open(user)
      const region = tree.nextElementSibling as HTMLElement
      expect(region).toHaveAttribute('role', 'status')
      await settle()
      expect(region.closest('[aria-hidden="true"]')).toBe(null)
      expect(region.closest('[inert]')).toBe(null)
    })
  })

  describe('disabled and readOnly', () => {
    it('does not open when disabled', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ disabled: true, onOpenChange }} />)

      expect(trigger()).toHaveAttribute('data-disabled')
      await user.click(trigger())
      await settle()
      expect(screen.queryByRole('tree')).toBe(null)
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('opens when readOnly but commits no value', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Picker rootProps={{ readOnly: true, defaultValue: 'readme', onValueChange }} />,
      )

      expect(trigger()).toHaveAttribute('aria-readonly', 'true')
      await open(user)
      await user.click(content('docs'))
      await user.keyboard('{Enter}')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(valueText()).toBe('Readme.md')
    })

    it('a disabled item is focusable inside the popup and cannot be selected', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Picker rootProps={{ onValueChange }} options={{ disabled: ['reports'] }} />,
      )

      await open(user)
      await waitFor(() => {
        expect(item('docs')).toHaveFocus()
      })
      await user.keyboard('{ArrowDown}')
      expect(item('reports')).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
    })
  })

  describe('forms', () => {
    it('submits the value under the name', async () => {
      await render(
        <form data-testid="form">
          <Picker rootProps={{ name: 'file', defaultValue: 'q3' }} />
        </form>,
      )

      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([['file', 'q3']])
    })

    it('submits one entry per value when multiple, and per cascadeValue with cascade', async () => {
      const first = await render(
        <form data-testid="form">
          <Picker rootProps={{ name: 'file', multiple: true, defaultValue: ['readme', 'q3'] }} />
        </form>,
      )
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([
        ['file', 'readme'],
        ['file', 'q3'],
      ])
      first.unmount()

      await render(
        <form data-testid="form">
          <Picker
            rootProps={{
              name: 'file',
              multiple: true,
              cascade: true,
              cascadeValue: 'parents',
              defaultValue: ['q3', 'q4'],
            }}
          />
        </form>,
      )
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([
        ['file', 'reports'],
      ])
    })

    it('submits the new value after a selection', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Picker rootProps={{ name: 'file' }} />
        </form>,
      )

      await open(user)
      await user.click(content('readme'))
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([['file', 'readme']])
    })

    it('a form reset restores defaultValue', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Picker rootProps={{ name: 'file', defaultValue: 'q3' }} />
          <button type="reset">Reset</button>
        </form>,
      )

      await open(user)
      await user.click(content('readme'))
      expect(valueText()).toBe('Readme.md')
      await user.click(screen.getByRole('button', { name: 'Reset' }))
      await settle()
      expect(valueText()).toBe('Q3 summary.pdf')
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([['file', 'q3']])
    })

    it('required with nothing selected blocks submit and focuses the trigger', async () => {
      const onFormSubmit = vi.fn()
      const { user } = await render(
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="file" data-testid="field">
            <Picker rootProps={{ required: true }} />
            <Field.Error match="valueMissing" data-testid="error">
              Pick a file
            </Field.Error>
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>,
      )

      await user.click(screen.getByRole('button', { name: 'Submit' }))
      expect(onFormSubmit).not.toHaveBeenCalled()
      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
      expect(screen.getByTestId('error')).toBeInTheDocument()
      await waitFor(() => {
        expect(trigger()).toHaveFocus()
      })

      await open(user)
      await user.click(content('readme'))
      await user.click(screen.getByRole('button', { name: 'Submit' }))
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
      expect(onFormSubmit.mock.calls[0][0]).toEqual({ file: 'readme' })
    })

    it('is disabled by a disabled Field and takes the Field name', async () => {
      const first = await render(
        <Field.Root disabled>
          <Picker />
        </Field.Root>,
      )
      expect(trigger()).toHaveAttribute('data-disabled')
      first.unmount()

      await render(
        <form data-testid="form">
          <Field.Root name="file">
            <Picker rootProps={{ defaultValue: 'readme' }} />
          </Field.Root>
        </form>,
      )
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([['file', 'readme']])
    })
  })
})
