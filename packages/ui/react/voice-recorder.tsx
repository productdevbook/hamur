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
  children,
  ...props
}: VoiceRecorderPrimitive.Trigger.Props & ButtonVariants) {
  return (
    <VoiceRecorderPrimitive.Trigger
      data-slot="voice-recorder-trigger"
      className={cn(buttonVariants({ variant, size }), voiceRecorderTriggerClassName, className)}
      {...props}
    >
      {children ?? (
        <>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="currentColor"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            data-icon="record"
          >
            <path d="M12 5a7 7 0 1 0 0 14 7 7 0 1 0 0-14" />
          </svg>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="currentColor"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            data-icon="stop"
          >
            <path d="M6 6h12v12H6z" />
          </svg>
        </>
      )}
    </VoiceRecorderPrimitive.Trigger>
  )
}

function VoiceRecorderPause({
  className,
  variant = 'outline',
  size = 'icon-sm',
  children,
  ...props
}: VoiceRecorderPrimitive.Pause.Props & ButtonVariants) {
  return (
    <VoiceRecorderPrimitive.Pause
      data-slot="voice-recorder-pause"
      className={cn(buttonVariants({ variant, size }), voiceRecorderPauseClassName, className)}
      {...props}
    >
      {children ?? (
        <>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            data-icon="pause"
          >
            <rect x="14" y="3" width="5" height="18" rx="1" />
            <rect x="5" y="3" width="5" height="18" rx="1" />
          </svg>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            data-icon="play"
          >
            <path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" />
          </svg>
        </>
      )}
    </VoiceRecorderPrimitive.Pause>
  )
}

function VoiceRecorderCancel({
  className,
  variant = 'ghost',
  size = 'icon-sm',
  children,
  ...props
}: VoiceRecorderPrimitive.Cancel.Props & ButtonVariants) {
  return (
    <VoiceRecorderPrimitive.Cancel
      data-slot="voice-recorder-cancel"
      className={cn(buttonVariants({ variant, size }), voiceRecorderCancelClassName, className)}
      {...props}
    >
      {children ?? (
        <>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            data-icon="cancel"
          >
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </>
      )}
    </VoiceRecorderPrimitive.Cancel>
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
