import { Component } from '@angular/core'
import { AgentAvatar } from '@hamur/ui-angular/agent-avatar'

@Component({
  selector: 'agent-avatar-states-example',
  imports: [AgentAvatar],
  template: `
    <div class="agent-avatar-row">
      @for (state of states; track state) {
        <figure class="agent-avatar-card">
          <div hamurAgentAvatarRoot class="agent-avatar" [state]="state" [announce]="false">
            <canvas hamurAgentAvatarFace class="agent-avatar-face"></canvas>
          </div>
          <figcaption class="muted">{{ state }}</figcaption>
        </figure>
      }
    </div>
  `,
})
export default class Example {
  states = ['idle', 'listening', 'thinking', 'working', 'speaking', 'done', 'error', 'asleep']
}
