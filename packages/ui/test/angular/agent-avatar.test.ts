import '@angular/compiler'
import { Component, signal } from '@angular/core'
import { afterEach, describe, it } from 'vitest'
import { AgentAvatar, AgentAvatarFace } from '../../angular/agent-avatar/agent-avatar.ts'
import { expectAgentAvatar, expectDone, name, rootClass } from '../agent-avatar-fixture.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

@Component({
  imports: [AgentAvatar, AgentAvatarFace],
  template: `
    <div uiAgentAvatar [class]="rootClass" [state]="state()" [name]="name" [announce]="false">
      <canvas uiAgentAvatarFace></canvas>
    </div>
    <button type="button" data-testid="done" (click)="state.set('done')">Done</button>
  `,
})
class Example {
  readonly name = name
  readonly rootClass = rootClass
  readonly state = signal('thinking')
}

async function press(action: () => void) {
  action()
  await flush()
}

describe('AgentAvatar', () => {
  it('renders the Root as a named image and the Face as a hidden canvas', async () => {
    await render(Example)
    await flush()
    await expectAgentAvatar()
  })

  it('follows the state it is given', async () => {
    await render(Example)
    await flush()
    await expectDone(press)
  })
})
