import { Component, Directive, computed, input } from '@angular/core'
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

@Component({
  selector: '[uiStoriesAutoplayControl]',
  hostDirectives: [
    {
      directive: StoriesAutoplayControlPrimitive,
      inputs: ['nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'stories-autoplay-control', '[class]': 'computedClass()' },
  template: `<ng-content>
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      data-icon="play"
    >
      <path
        d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"
      />
    </svg>
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      data-icon="pause"
    >
      <rect x="14" y="3" width="5" height="18" rx="1" />
      <rect x="5" y="3" width="5" height="18" rx="1" />
    </svg>
  </ng-content>`,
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

@Component({
  selector: '[uiStoriesMuteButton]',
  hostDirectives: [
    { directive: StoriesMuteButtonPrimitive, inputs: ['nativeButton', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'stories-mute-button', '[class]': 'computedClass()' },
  template: `<ng-content>
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      data-icon="volume"
    >
      <path
        d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298zM16 9a5 5 0 0 1 0 6M19.364 18.364a9 9 0 0 0 0-12.728"
      />
    </svg>
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      data-icon="muted"
    >
      <path
        d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298zM22 9 16 15M16 9 22 15"
      />
    </svg>
  </ng-content>`,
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

@Component({
  selector: '[uiStoriesPrevious]',
  hostDirectives: [
    { directive: StoriesPreviousPrimitive, inputs: ['nativeButton', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'stories-previous', '[class]': 'computedClass()' },
  template: `<ng-content>
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      data-icon="previous"
    >
      <path d="m15 18-6-6 6-6" />
    </svg>
  </ng-content>`,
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

@Component({
  selector: '[uiStoriesNext]',
  hostDirectives: [
    { directive: StoriesNextPrimitive, inputs: ['nativeButton', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'stories-next', '[class]': 'computedClass()' },
  template: `<ng-content>
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      data-icon="next"
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  </ng-content>`,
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
