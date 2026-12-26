import { omit } from 'solid-js'
import type { ComponentProps, JSX } from '@solidjs/web'
import { Accordion as AccordionPrimitive } from '@hamur/ui-solid/accordion'
import type {
  AccordionHeaderProps,
  AccordionItemProps,
  AccordionPanelProps,
  AccordionRootProps,
  AccordionTriggerProps,
} from '@hamur/ui-solid/accordion'
import {
  accordionClassName,
  accordionContentClassName,
  accordionContentInnerClassName,
  accordionHeaderClassName,
  accordionItemClassName,
  accordionTriggerClassName,
  accordionTriggerIconClassName,
  accordionTriggerOpenIconClassName,
} from '../styles/accordion.ts'
import { cn } from '../styles/utils.ts'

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

function ChevronDownIcon(props: ComponentProps<'svg'>) {
  return (
    <SvgIcon {...props}>
      <path d="m6 9 6 6 6-6" />
    </SvgIcon>
  )
}

function ChevronUpIcon(props: ComponentProps<'svg'>) {
  return (
    <SvgIcon {...props}>
      <path d="m18 15-6-6-6 6" />
    </SvgIcon>
  )
}

function Accordion(props: AccordionRootProps) {
  const rest = omit(props, 'class')
  return (
    <AccordionPrimitive.Root
      data-slot="accordion"
      class={cn(accordionClassName, props.class)}
      {...rest}
    />
  )
}

function AccordionItem(props: AccordionItemProps) {
  const rest = omit(props, 'class')
  return (
    <AccordionPrimitive.Item
      data-slot="accordion-item"
      class={cn(accordionItemClassName, props.class)}
      {...rest}
    />
  )
}

// The trigger's children go in before the chevrons, so they are elements, not a function of the
// trigger's state.
function AccordionTrigger(
  props: Omit<AccordionTriggerProps, 'children'> & {
    children?: JSX.Element
    headerRender?: AccordionHeaderProps['render']
  },
) {
  const rest = omit(props, 'class', 'children', 'headerRender')
  return (
    <AccordionPrimitive.Header render={props.headerRender} class={accordionHeaderClassName}>
      <AccordionPrimitive.Trigger
        data-slot="accordion-trigger"
        class={cn(accordionTriggerClassName, props.class)}
        {...rest}
      >
        {props.children}
        <ChevronDownIcon data-slot="accordion-trigger-icon" class={accordionTriggerIconClassName} />
        <ChevronUpIcon
          data-slot="accordion-trigger-icon"
          class={accordionTriggerOpenIconClassName}
        />
      </AccordionPrimitive.Trigger>
    </AccordionPrimitive.Header>
  )
}

// As in base-vega, `class` goes to the panel's inner `<div>`; the panel keeps its own classes.
function AccordionContent(
  props: Omit<AccordionPanelProps, 'children'> & { children?: JSX.Element },
) {
  const rest = omit(props, 'class', 'children')
  return (
    <AccordionPrimitive.Panel
      data-slot="accordion-content"
      class={accordionContentClassName}
      {...rest}
    >
      <div class={cn(accordionContentInnerClassName, props.class)}>{props.children}</div>
    </AccordionPrimitive.Panel>
  )
}

export { Accordion, AccordionContent, AccordionItem, AccordionTrigger }
