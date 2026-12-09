import { merge, omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { useRender } from '@hamur/ui-solid/use-render'
import type { VariantProps } from 'class-variance-authority'
import {
  buttonGroupSeparatorClassName,
  buttonGroupTextClassName,
  buttonGroupVariants,
} from '../styles/button-group.ts'
import { cn } from '../styles/utils.ts'
import { Separator } from './separator.tsx'

function ButtonGroup(props: ComponentProps<'div'> & VariantProps<typeof buttonGroupVariants>) {
  const rest = omit(props, 'class', 'orientation')
  return (
    <div
      role="group"
      data-slot="button-group"
      data-orientation={props.orientation}
      class={cn(buttonGroupVariants({ orientation: props.orientation }), props.class)}
      {...rest}
    />
  )
}

type ButtonGroupTextState = { slot: string }

function ButtonGroupText(
  props: Omit<ComponentProps<'div'>, 'ref'> &
    Pick<useRender.Parameters<ButtonGroupTextState, HTMLDivElement, undefined>, 'ref' | 'render'>,
) {
  const rest = omit(props, 'class', 'render', 'ref')
  return useRender({
    defaultTagName: 'div',
    props: merge(rest, {
      get class() {
        return cn(buttonGroupTextClassName, props.class)
      },
    }),
    get render() {
      return props.render
    },
    get ref() {
      return props.ref
    },
    state: {
      slot: 'button-group-text',
    },
  })
}

function ButtonGroupSeparator(props: ComponentProps<typeof Separator>) {
  const rest = omit(props, 'class', 'orientation')
  return (
    <Separator
      data-slot="button-group-separator"
      orientation={props.orientation ?? 'vertical'}
      class={cn(buttonGroupSeparatorClassName, props.class)}
      {...rest}
    />
  )
}

export { ButtonGroup, ButtonGroupSeparator, ButtonGroupText, buttonGroupVariants }
