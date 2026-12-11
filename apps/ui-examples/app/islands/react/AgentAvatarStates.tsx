import { AgentAvatar } from '@hamur/ui-react/agent-avatar'

const states = ['idle', 'listening', 'thinking', 'working', 'speaking', 'done', 'error', 'asleep']

export default function AgentAvatarStatesExample() {
  return (
    <div className="agent-avatar-row">
      {states.map((state) => (
        <figure key={state} className="agent-avatar-card">
          <AgentAvatar.Root className="agent-avatar" state={state} announce={false}>
            <AgentAvatar.Face className="agent-avatar-face" />
          </AgentAvatar.Root>
          <figcaption className="muted">{state}</figcaption>
        </figure>
      ))}
    </div>
  )
}
