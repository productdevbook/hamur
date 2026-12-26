import { Directive, computed, input } from '@angular/core'
import type { VariantProps } from 'class-variance-authority'
import {
  StoriesRoot as StoriesRootPrimitive,
  StoriesProgress as StoriesProgressPrimitive,
  StoriesProgressSegment as StoriesProgressSegmentPrimitive,
  StoriesAutoplayControl as StoriesAutoplayControlPrimitive,
  StoriesMuteButton as StoriesMuteButtonPrimitive,
  StoriesViewport as StoriesViewportPrimitive,
  StoriesItem as StoriesItemPrimitive,
  StoriesPrevious as StoriesPreviousPrimitive,
  StoriesNext as StoriesNextPrimitive,
} from '@hamur/ui-angular/stories'
import {
  storiesAutoplayControlClassName,
  storiesClassName,
  storiesItemClassName,
  storiesMuteButtonClassName,
  storiesNextClassName,
  storiesPreviousClassName,
  storiesProgressClassName,
  storiesProgressSegmentClassName,
  storiesViewportClassName,
} from '../../styles/stories.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiStories]',
  hostDirectives: [
    {
      directive: StoriesRootPrimitive,
      inputs: [
        'count',
        'value',
        'defaultValue',
        'playing',
        'defaultPlaying',
        'muted',
        'defaultMuted',
        'duration',
        'labels',
        'actionsRef',
        'className',
        'styleFn',
      ],
      outputs: [
        'valueChange',
        'playingChange',
        'mutedChange',
        'itemSeen',
        'complete',
        'startReached',
      ],
    },
  ],
  host: { 'data-slot': 'stories', '[class]': 'computedClass()' },
})
class Stories {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(storiesClassName, this.userClass()))
}

@Directive({
  selector: '[uiStoriesProgress]',
  hostDirectives: [{ directive: StoriesProgressPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'stories-progress', '[class]': 'computedClass()' },
})
class StoriesProgress {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(storiesProgressClassName, this.userClass()))
}

@Directive({
  selector: '[uiStoriesProgressSegment]',
  hostDirectives: [
    { directive: StoriesProgressSegmentPrimitive, inputs: ['index', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'stories-progress-segment', '[class]': 'computedClass()' },
})
class StoriesProgressSegment {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(storiesProgressSegmentClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiStoriesAutoplayControl]',
  hostDirectives: [
    {
      directive: StoriesAutoplayControlPrimitive,
      inputs: ['nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'stories-autoplay-control', '[class]': 'computedClass()' },
})
class StoriesAutoplayControl {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-sm')

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      storiesAutoplayControlClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiStoriesMuteButton]',
  hostDirectives: [
    { directive: StoriesMuteButtonPrimitive, inputs: ['nativeButton', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'stories-mute-button', '[class]': 'computedClass()' },
})
class StoriesMuteButton {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-sm')

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      storiesMuteButtonClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiStoriesViewport]',
  hostDirectives: [{ directive: StoriesViewportPrimitive, inputs: ['id', 'className', 'styleFn'] }],
  host: { 'data-slot': 'stories-viewport', '[class]': 'computedClass()' },
})
class StoriesViewport {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(storiesViewportClassName, this.userClass()))
}

@Directive({
  selector: '[uiStoriesItem]',
  hostDirectives: [
    { directive: StoriesItemPrimitive, inputs: ['index', 'duration', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'stories-item', '[class]': 'computedClass()' },
})
class StoriesItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(storiesItemClassName, this.userClass()))
}

@Directive({
  selector: '[uiStoriesPrevious]',
  hostDirectives: [
    { directive: StoriesPreviousPrimitive, inputs: ['nativeButton', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'stories-previous', '[class]': 'computedClass()' },
})
class StoriesPrevious {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-sm')

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      storiesPreviousClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiStoriesNext]',
  hostDirectives: [
    { directive: StoriesNextPrimitive, inputs: ['nativeButton', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'stories-next', '[class]': 'computedClass()' },
})
class StoriesNext {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-sm')

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      storiesNextClassName,
      this.userClass(),
    ),
  )
}

export {
  Stories,
  StoriesAutoplayControl,
  StoriesItem,
  StoriesMuteButton,
  StoriesNext,
  StoriesPrevious,
  StoriesProgress,
  StoriesProgressSegment,
  StoriesViewport,
}
