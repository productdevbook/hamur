'use client'

import type { VariantProps } from 'class-variance-authority'
import { VoiceRecorder as VoiceRecorderPrimitive } from '@hamur/ui-react/voice-recorder'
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

function VoiceRecorder({ className, ...props }: VoiceRecorderPrimitive.Root.Props) {
  return (
    <VoiceRecorderPrimitive.Root
      data-slot="voice-recorder"
      className={cn(voiceRecorderClassName, className)}
      {...props}
    />
  )
}

function VoiceRecorderTrigger({
  className,
  variant = 'default',
  size = 'icon-sm',
  ...props
}: VoiceRecorderPrimitive.Trigger.Props & ButtonVariants) {
  return (
    <VoiceRecorderPrimitive.Trigger
      data-slot="voice-recorder-trigger"
      className={cn(buttonVariants({ variant, size }), voiceRecorderTriggerClassName, className)}
      {...props}
    />
  )
}

function VoiceRecorderPause({
  className,
  variant = 'outline',
  size = 'icon-sm',
  ...props
}: VoiceRecorderPrimitive.Pause.Props & ButtonVariants) {
  return (
    <VoiceRecorderPrimitive.Pause
      data-slot="voice-recorder-pause"
      className={cn(buttonVariants({ variant, size }), voiceRecorderPauseClassName, className)}
      {...props}
    />
  )
}

function VoiceRecorderCancel({
  className,
  variant = 'ghost',
  size = 'icon-sm',
  ...props
}: VoiceRecorderPrimitive.Cancel.Props & ButtonVariants) {
  return (
    <VoiceRecorderPrimitive.Cancel
      data-slot="voice-recorder-cancel"
      className={cn(buttonVariants({ variant, size }), voiceRecorderCancelClassName, className)}
      {...props}
    />
  )
}

function VoiceRecorderTime({ className, ...props }: VoiceRecorderPrimitive.Time.Props) {
  return (
    <VoiceRecorderPrimitive.Time
      data-slot="voice-recorder-time"
      className={cn(voiceRecorderTimeClassName, className)}
      {...props}
    />
  )
}

function VoiceRecorderWaveform({ className, ...props }: VoiceRecorderPrimitive.Waveform.Props) {
  return (
    <VoiceRecorderPrimitive.Waveform
      data-slot="voice-recorder-waveform"
      className={cn(voiceRecorderWaveformClassName, className)}
      {...props}
    />
  )
}

function VoiceRecorderAudio({ className, ...props }: VoiceRecorderPrimitive.Audio.Props) {
  return (
    <VoiceRecorderPrimitive.Audio
      data-slot="voice-recorder-audio"
      className={cn(voiceRecorderAudioClassName, className)}
      {...props}
    />
  )
}

function VoiceRecorderError({ className, ...props }: VoiceRecorderPrimitive.Error.Props) {
  return (
    <VoiceRecorderPrimitive.Error
      data-slot="voice-recorder-error"
      className={cn(voiceRecorderErrorClassName, className)}
      {...props}
    />
  )
}

function VoiceRecorderStatus({ className, ...props }: VoiceRecorderPrimitive.Status.Props) {
  return (
    <VoiceRecorderPrimitive.Status
      data-slot="voice-recorder-status"
      className={cn(voiceRecorderStatusClassName, className)}
      {...props}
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
