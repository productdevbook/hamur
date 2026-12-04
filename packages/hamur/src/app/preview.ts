import type { AppContext } from "./app.ts"

/** The `useState` key that holds preview mode for the session's navigations. */
export const PREVIEW_STATE = "hamur:preview"

export interface PreviewMode {
  readonly enabled: boolean
  /** The app's own store for preview values (a CMS token). */
  state: Record<string, unknown>
}

interface StoredPreview {
  enabled: boolean
  /** The server answered the first page as a draft request (`payload.draft`). */
  draft: boolean
  state: Record<string, unknown>
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/**
 * Called once per app context: by the server for a draft request, and by the client at start with the payload's `draft`
 * and the first URL, where `?preview=true` enables preview mode in the browser alone.
 */
export function startPreviewMode(app: AppContext, draft: boolean, url?: URL): void {
  const kept = app.state.get<StoredPreview>(PREVIEW_STATE)
  const enabled = draft || url?.searchParams.get("preview") === "true"
  if (!enabled && kept === undefined) return
  app.state.set(PREVIEW_STATE, {
    enabled,
    draft,
    state: isRecord(kept?.state) ? kept.state : {},
  } satisfies StoredPreview)
}

/** Whether preview mode is enabled; an app without state, or none recorded, is not in preview mode. Reads without writing. */
export function isPreviewMode(app: Pick<AppContext, "state"> | undefined): boolean {
  const stored = app?.state?.get?.<StoredPreview>(PREVIEW_STATE)
  return typeof stored === "object" && stored !== null && stored.enabled === true
}

/** True in the browser while the first payload said `draft`; `ctx.draft` of a `load` there. */
export function previewDraft(app: AppContext): boolean {
  return app.state.get<StoredPreview>(PREVIEW_STATE)?.draft === true
}

/** Preview mode of the app: enabled by the payload's `draft` or by `?preview=true` on the first URL; it never turns draft mode on at the server. */
export function usePreviewMode(app: AppContext): PreviewMode {
  let stored: unknown = app.state.use<StoredPreview>(PREVIEW_STATE, () => ({ enabled: false, draft: false, state: {} }))
  if (!isRecord(stored) || !isRecord(stored.state))
    app.state.set(PREVIEW_STATE, (stored = { enabled: false, draft: false, state: {} } satisfies StoredPreview))
  const { state } = stored as StoredPreview
  return {
    get enabled() {
      return (stored as StoredPreview).enabled === true
    },
    state,
  }
}
