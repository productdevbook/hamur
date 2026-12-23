import { createComponent, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { STICKY_CSS } from '@hamur/ui-core'
import { useCSPContext } from '../csp-provider'
import type { PartProps } from '../internals/Element'
import { saveBarParts } from './SaveBarRoot'

/**
 * The region with the message and the buttons, `inert` while there is nothing to save.
 * Renders a `<div>` element.
 */
export function SaveBarBar(props: SaveBarBarProps): JSX.Element {
  const csp = useCSPContext()
  return (
    <>
      <Show when={!csp().disableStyleElements}>
        <style nonce={csp().nonce} innerHTML={STICKY_CSS} />
      </Show>
      {createComponent(saveBarParts.Bar, props as never)}
    </>
  )
}

export interface SaveBarBarState {
  /**
   * Whether there are unsaved changes.
   */
  dirty: boolean
  /**
   * Whether a save is running.
   */
  pending: boolean
  /**
   * Whether the last save failed.
   */
  failed: boolean
  /**
   * Whether there is nothing to save.
   */
  hidden: boolean
  /**
   * Whether the bar is shifted from its place to hold its edge.
   */
  stuck: boolean
}

export interface SaveBarBarProps
  extends
    PartProps<SaveBarBarState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children' | 'hidden'> {}

export namespace SaveBarBar {
  export type State = SaveBarBarState
  export type Props = SaveBarBarProps
}

/**
 * The visually hidden region that announces unsaved changes and the result of a save. Render it
 * beside the Bar.
 * Renders a `<div>` element.
 */
export function SaveBarStatus(props: SaveBarStatusProps): JSX.Element {
  return createComponent(saveBarParts.Status, props as never)
}

export interface SaveBarStatusState {}

export interface SaveBarStatusProps
  extends
    PartProps<SaveBarStatusState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace SaveBarStatus {
  export type State = SaveBarStatusState
  export type Props = SaveBarStatusProps
}

/**
 * Validates and saves the changes.
 * Renders a `<button>` element.
 */
export function SaveBarSave(props: SaveBarSaveProps): JSX.Element {
  return createComponent(saveBarParts.Save, props as never)
}

export interface SaveBarSaveState {
  /**
   * Whether there are unsaved changes.
   */
  dirty: boolean
  /**
   * Whether a save is running.
   */
  pending: boolean
  /**
   * Whether the last save failed.
   */
  failed: boolean
}

export interface SaveBarSaveProps
  extends
    PartProps<SaveBarSaveState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace SaveBarSave {
  export type State = SaveBarSaveState
  export type Props = SaveBarSaveProps
}

/**
 * Puts the last saved values back.
 * Renders a `<button>` element.
 */
export function SaveBarDiscard(props: SaveBarDiscardProps): JSX.Element {
  return createComponent(saveBarParts.Discard, props as never)
}

export interface SaveBarDiscardState {
  /**
   * Whether there are unsaved changes.
   */
  dirty: boolean
  /**
   * Whether a save is running.
   */
  pending: boolean
}

export interface SaveBarDiscardProps
  extends
    PartProps<SaveBarDiscardState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace SaveBarDiscard {
  export type State = SaveBarDiscardState
  export type Props = SaveBarDiscardProps
}
