import { Component, signal } from '@angular/core'
import { AgentAvatar } from '@hamur/ui-angular/agent-avatar'

@Component({
  selector: 'agent-avatar-example',
  imports: [AgentAvatar],
  template: `
    <div class="stack">
      <div class="agent-avatar-card">
        <div
          hamurAgentAvatarRoot
          class="agent-avatar"
          [state]="state()"
          name="Researcher"
          [announce]="false"
        >
          <canvas hamurAgentAvatarFace class="agent-avatar-face"></canvas>
        </div>
        <p class="muted agent-avatar-name">Researcher · {{ state() }}</p>
      </div>
      <div class="agent-avatar-buttons">
        @for (next of states; track next) {
          <button
            type="button"
            class="button"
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
  states = ['idle', 'listening', 'thinking', 'working', 'speaking', 'done', 'error', 'asleep']
  state = signal('thinking')
}
