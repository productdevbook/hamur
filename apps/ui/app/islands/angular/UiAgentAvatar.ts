import { Component, signal } from '@angular/core'
import { AgentAvatar, AgentAvatarFace } from '@hamur/ui/angular/agent-avatar/agent-avatar'
import { Button } from '@hamur/ui/angular/button/button'

@Component({
  selector: 'ui-agent-avatar-demo',
  imports: [AgentAvatar, AgentAvatarFace, Button],
  template: `
    <div class="flex flex-col items-center gap-4">
      <div uiAgentAvatar [state]="state()" name="Researcher" [announce]="false">
        <canvas uiAgentAvatarFace></canvas>
      </div>
      <p class="text-sm text-muted-foreground">Researcher · {{ state() }}</p>
      <div class="flex flex-wrap justify-center gap-2">
        @for (next of states; track next) {
          <button
            uiButton
            size="sm"
            [variant]="state() === next ? 'default' : 'outline'"
            [attr.aria-pressed]="state() === next"
            (click)="state.set(next)"
          >
            {{ next }}
          </button>
        }
      </div>
    </div>
  `,
})
export default class Example {
  readonly states = [
    'idle',
    'listening',
    'thinking',
    'working',
    'speaking',
    'done',
    'error',
    'asleep',
  ]
  readonly state = signal('thinking')
}
