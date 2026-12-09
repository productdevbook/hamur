import { describe, expect, it } from 'vitest'
import { Autocomplete } from '@base-ui/react/autocomplete'
import { screen, waitFor } from '@mui/internal-test-utils'
import { createRenderer } from '#test-utils'
import { topLayerConformanceTests } from '../top-layer/topLayerConformanceTests'

const { render } = createRenderer()

topLayerConformanceTests({
  render,
  parts: Autocomplete,
  name: 'Autocomplete',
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

describe('<Autocomplete /> with an inline list', () => {
  it('renders the list in place, out of the top layer, and filters it', async () => {
    const { user } = await render(
      <div data-testid="container">
        <Autocomplete.Root items={['apple', 'banana', 'cherry']} inline>
          <Autocomplete.Input data-testid="input" aria-label="Fruit" />
          <Autocomplete.List data-testid="list">
            {(item: string) => (
              <Autocomplete.Item key={item} value={item}>
                {item}
              </Autocomplete.Item>
            )}
          </Autocomplete.List>
        </Autocomplete.Root>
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
