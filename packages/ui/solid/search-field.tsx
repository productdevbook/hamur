import { omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { SearchField as SearchFieldPrimitive } from '@hamur/ui-solid/search-field'
import type {
  SearchFieldClearProps,
  SearchFieldIconProps,
  SearchFieldInputProps,
  SearchFieldRootProps,
} from '@hamur/ui-solid/search-field'
import type { VariantProps } from 'class-variance-authority'
import {
  searchFieldClassName,
  searchFieldClearClassName,
  searchFieldIconClassName,
  searchFieldIconSvgClassName,
  searchFieldInputClassName,
} from '../styles/search-field.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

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

function SearchField(props: SearchFieldRootProps) {
  const rest = omit(props, 'class')
  return (
    <SearchFieldPrimitive.Root
      data-slot="search-field"
      class={cn(searchFieldClassName, props.class)}
      {...rest}
    />
  )
}

function SearchFieldInput(props: SearchFieldInputProps) {
  const rest = omit(props, 'class')
  return (
    <SearchFieldPrimitive.Input
      data-slot="search-field-input"
      class={cn(searchFieldInputClassName, props.class)}
      {...rest}
    />
  )
}

function SearchFieldIcon(props: SearchFieldIconProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <SearchFieldPrimitive.Icon
      data-slot="search-field-icon"
      class={cn(searchFieldIconClassName, props.class)}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon class={searchFieldIconSvgClassName}>
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </SvgIcon>
      )}
    </SearchFieldPrimitive.Icon>
  )
}

function SearchFieldClear(props: SearchFieldClearProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size', 'children')
  return (
    <SearchFieldPrimitive.Clear
      data-slot="search-field-clear"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'ghost', size: props.size ?? 'icon-xs' }),
        searchFieldClearClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <SvgIcon>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </SvgIcon>
      )}
    </SearchFieldPrimitive.Clear>
  )
}

export { SearchField, SearchFieldClear, SearchFieldIcon, SearchFieldInput }
