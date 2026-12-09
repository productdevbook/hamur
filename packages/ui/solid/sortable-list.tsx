import { For, omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { SortableList as SortableListPrimitive } from '@hamur/ui-solid/sortable-list'
import type {
  SortableListHandleProps,
  SortableListItemProps,
  SortableListListProps,
  SortableListMoveButtonProps,
  SortableListRootProps,
} from '@hamur/ui-solid/sortable-list'
import {
  sortableListClassName,
  sortableListHandleClassName,
  sortableListHorizontalIconClassName,
  sortableListIconClassName,
  sortableListItemClassName,
  sortableListListClassName,
  sortableListMoveButtonClassName,
  sortableListMoveHorizontalIconClassName,
  sortableListVerticalIconClassName,
} from '../styles/sortable-list.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type SortableListMoveTarget = SortableListMoveButtonProps['to']

const verticalDots = [
  [9, 12],
  [9, 5],
  [9, 19],
  [15, 12],
  [15, 5],
  [15, 19],
]
const horizontalDots = [
  [12, 9],
  [19, 9],
  [5, 9],
  [12, 15],
  [19, 15],
  [5, 15],
]

const moveIcons: Record<SortableListMoveTarget, { vertical: string[]; horizontal: string[] }> = {
  previous: { vertical: ['m18 15-6-6-6 6'], horizontal: ['m15 18-6-6 6-6'] },
  next: { vertical: ['m6 9 6 6 6-6'], horizontal: ['m9 18 6-6-6-6'] },
  first: {
    vertical: ['m17 11-5-5-5 5', 'm17 18-5-5-5 5'],
    horizontal: ['m11 17-5-5 5-5', 'm18 17-5-5 5-5'],
  },
  last: {
    vertical: ['m7 6 5 5 5-5', 'm7 13 5 5 5-5'],
    horizontal: ['m6 17 5-5-5-5', 'm13 17 5-5-5-5'],
  },
}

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
      {...omit(props, 'class')}
      class={cn(sortableListIconClassName, props.class)}
    />
  )
}

function SortableList(props: SortableListRootProps) {
  const rest = omit(props, 'class')
  return (
    <SortableListPrimitive.Root
      data-slot="sortable-list"
      class={cn(sortableListClassName, props.class)}
      {...rest}
    />
  )
}

function SortableListList(props: SortableListListProps) {
  const rest = omit(props, 'class')
  return (
    <SortableListPrimitive.List
      data-slot="sortable-list-list"
      class={cn(sortableListListClassName, props.class)}
      {...rest}
    />
  )
}

function SortableListItem(props: SortableListItemProps) {
  const rest = omit(props, 'class')
  return (
    <SortableListPrimitive.Item
      data-slot="sortable-list-item"
      class={cn(sortableListItemClassName, props.class)}
      {...rest}
    />
  )
}

function SortableListHandle(props: SortableListHandleProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <SortableListPrimitive.Handle
      data-slot="sortable-list-handle"
      class={cn(
        buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
        sortableListHandleClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <>
          <SvgIcon class={sortableListVerticalIconClassName}>
            <For each={verticalDots}>{([cx, cy]) => <circle cx={cx} cy={cy} r="1" />}</For>
          </SvgIcon>
          <SvgIcon class={sortableListHorizontalIconClassName}>
            <For each={horizontalDots}>{([cx, cy]) => <circle cx={cx} cy={cy} r="1" />}</For>
          </SvgIcon>
        </>
      )}
    </SortableListPrimitive.Handle>
  )
}

function SortableListMoveButton(props: SortableListMoveButtonProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <SortableListPrimitive.MoveButton
      data-slot="sortable-list-move-button"
      class={cn(
        buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
        sortableListMoveButtonClassName,
        props.class,
      )}
      {...rest}
    >
      {props.children ?? (
        <>
          <SvgIcon class={sortableListVerticalIconClassName}>
            <For each={moveIcons[props.to].vertical}>{(d) => <path d={d} />}</For>
          </SvgIcon>
          <SvgIcon class={sortableListMoveHorizontalIconClassName}>
            <For each={moveIcons[props.to].horizontal}>{(d) => <path d={d} />}</For>
          </SvgIcon>
        </>
      )}
    </SortableListPrimitive.MoveButton>
  )
}

export {
  SortableList,
  SortableListHandle,
  SortableListItem,
  SortableListList,
  SortableListMoveButton,
}
