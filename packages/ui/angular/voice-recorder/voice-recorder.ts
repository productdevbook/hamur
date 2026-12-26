import { Directive, computed, input } from '@angular/core'
import type { VariantProps } from 'class-variance-authority'
import {
  VoiceRecorderRoot as VoiceRecorderRootPrimitive,
  VoiceRecorderTrigger as VoiceRecorderTriggerPrimitive,
  VoiceRecorderPause as VoiceRecorderPausePrimitive,
  VoiceRecorderCancel as VoiceRecorderCancelPrimitive,
  VoiceRecorderTime as VoiceRecorderTimePrimitive,
  VoiceRecorderWaveform as VoiceRecorderWaveformPrimitive,
  VoiceRecorderAudio as VoiceRecorderAudioPrimitive,
  VoiceRecorderError as VoiceRecorderErrorPrimitive,
  VoiceRecorderStatus as VoiceRecorderStatusPrimitive,
} from '@hamur/ui-angular/voice-recorder'
import {
  voiceRecorderAudioClassName,
  voiceRecorderCancelClassName,
  voiceRecorderClassName,
  voiceRecorderErrorClassName,
  voiceRecorderPauseClassName,
  voiceRecorderStatusClassName,
  voiceRecorderTimeClassName,
  voiceRecorderTriggerClassName,
  voiceRecorderWaveformClassName,
} from '../../styles/voice-recorder.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiVoiceRecorder]',
  hostDirectives: [
    {
      directive: VoiceRecorderRootPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'mode',
        'cancelDistance',
        'lockDistance',
        'minDuration',
        'maxDuration',
        'warningTime',
        'mimeType',
        'constraints',
        'bitsPerSecond',
        'bars',
        'disabled',
        'required',
        'name',
        'form',
        'locale',
        'labels',
        'actionsRef',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'statusChange', 'error'],
    },
  ],
  host: { 'data-slot': 'voice-recorder', '[class]': 'computedClass()' },
})
class VoiceRecorder {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(voiceRecorderClassName, this.userClass()))
}

@Directive({
  selector: '[uiVoiceRecorderTrigger]',
  hostDirectives: [
    {
      directive: VoiceRecorderTriggerPrimitive,
      inputs: [
        'nativeButton',
        'focusableWhenDisabled',
        'aria-label',
        'aria-labelledby',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'voice-recorder-trigger', '[class]': 'computedClass()' },
})
class VoiceRecorderTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly variant = input<ButtonVariants['variant']>('default')
  readonly size = input<ButtonVariants['size']>('icon-sm')

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      voiceRecorderTriggerClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiVoiceRecorderPause]',
  hostDirectives: [
    {
      directive: VoiceRecorderPausePrimitive,
      inputs: [
        'nativeButton',
        'focusableWhenDisabled',
        'aria-label',
        'aria-labelledby',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'voice-recorder-pause', '[class]': 'computedClass()' },
})
class VoiceRecorderPause {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('icon-sm')

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      voiceRecorderPauseClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiVoiceRecorderCancel]',
  hostDirectives: [
    {
      directive: VoiceRecorderCancelPrimitive,
      inputs: [
        'nativeButton',
        'focusableWhenDisabled',
        'aria-label',
        'aria-labelledby',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'voice-recorder-cancel', '[class]': 'computedClass()' },
})
class VoiceRecorderCancel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-sm')

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      voiceRecorderCancelClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiVoiceRecorderTime]',
  hostDirectives: [
    { directive: VoiceRecorderTimePrimitive, inputs: ['type', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'voice-recorder-time', '[class]': 'computedClass()' },
})
class VoiceRecorderTime {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(voiceRecorderTimeClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiVoiceRecorderWaveform]',
  hostDirectives: [{ directive: VoiceRecorderWaveformPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'voice-recorder-waveform', '[class]': 'computedClass()' },
})
class VoiceRecorderWaveform {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(voiceRecorderWaveformClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiVoiceRecorderAudio]',
  hostDirectives: [{ directive: VoiceRecorderAudioPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'voice-recorder-audio', '[class]': 'computedClass()' },
})
class VoiceRecorderAudio {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(voiceRecorderAudioClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiVoiceRecorderError]',
  hostDirectives: [{ directive: VoiceRecorderErrorPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'voice-recorder-error', '[class]': 'computedClass()' },
})
class VoiceRecorderError {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(voiceRecorderErrorClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiVoiceRecorderStatus]',
  hostDirectives: [{ directive: VoiceRecorderStatusPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'voice-recorder-status', '[class]': 'computedClass()' },
})
class VoiceRecorderStatus {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(voiceRecorderStatusClassName, this.userClass()),
  )
}

export {
  VoiceRecorder,
  VoiceRecorderAudio,
  VoiceRecorderCancel,
  VoiceRecorderError,
  VoiceRecorderPause,
  VoiceRecorderStatus,
  VoiceRecorderTime,
  VoiceRecorderTrigger,
  VoiceRecorderWaveform,
}
