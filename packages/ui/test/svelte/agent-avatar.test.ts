import { afterEach, describe, it } from 'vitest'
import { expectAgentAvatar, expectDone, name, rootClass } from '../agent-avatar-fixture.ts'
import AgentAvatarFixture from './fixtures/AgentAvatarFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

afterEach(unmountAll)

const props = { name, rootClass }

describe('AgentAvatar', () => {
  it('renders the Root as a named image and the Face as a hidden canvas', async () => {
    await mount(AgentAvatarFixture, props)
    await expectAgentAvatar()
  })

  it('follows the state it is given', async () => {
    await mount(AgentAvatarFixture, props)
    await expectDone(interact)
  })
})
