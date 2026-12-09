import type { MenubarOrientation, MenubarState } from '@hamur/ui-dom/popups/menubar'
import type { PartProps } from '../internals/primitive.svelte'

export type { MenubarState }

export interface MenubarProps extends Omit<PartProps<MenubarState>, 'ref'> {
  ref?: HTMLDivElement | null | undefined
  /** Whether the menubar is modal. */
  modal?: boolean | undefined
  /** Whether the whole menubar is disabled. */
  disabled?: boolean | undefined
  /** The orientation of the menubar. */
  orientation?: MenubarOrientation | undefined
  /** Whether to loop keyboard focus back to the first item at the end of the list. */
  loopFocus?: boolean | undefined
  id?: string | undefined
}

/** The generated Root takes the Menubar's props. */
export type MenubarRootProps = MenubarProps
