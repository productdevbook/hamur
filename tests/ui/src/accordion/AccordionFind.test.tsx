import { expect, it } from 'vitest'
import { Accordion } from '@base-ui/react/accordion'
import { Collapsible } from '@base-ui/react/collapsible'
import { act, screen } from '@mui/internal-test-utils'
import { createRenderer } from '#test-utils'

const { render } = createRenderer()

it('reveals a nested panel without closing the outer accordion item', async () => {
  await render(
    <Accordion.Root defaultValue={['outer']}>
      <Accordion.Item value="outer">
        <Accordion.Header>
          <Accordion.Trigger data-testid="outer">Outer</Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Panel>
          <Collapsible.Root>
            <Collapsible.Trigger data-testid="inner">Inner</Collapsible.Trigger>
            <Collapsible.Panel hiddenUntilFound data-testid="match">
              Find me
            </Collapsible.Panel>
          </Collapsible.Root>
        </Accordion.Panel>
      </Accordion.Item>
    </Accordion.Root>,
  )
  await act(async () => {
    screen.getByTestId('match').dispatchEvent(new Event('beforematch', { bubbles: true }))
  })
  expect(screen.getByTestId('outer')).toHaveAttribute('aria-expanded', 'true')
  expect(screen.getByTestId('inner')).toHaveAttribute('aria-expanded', 'true')
})
