import { Directive, computed, input } from '@angular/core'
import type { VariantProps } from 'class-variance-authority'
import {
  MessageThreadRoot as MessageThreadRootPrimitive,
  MessageThreadViewport as MessageThreadViewportPrimitive,
  MessageThreadContent as MessageThreadContentPrimitive,
  MessageThreadMessage as MessageThreadMessagePrimitive,
  MessageThreadAuthor as MessageThreadAuthorPrimitive,
  MessageThreadTime as MessageThreadTimePrimitive,
  MessageThreadBody as MessageThreadBodyPrimitive,
  MessageThreadDateSeparator as MessageThreadDateSeparatorPrimitive,
  MessageThreadUnreadMarker as MessageThreadUnreadMarkerPrimitive,
  MessageThreadBranches as MessageThreadBranchesPrimitive,
  MessageThreadBranchPrevious as MessageThreadBranchPreviousPrimitive,
  MessageThreadBranchNext as MessageThreadBranchNextPrimitive,
  MessageThreadBranchCount as MessageThreadBranchCountPrimitive,
  MessageThreadJumpToEnd as MessageThreadJumpToEndPrimitive,
  MessageThreadStatus as MessageThreadStatusPrimitive,
} from '@hamur/ui-angular/message-thread'
import {
  messageThreadAuthorClassName,
  messageThreadBodyClassName,
  messageThreadBranchCountClassName,
  messageThreadBranchNextClassName,
  messageThreadBranchPreviousClassName,
  messageThreadBranchesClassName,
  messageThreadClassName,
  messageThreadContentClassName,
  messageThreadDateSeparatorClassName,
  messageThreadJumpToEndClassName,
  messageThreadMessageClassName,
  messageThreadStatusClassName,
  messageThreadTimeClassName,
  messageThreadUnreadMarkerClassName,
  messageThreadViewportClassName,
} from '../../styles/message-thread.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiMessageThread]',
  hostDirectives: [
    {
      directive: MessageThreadRootPrimitive,
      inputs: [
        'following',
        'defaultFollowing',
        'endThreshold',
        'announce',
        'announceDelay',
        'announceLimit',
        'initialPosition',
        'followOwn',
        'locale',
        'timeZone',
        'labels',
        'actionsRef',
        'className',
        'styleFn',
      ],
      outputs: ['followingChange'],
    },
  ],
  host: { 'data-slot': 'message-thread', '[class]': 'computedClass()' },
})
class MessageThread {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(messageThreadClassName, this.userClass()))
}

@Directive({
  selector: '[uiMessageThreadViewport]',
  hostDirectives: [
    {
      directive: MessageThreadViewportPrimitive,
      inputs: ['renderBeforeHydration', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'message-thread-viewport', '[class]': 'computedClass()' },
})
class MessageThreadViewport {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(messageThreadViewportClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiMessageThreadContent]',
  hostDirectives: [{ directive: MessageThreadContentPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'message-thread-content', '[class]': 'computedClass()' },
})
class MessageThreadContent {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(messageThreadContentClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiMessageThreadMessage]',
  hostDirectives: [
    {
      directive: MessageThreadMessagePrimitive,
      inputs: [
        'messageId',
        'own',
        'pending',
        'announce',
        'groupStart',
        'groupEnd',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'message-thread-message', '[class]': 'computedClass()' },
})
class MessageThreadMessage {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(messageThreadMessageClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiMessageThreadAuthor]',
  hostDirectives: [
    { directive: MessageThreadAuthorPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'message-thread-author', '[class]': 'computedClass()' },
})
class MessageThreadAuthor {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(messageThreadAuthorClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiMessageThreadTime]',
  hostDirectives: [
    {
      directive: MessageThreadTimePrimitive,
      inputs: ['date', 'format', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'message-thread-time', '[class]': 'computedClass()' },
})
class MessageThreadTime {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(messageThreadTimeClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiMessageThreadBody]',
  hostDirectives: [{ directive: MessageThreadBodyPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'message-thread-body', '[class]': 'computedClass()' },
})
class MessageThreadBody {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(messageThreadBodyClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiMessageThreadDateSeparator]',
  hostDirectives: [
    {
      directive: MessageThreadDateSeparatorPrimitive,
      inputs: ['date', 'format', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'message-thread-date-separator', '[class]': 'computedClass()' },
})
class MessageThreadDateSeparator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(messageThreadDateSeparatorClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiMessageThreadUnreadMarker]',
  hostDirectives: [
    { directive: MessageThreadUnreadMarkerPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'message-thread-unread-marker', '[class]': 'computedClass()' },
})
class MessageThreadUnreadMarker {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(messageThreadUnreadMarkerClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiMessageThreadBranches]',
  hostDirectives: [
    {
      directive: MessageThreadBranchesPrimitive,
      inputs: ['branch', 'defaultBranch', 'branchCount', 'className', 'styleFn'],
      outputs: ['branchChange'],
    },
  ],
  host: { 'data-slot': 'message-thread-branches', '[class]': 'computedClass()' },
})
class MessageThreadBranches {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(messageThreadBranchesClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiMessageThreadBranchPrevious]',
  hostDirectives: [
    {
      directive: MessageThreadBranchPreviousPrimitive,
      inputs: ['nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'message-thread-branch-previous', '[class]': 'computedClass()' },
})
class MessageThreadBranchPrevious {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('xs')

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      messageThreadBranchPreviousClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiMessageThreadBranchNext]',
  hostDirectives: [
    {
      directive: MessageThreadBranchNextPrimitive,
      inputs: ['nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'message-thread-branch-next', '[class]': 'computedClass()' },
})
class MessageThreadBranchNext {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('xs')

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      messageThreadBranchNextClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiMessageThreadBranchCount]',
  hostDirectives: [
    { directive: MessageThreadBranchCountPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'message-thread-branch-count', '[class]': 'computedClass()' },
})
class MessageThreadBranchCount {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(messageThreadBranchCountClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiMessageThreadJumpToEnd]',
  hostDirectives: [
    {
      directive: MessageThreadJumpToEndPrimitive,
      inputs: ['keepMounted', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'message-thread-jump-to-end', '[class]': 'computedClass()' },
})
class MessageThreadJumpToEnd {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly variant = input<ButtonVariants['variant']>('default')
  readonly size = input<ButtonVariants['size']>('sm')

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      messageThreadJumpToEndClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiMessageThreadStatus]',
  hostDirectives: [{ directive: MessageThreadStatusPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'message-thread-status', '[class]': 'computedClass()' },
})
class MessageThreadStatus {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(messageThreadStatusClassName, this.userClass()),
  )
}

export {
  MessageThread,
  MessageThreadAuthor,
  MessageThreadBody,
  MessageThreadBranchCount,
  MessageThreadBranchNext,
  MessageThreadBranchPrevious,
  MessageThreadBranches,
  MessageThreadContent,
  MessageThreadDateSeparator,
  MessageThreadJumpToEnd,
  MessageThreadMessage,
  MessageThreadStatus,
  MessageThreadTime,
  MessageThreadUnreadMarker,
  MessageThreadViewport,
}
