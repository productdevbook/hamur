import { omit } from 'solid-js'
import type { VariantProps } from 'class-variance-authority'
import { VoiceRecorder as VoiceRecorderPrimitive } from '@hamur/ui-solid/voice-recorder'
import type {
  VoiceRecorderAudioProps,
  VoiceRecorderCancelProps,
  VoiceRecorderErrorProps,
  VoiceRecorderPauseProps,
  VoiceRecorderRootProps,
  VoiceRecorderStatusProps,
  VoiceRecorderTimeProps,
  VoiceRecorderTriggerProps,
  VoiceRecorderWaveformProps,
} from '@hamur/ui-solid/voice-recorder'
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
} from '../styles/voice-recorder.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

function VoiceRecorder(props: VoiceRecorderRootProps) {
  const rest = omit(props, 'class')
  return (
    <VoiceRecorderPrimitive.Root
      data-slot="voice-recorder"
      class={cn(voiceRecorderClassName, props.class)}
      {...rest}
    />
  )
}

function VoiceRecorderTrigger(props: VoiceRecorderTriggerProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <VoiceRecorderPrimitive.Trigger
      data-slot="voice-recorder-trigger"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'default', size: props.size ?? 'icon-sm' }),
        voiceRecorderTriggerClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function VoiceRecorderPause(props: VoiceRecorderPauseProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <VoiceRecorderPrimitive.Pause
      data-slot="voice-recorder-pause"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'icon-sm' }),
        voiceRecorderPauseClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function VoiceRecorderCancel(props: VoiceRecorderCancelProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <VoiceRecorderPrimitive.Cancel
      data-slot="voice-recorder-cancel"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-sm' }),
        voiceRecorderCancelClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function VoiceRecorderTime(props: VoiceRecorderTimeProps) {
  const rest = omit(props, 'class')
  return (
    <VoiceRecorderPrimitive.Time
      data-slot="voice-recorder-time"
      class={cn(voiceRecorderTimeClassName, props.class)}
      {...rest}
    />
  )
}

function VoiceRecorderWaveform(props: VoiceRecorderWaveformProps) {
  const rest = omit(props, 'class')
  return (
    <VoiceRecorderPrimitive.Waveform
      data-slot="voice-recorder-waveform"
      class={cn(voiceRecorderWaveformClassName, props.class)}
      {...rest}
    />
  )
}

function VoiceRecorderAudio(props: VoiceRecorderAudioProps) {
  const rest = omit(props, 'class')
  return (
    <VoiceRecorderPrimitive.Audio
      data-slot="voice-recorder-audio"
      class={cn(voiceRecorderAudioClassName, props.class)}
      {...rest}
    />
  )
}

function VoiceRecorderError(props: VoiceRecorderErrorProps) {
  const rest = omit(props, 'class')
  return (
    <VoiceRecorderPrimitive.Error
      data-slot="voice-recorder-error"
      class={cn(voiceRecorderErrorClassName, props.class)}
      {...rest}
    />
  )
}

function VoiceRecorderStatus(props: VoiceRecorderStatusProps) {
  const rest = omit(props, 'class')
  return (
    <VoiceRecorderPrimitive.Status
      data-slot="voice-recorder-status"
      class={cn(voiceRecorderStatusClassName, props.class)}
      {...rest}
    />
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
