import { Directive, computed, input } from '@angular/core'
import {
  AgentAvatarFace as AgentAvatarFacePrimitive,
  AgentAvatarRoot as AgentAvatarRootPrimitive,
} from '@hamur/ui-angular/agent-avatar'
import { agentAvatarClassName, agentAvatarFaceClassName } from '../../styles/agent-avatar.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiAgentAvatar]',
  hostDirectives: [
    {
      directive: AgentAvatarRootPrimitive,
      inputs: [
        'state',
        'name',
        'labels',
        'motion',
        'speed',
        'seed',
        'look',
        'announce',
        'announceDelay',
        'decorative',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'agent-avatar', '[class]': 'computedClass()' },
})
class AgentAvatar {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(agentAvatarClassName, this.userClass()))
}

@Directive({
  selector: '[uiAgentAvatarFace]',
  hostDirectives: [
    {
      directive: AgentAvatarFacePrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'agent-avatar-face', '[class]': 'computedClass()' },
})
class AgentAvatarFace {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(agentAvatarFaceClassName, this.userClass()))
}

export { AgentAvatar, AgentAvatarFace }
