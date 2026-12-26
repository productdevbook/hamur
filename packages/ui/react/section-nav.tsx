'use client'

import { SectionNav as SectionNavPrimitive } from '@hamur/ui-react/section-nav'
import {
  sectionNavClassName,
  sectionNavListClassName,
  sectionNavItemClassName,
  sectionNavLinkClassName,
  sectionNavIndicatorClassName,
} from '../styles/section-nav.ts'
import { cn } from '../styles/utils.ts'

function SectionNav({ className, ...props }: SectionNavPrimitive.Root.Props) {
  return (
    <SectionNavPrimitive.Root
      data-slot="section-nav"
      className={
        typeof className === 'function'
          ? (state) => cn(sectionNavClassName, className(state))
          : cn(sectionNavClassName, className)
      }
      {...props}
    />
  )
}

function SectionNavList({ className, ...props }: SectionNavPrimitive.List.Props) {
  return (
    <SectionNavPrimitive.List
      data-slot="section-nav-list"
      className={
        typeof className === 'function'
          ? (state) => cn(sectionNavListClassName, className(state))
          : cn(sectionNavListClassName, className)
      }
      {...props}
    />
  )
}

function SectionNavItem({ className, ...props }: SectionNavPrimitive.Item.Props) {
  return (
    <SectionNavPrimitive.Item
      data-slot="section-nav-item"
      className={
        typeof className === 'function'
          ? (state) => cn(sectionNavItemClassName, className(state))
          : cn(sectionNavItemClassName, className)
      }
      {...props}
    />
  )
}

function SectionNavLink({ className, ...props }: SectionNavPrimitive.Link.Props) {
  return (
    <SectionNavPrimitive.Link
      data-slot="section-nav-item-link"
      className={
        typeof className === 'function'
          ? (state) => cn(sectionNavLinkClassName, className(state))
          : cn(sectionNavLinkClassName, className)
      }
      {...props}
    />
  )
}

function SectionNavIndicator({ className, ...props }: SectionNavPrimitive.Indicator.Props) {
  return (
    <SectionNavPrimitive.Indicator
      data-slot="section-nav-indicator"
      className={
        typeof className === 'function'
          ? (state) => cn(sectionNavIndicatorClassName, className(state))
          : cn(sectionNavIndicatorClassName, className)
      }
      {...props}
    />
  )
}

export { SectionNav, SectionNavList, SectionNavItem, SectionNavLink, SectionNavIndicator }
