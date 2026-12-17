import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { PromptInput as PromptInputPrimitive } from '@hamur/ui-solid/prompt-input'
import type {
  PromptInputInputProps,
  PromptInputRootProps,
  PromptInputSubmitProps,
} from '@hamur/ui-solid/prompt-input'
import type { VariantProps } from 'class-variance-authority'
import {
  promptInputClassName,
  promptInputInputClassName,
  promptInputSendIconClassName,
  promptInputStopIconClassName,
  promptInputSubmitClassName,
} from '../styles/prompt-input.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

// lucide's icons, inline and hidden from assistive technology (10 · As built, BN-309).
function SvgIcon(props: ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      {...props}
    />
  )
}

function PromptInput(props: PromptInputRootProps) {
  const rest = omit(props, 'class')
  return (
    <PromptInputPrimitive.Root
      data-slot="prompt-input"
      class={cn(promptInputClassName, props.class)}
      {...rest}
    />
  )
}

function PromptInputInput(props: PromptInputInputProps) {
  const rest = omit(props, 'class')
  return (
    <PromptInputPrimitive.Input
      data-slot="prompt-input-input"
      class={cn(promptInputInputClassName, props.class)}
      {...rest}
    />
  )
}

function PromptInputSubmit(props: PromptInputSubmitProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <PromptInputPrimitive.Submit
      data-slot="prompt-input-submit"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'default', size: props.size ?? 'icon' }),
        promptInputSubmitClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <>
          <SvgIcon class={promptInputSendIconClassName}>
            <path d="m5 12 7-7 7 7" />
            <path d="M12 19V5" />
          </SvgIcon>
          <SvgIcon class={promptInputStopIconClassName}>
            <rect width="14" height="14" x="5" y="5" rx="2" />
          </SvgIcon>
        </>
      )}
    </PromptInputPrimitive.Submit>
  )
}

export { PromptInput, PromptInputInput, PromptInputSubmit }
