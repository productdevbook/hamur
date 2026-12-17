import { createSignal } from 'solid-js'
import { afterEach, describe, it } from 'vitest'
import { AgentAvatar, AgentAvatarFace } from '../../solid/agent-avatar.tsx'
import { expectAgentAvatar, expectDone, name, rootClass } from '../agent-avatar-fixture.ts'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

function Example() {
  const [state, setState] = createSignal('thinking')
  return (
    <>
      <AgentAvatar class={rootClass} state={state()} name={name} announce={false}>
        <AgentAvatarFace />
      </AgentAvatar>
      <button type="button" data-testid="done" onClick={() => setState('done')}>
        Done
      </button>
    </>
  )
}

describe('AgentAvatar', () => {
  it('renders the Root as a named image and the Face as a hidden canvas', async () => {
    await render(() => <Example />)
    await expectAgentAvatar()
  })

  it('follows the state it is given', async () => {
    await render(() => <Example />)
    await expectDone(interact)
  })
})
