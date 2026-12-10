import * as React from 'react'
import { AgentAvatar } from '@hamur/ui-react/agent-avatar'
import { play } from '../play'

const states = ['idle', 'listening', 'thinking', 'working', 'speaking', 'done', 'error', 'asleep']

export default function AgentAvatarCustomExample() {
  const [state, setState] = React.useState('thinking')
  return (
    <div className="stack">
      <div className="agent-avatar-card">
        <AgentAvatar.Root
          className="agent-avatar agent-avatar-custom"
          state={state}
          name="Researcher"
          announce={false}
          {...play('Root')}
        >
          <svg className="agent-avatar-custom-picture" viewBox="0 0 100 100" aria-hidden="true">
            <circle className="agent-avatar-custom-head" cx="50" cy="50" r="46" />
            <g className="agent-avatar-custom-eyes">
              <circle className="agent-avatar-custom-eye" cx="35" cy="42" r="6" />
              <circle className="agent-avatar-custom-eye" cx="65" cy="42" r="6" />
            </g>
            <rect className="agent-avatar-custom-mouth" x="36" y="66" width="28" height="5" rx="2.5" />
            <path className="agent-avatar-custom-smile" d="M34 64 Q50 80 66 64" />
            <path className="agent-avatar-custom-frown" d="M36 74 Q50 60 64 74" />
          </svg>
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
