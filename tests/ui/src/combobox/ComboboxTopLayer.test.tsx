import { describe, expect, it } from 'vitest'
import { Combobox } from '@base-ui/react/combobox'
import { screen, waitFor } from '@mui/internal-test-utils'
import { createRenderer } from '#test-utils'
import { topLayerConformanceTests } from '../top-layer/topLayerConformanceTests'

const { render } = createRenderer()

topLayerConformanceTests({
  render,
  parts: Combobox,
  name: 'Combobox',
  positioned: true,
  trigger: (testId, parts) => (
    <span>
      <parts.Input aria-label="Fruit" />
      <parts.Trigger data-testid={testId}>Open</parts.Trigger>
    </span>
  ),
  close: (testId, parts) => (
    <parts.List>
      <parts.Item value="close" data-testid={testId}>
        Close
      </parts.Item>
    </parts.List>
  ),
  closeReason: 'item-press',
  nested: false,
  focus: false,
})

describe('<Combobox /> with an inline list', () => {
  it('renders the list in place, out of the top layer, and filters it', async () => {
    const { user } = await render(
      <div data-testid="container">
        <Combobox.Root items={['apple', 'banana', 'cherry']} inline>
          <Combobox.Input data-testid="input" aria-label="Fruit" />
          <Combobox.List data-testid="list">
            {(item: string) => (
              <Combobox.Item key={item} value={item}>
                {item}
              </Combobox.Item>
            )}
          </Combobox.List>
        </Combobox.Root>
      </div>,
    )
    expect(screen.getByTestId('list').parentElement).toBe(screen.getByTestId('container'))
    expect(screen.getByTestId('container').querySelector('[popover]')).toBe(null)

    await user.click(screen.getByTestId('input'))
    await user.keyboard('ban')

    await waitFor(() => {
      expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['banana'])
    })
    expect(screen.getByTestId('container').querySelector('[popover]')).toBe(null)
    expect(document.querySelector('[popover]')).toBe(null)
  })
})
