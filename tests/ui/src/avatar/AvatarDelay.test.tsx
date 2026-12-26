import { describe, expect, it } from 'vitest'
import { Avatar } from '@base-ui/react/avatar'
import { screen } from '@mui/internal-test-utils'
import { createRenderer } from '#test-utils'
import { tick, useWarningClock } from '../neutral/timing'

describe('<Avatar.Fallback /> delay', () => {
  const { render } = createRenderer()
  useWarningClock()

  it('keeps the original deadline when initials change', async () => {
    function Profile({ initials }: { initials: string }) {
      return (
        <Avatar.Root>
          <Avatar.Fallback delay={100}>{initials}</Avatar.Fallback>
        </Avatar.Root>
      )
    }
    const { setProps } = await render(<Profile initials="A" />)
    await tick(60)
    await setProps({ initials: 'AB' })
    expect(screen.queryByText('AB')).toBeNull()
    await tick(40)
    expect(screen.getByText('AB')).toBeVisible()
  })
})
