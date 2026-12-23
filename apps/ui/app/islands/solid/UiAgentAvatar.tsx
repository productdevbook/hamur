import { For, createSignal } from 'solid-js'
import { AgentAvatar, AgentAvatarFace } from '@hamur/ui/solid/agent-avatar'
import { Button } from '@hamur/ui/solid/button'

const states = ['idle', 'listening', 'thinking', 'working', 'speaking', 'done', 'error', 'asleep']

export default function AgentAvatarDemo() {
  const [state, setState] = createSignal('thinking')
  return (
    <div class="flex flex-col items-center gap-4">
      <AgentAvatar state={state()} name="Researcher" announce={false}>
        <AgentAvatarFace />
      </AgentAvatar>
      <p class="text-sm text-muted-foreground">Researcher · {state()}</p>
      <div class="flex flex-wrap justify-center gap-2">
        <For each={states}>
          {(next) => (
            <Button
              size="sm"
              variant={state() === next ? 'default' : 'outline'}
              aria-pressed={state() === next ? 'true' : 'false'}
              onClick={() => setState(next)}
            >
              {next}
            </Button>
          )}
        </For>
      </div>
    </div>
  )
}
