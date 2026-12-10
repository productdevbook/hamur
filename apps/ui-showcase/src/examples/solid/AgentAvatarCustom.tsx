import { For, createSignal } from 'solid-js'
import { AgentAvatar } from '@hamur/ui-solid/agent-avatar'
import { play } from '../play'

const states = ['idle', 'listening', 'thinking', 'working', 'speaking', 'done', 'error', 'asleep']

export default function AgentAvatarCustomExample() {
  const [state, setState] = createSignal('thinking')
  return (
    <div class="stack">
      <div class="agent-avatar-card">
        <AgentAvatar.Root
          class="agent-avatar agent-avatar-custom"
          state={state()}
          name="Researcher"
          announce={false}
          {...play('Root')}
        >
          <svg class="agent-avatar-custom-picture" viewBox="0 0 100 100" aria-hidden="true">
            <circle class="agent-avatar-custom-head" cx="50" cy="50" r="46" />
            <g class="agent-avatar-custom-eyes">
              <circle class="agent-avatar-custom-eye" cx="35" cy="42" r="6" />
              <circle class="agent-avatar-custom-eye" cx="65" cy="42" r="6" />
            </g>
            <rect class="agent-avatar-custom-mouth" x="36" y="66" width="28" height="5" rx="2.5" />
            <path class="agent-avatar-custom-smile" d="M34 64 Q50 80 66 64" />
            <path class="agent-avatar-custom-frown" d="M36 74 Q50 60 64 74" />
          </svg>
        </AgentAvatar.Root>
        <p class="muted agent-avatar-name">Researcher · {state()}</p>
      </div>
      <div class="agent-avatar-buttons">
        <For each={states}>
          {(next) => (
            <button
              type="button"
              class="button"
              aria-pressed={state() === next}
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
