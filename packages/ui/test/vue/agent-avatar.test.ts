import { h, shallowRef } from 'vue'
import { afterEach, describe, it } from 'vitest'
import { AgentAvatar, AgentAvatarFace } from '../../vue/agent-avatar'
import { expectAgentAvatar, expectDone, name, rootClass } from '../agent-avatar-fixture.ts'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

afterEach(unmountAll)

function example() {
  const state = shallowRef('thinking')
  return () => [
    h(AgentAvatar, { class: rootClass, state: state.value, name, announce: false }, () =>
      h(AgentAvatarFace),
    ),
    h(
      'button',
      { type: 'button', 'data-testid': 'done', onClick: () => (state.value = 'done') },
      'Done',
    ),
  ]
}

describe('AgentAvatar', () => {
  it('renders the Root as a named image and the Face as a hidden canvas', async () => {
    await render(example())
    await expectAgentAvatar()
  })

  it('follows the state it is given', async () => {
    await render(example())
    await expectDone()
  })
})
