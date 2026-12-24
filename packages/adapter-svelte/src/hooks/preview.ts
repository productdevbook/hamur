import type { PreviewMode } from "hamur/app"
import { usePreviewMode as previewModeOf } from "hamur/app"
import { useHeldApp } from "./held-app.ts"

/** Preview mode: enabled by the payload's `draft` or by `?preview=true` on the first URL; `state` is the app's own store for preview values. */
export function usePreviewMode(): PreviewMode {
  return previewModeOf(useHeldApp())
}
