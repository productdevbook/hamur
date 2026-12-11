import { For } from 'solid-js'
import { AgentAvatar } from '@hamur/ui-solid/agent-avatar'

const states = ['idle', 'listening', 'thinking', 'working', 'speaking', 'done', 'error', 'asleep']

export default function AgentAvatarStatesExample() {
  return (
    <div class="agent-avatar-row">
      <For each={states}>
        {(state) => (
          <figure class="agent-avatar-card">
            <AgentAvatar.Root class="agent-avatar" state={state} announce={false}>
              <AgentAvatar.Face class="agent-avatar-face" />
            </AgentAvatar.Root>
            <figcaption class="muted">{state}</figcaption>
          </figure>
        )}
      </For>
    </div>
  )
}
