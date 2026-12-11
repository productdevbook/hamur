import { For, createSignal } from 'solid-js'
import { AgentAvatar } from '@hamur/ui-solid/agent-avatar'
import { play } from './_play'

const states = ['idle', 'listening', 'thinking', 'working', 'speaking', 'done', 'error', 'asleep']

export default function AgentAvatarExample() {
  const [state, setState] = createSignal('thinking')
  return (
    <div class="stack">
      <div class="agent-avatar-card">
        <AgentAvatar.Root
          class="agent-avatar"
          state={state()}
          name="Researcher"
          announce={false}
          {...play('Root')}
        >
          <AgentAvatar.Face class="agent-avatar-face" {...play('Face')} />
        </AgentAvatar.Root>
        <p class="muted agent-avatar-name">Researcher · {state()}</p>
      </div>
      <div class="agent-avatar-buttons">
        <For each={states}>
          {(next) => (
            <button
              type="button"
              class="button"
              aria-pressed={state() === next ? 'true' : 'false'}
              onClick={() => setState(next)}
            >
              {next}
            </button>
          )}
        </For>
      </div>
    </div>
  )
}
