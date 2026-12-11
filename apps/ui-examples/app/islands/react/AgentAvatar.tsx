import * as React from 'react'
import { AgentAvatar } from '@hamur/ui-react/agent-avatar'
import { play } from './_play'

const states = ['idle', 'listening', 'thinking', 'working', 'speaking', 'done', 'error', 'asleep']

export default function AgentAvatarExample() {
  const [state, setState] = React.useState('thinking')
  return (
    <div className="stack">
      <div className="agent-avatar-card">
        <AgentAvatar.Root
          className="agent-avatar"
          state={state}
          name="Researcher"
          announce={false}
          {...play('Root')}
        >
          <AgentAvatar.Face className="agent-avatar-face" {...play('Face')} />
        </AgentAvatar.Root>
        <p className="muted agent-avatar-name">Researcher · {state}</p>
      </div>
      <div className="agent-avatar-buttons">
        {states.map((next) => (
          <button
            key={next}
            type="button"
            className="button"
            aria-pressed={state === next}
            onClick={() => setState(next)}
          >
            {next}
          </button>
        ))}
      </div>
    </div>
  )
}
