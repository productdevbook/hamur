import { useState } from 'react'
import { AgentAvatar, AgentAvatarFace } from '@hamur/ui/react/agent-avatar'
import { Button } from '@hamur/ui/react/button'

const states = ['idle', 'listening', 'thinking', 'working', 'speaking', 'done', 'error', 'asleep']

export default function AgentAvatarDemo() {
  const [state, setState] = useState('thinking')
  return (
    <div className="flex flex-col items-center gap-4">
      <AgentAvatar state={state} name="Researcher" announce={false}>
        <AgentAvatarFace />
      </AgentAvatar>
      <p className="text-sm text-muted-foreground">Researcher · {state}</p>
      <div className="flex flex-wrap justify-center gap-2">
        {states.map((next) => (
          <Button
            key={next}
            size="sm"
            variant={state === next ? 'default' : 'outline'}
            aria-pressed={state === next}
            onClick={() => setState(next)}
          >
            {next}
          </Button>
        ))}
      </div>
    </div>
  )
}
