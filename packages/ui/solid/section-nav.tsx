import { omit } from 'solid-js'
import { SectionNav as SectionNavPrimitive } from '@hamur/ui-solid/section-nav'
import {
  type SectionNavRootProps,
  type SectionNavListProps,
  type SectionNavItemProps,
  type SectionNavLinkProps,
  type SectionNavIndicatorProps,
} from '@hamur/ui-solid/section-nav'
import {
  sectionNavClassName,
  sectionNavListClassName,
  sectionNavItemClassName,
  sectionNavLinkClassName,
  sectionNavIndicatorClassName,
} from '../styles/section-nav.ts'
import { cn } from '../styles/utils.ts'

function SectionNav(props: SectionNavRootProps) {
  const rest = omit(props, 'class')
  return (
    <SectionNavPrimitive.Root
      data-slot="section-nav"
      class={cn(sectionNavClassName, props.class)}
      {...rest}
    />
  )
}

function SectionNavList(props: SectionNavListProps) {
  const rest = omit(props, 'class')
  return (
    <SectionNavPrimitive.List
      data-slot="section-nav-list"
      class={cn(sectionNavListClassName, props.class)}
      {...rest}
    />
  )
}

function SectionNavItem(props: SectionNavItemProps) {
  const rest = omit(props, 'class')
  return (
    <SectionNavPrimitive.Item
      data-slot="section-nav-item"
      class={cn(sectionNavItemClassName, props.class)}
      {...rest}
    />
  )
}

function SectionNavLink(props: SectionNavLinkProps) {
  const rest = omit(props, 'class')
  return (
    <SectionNavPrimitive.Link
      data-slot="section-nav-item-link"
      class={cn(sectionNavLinkClassName, props.class)}
      {...rest}
    />
  )
}

function SectionNavIndicator(props: SectionNavIndicatorProps) {
  const rest = omit(props, 'class')
  return (
    <SectionNavPrimitive.Indicator
      data-slot="section-nav-indicator"
      class={cn(sectionNavIndicatorClassName, props.class)}
      {...rest}
    />
  )
}

export { SectionNav, SectionNavList, SectionNavItem, SectionNavLink, SectionNavIndicator }
