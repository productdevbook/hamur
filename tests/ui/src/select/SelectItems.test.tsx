import { Select } from '@base-ui/react/select'
import { screen, waitFor } from '@mui/internal-test-utils'
import { createRenderer } from '#test-utils'
import { expect, it } from 'vitest'

const { render } = createRenderer()

it('clears a selection when a refreshed slot holds a different option', async () => {
  function Cities({ city }: { city: string }) {
    return (
      <Select.Root defaultValue="Oslo">
        <Select.Trigger>
          <Select.Value placeholder="Choose" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner alignItemWithTrigger={false}>
            <Select.Popup>
              <Select.Item value={city}>{city}</Select.Item>
              <Select.Item value="Rome">Rome</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    )
  }
  const { user, setProps } = await render(<Cities city="Oslo" />)
  const trigger = screen.getByRole('combobox')
  await user.click(trigger)
  await screen.findByRole('option', { name: 'Oslo', selected: true })
  await setProps({ city: 'Paris' })
  await screen.findByRole('option', { name: 'Paris', selected: false })
  await waitFor(() => expect(trigger).toHaveTextContent('Choose'))
})
