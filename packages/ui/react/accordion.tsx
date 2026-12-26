'use client'

import type * as React from 'react'
import { Accordion as AccordionPrimitive } from '@hamur/ui-react/accordion'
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
function SvgIcon({ children, ...props }: React.ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}

function Accordion({ className, ...props }: AccordionPrimitive.Root.Props) {
  return (
    <AccordionPrimitive.Root
      data-slot="accordion"
      className={cn(accordionClassName, className)}
      {...props}
    />
  )
}

function AccordionItem({ className, ...props }: AccordionPrimitive.Item.Props) {
  return (
    <AccordionPrimitive.Item
      data-slot="accordion-item"
      className={cn(accordionItemClassName, className)}
      {...props}
    />
  )
}

function AccordionTrigger({
  className,
  children,
  headerRender,
  ...props
}: AccordionPrimitive.Trigger.Props & { headerRender?: AccordionPrimitive.Header.Props['render'] }) {
  return (
    <AccordionPrimitive.Header render={headerRender} className={accordionHeaderClassName}>
      <AccordionPrimitive.Trigger
        data-slot="accordion-trigger"
        className={cn(accordionTriggerClassName, className)}
        {...props}
      >
        {children}
        <SvgIcon data-slot="accordion-trigger-icon" className={accordionTriggerIconClassName}>
          <path d="m6 9 6 6 6-6" />
        </SvgIcon>
        <SvgIcon data-slot="accordion-trigger-icon" className={accordionTriggerOpenIconClassName}>
          <path d="m18 15-6-6-6 6" />
        </SvgIcon>
      </AccordionPrimitive.Trigger>
    </AccordionPrimitive.Header>
  )
}

// As in base-vega, `className` goes to the panel's inner `<div>`; the panel keeps its own classes.
function AccordionContent({ className, children, ...props }: AccordionPrimitive.Panel.Props) {
  return (
    <AccordionPrimitive.Panel
      data-slot="accordion-content"
      className={accordionContentClassName}
      {...props}
    >
      <div className={cn(accordionContentInnerClassName, className)}>{children}</div>
    </AccordionPrimitive.Panel>
  )
}

export { Accordion, AccordionContent, AccordionItem, AccordionTrigger }
