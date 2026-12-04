import type { Snippet } from "svelte"
import type { FacadeTriggerName } from "../runtime/facades.ts"

export {
  checkFacadeTrigger,
  facadeEvents,
  facadeModel,
  facadeTree,
  googleAnalyticsPageView,
  googleTagManagerPageView,
  styleText,
  triggerOption,
  wantsAutoplay,
} from "../runtime/facades.ts"
export type {
  FacadeChild,
  FacadeSource,
  FacadeState,
  CrispFacadeProps,
  IntercomFacadeProps,
  MapsFacadeProps,
  VimeoFacadeProps,
  YouTubeFacadeProps,
} from "../runtime/facades.ts"

/** The props every facade takes; `children` is the placeholder, which replaces the default thumbnail. */
export interface FacadeProps {
  /** `"click"` (default), `"visible"`, `"mouseover"` or a `Promise` that resolves when the script should load. */
  trigger?: FacadeTriggerName | Promise<void>
  children?: Snippet
  loading?: Snippet
  error?: Snippet
}
