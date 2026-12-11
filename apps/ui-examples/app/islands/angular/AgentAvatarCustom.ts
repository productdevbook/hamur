import { Component, signal } from '@angular/core'
import { AgentAvatar } from '@hamur/ui-angular/agent-avatar'

@Component({
  selector: 'agent-avatar-custom-example',
  imports: [AgentAvatar],
  template: `
    <div class="stack">
      <div class="agent-avatar-card">
        <div
          hamurAgentAvatarRoot
          class="agent-avatar agent-avatar-custom"
          [state]="state()"
          name="Researcher"
          [announce]="false"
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
