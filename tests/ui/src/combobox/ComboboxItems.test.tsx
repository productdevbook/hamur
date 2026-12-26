import { Combobox } from '@base-ui/react/combobox'
import { screen, waitFor } from '@mui/internal-test-utils'
import { createRenderer } from '#test-utils'
import { expect, it } from 'vitest'

const { render } = createRenderer()

it('shows which refreshed result Enter will choose', async () => {
  function Cities({ city }: { city: string }) {
    return (
      <Combobox.Root>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <Combobox.Item value={city}>{city}</Combobox.Item>
                <Combobox.Item value="Rome">Rome</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    )
  }
  const { user, setProps } = await render(<Cities city="Oslo" />)
  const input = screen.getByRole('combobox')
  await user.click(input)
  await user.keyboard('{ArrowDown}')
  await waitFor(() => expect(screen.getByText('Oslo')).toHaveAttribute('data-highlighted'))
  await setProps({ city: 'Paris' })
  const result = await screen.findByRole('option', { name: 'Paris' })
  await waitFor(() => expect(result).toHaveAttribute('data-highlighted'))
  expect(input).toHaveAttribute('aria-activedescendant', result.id)
  await user.keyboard('{Enter}')
  expect(input).toHaveValue('Paris')
})
