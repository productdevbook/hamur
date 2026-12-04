export const HAMUR_ICON =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 16.5c0-5.5 3.6-9.5 8-9.5s8 4 8 9.5z" fill="currentColor" fill-opacity="0.16" stroke="none"></path><path d="M4 16.5c0-5.5 3.6-9.5 8-9.5s8 4 8 9.5M3 16.5h18M9.5 12v1M14.5 12v1"></path></svg>'

/** The shadow root's sheet, the panel's tokens and the utilities the toolbar uses, in px since `rem` is the page's. */
export const TOOLBAR_CSS = String.raw`
:host {
  all: initial;
  position: fixed;
  z-index: 2147483646;
  --app: #f5f4f2; --raised: #ffffff; --hover: #f6f5f3; --active: #f0efee; --line: #e8e6e5;
  --fg: #222120; --fg-2: #5b5956; --accent: #db5e29; --red: #cf4445;
  --hairline: rgba(255,248,240,0.08);
  color-scheme: light;
}
@media (prefers-color-scheme: dark) {
  :host {
    --app: #121110; --raised: #1f1e1d; --hover: #21201f; --active: #252423; --line: #272725;
    --fg: #f8f6f4; --fg-2: #a3a09d; --accent: #ff8a4a; --red: #eb635e;
    color-scheme: dark;
  }
}
*, ::before, ::after { box-sizing: border-box; }
svg { overflow: visible; flex: none; }
[hidden] { display: none !important; }
button { all: unset; box-sizing: border-box; }
.fixed { position: fixed; }
.absolute { position: absolute; }
.inset-0 { inset: 0; }
.left-0 { left: 0; }
.right-0 { right: 0; }
.bottom-0 { bottom: 0; }
.-top-1 { top: -4px; }
.top-0 { top: 0; }
.-bottom-1 { bottom: -4px; }
.-left-1 { left: -4px; }
.-right-1 { right: -4px; }
.top-3 { top: 12px; }
.bottom-3 { bottom: 12px; }
.left-3 { left: 12px; }
.right-3 { right: 12px; }
.left-1\/2 { left: 50%; }
.-translate-x-1\/2 { transform: translateX(-50%); }
.bottom-\[calc\(var\(--panel-height\)\+12px\)\] { bottom: calc(var(--panel-height) + 12px); }
.flex { display: flex; }
.inline-flex { display: inline-flex; }
.block { display: block; }
.items-center { align-items: center; }
.justify-center { justify-content: center; }
.gap-0\.5 { gap: 2px; }
.gap-1 { gap: 4px; }
.h-2 { height: 8px; }
.w-2 { width: 8px; }
.size-3 { width: 12px; height: 12px; }
.h-4 { height: 16px; }
.h-8 { height: 32px; }
.h-10 { height: 40px; }
.h-full { height: 100%; }
.h-\[var\(--panel-height\)\] { height: var(--panel-height); }
.w-full { width: 100%; }
.min-w-8 { min-width: 32px; }
.px-1 { padding-left: 4px; padding-right: 4px; }
.px-1\.5 { padding-left: 6px; padding-right: 6px; }
.rounded { border-radius: 4px; }
.rounded-lg { border-radius: 8px; }
.rounded-xl { border-radius: 12px; }
.border-0 { border: 0; }
.bg-app { background: var(--app); }
.bg-raised { background: var(--raised); }
.bg-transparent { background: transparent; }
.bg-accent\/10 { background: color-mix(in srgb, var(--accent) 10%, transparent); }
.text-fg { color: var(--fg); }
.text-fg-2 { color: var(--fg-2); }
.text-accent { color: var(--accent); }
.font-sans { font-family: Inter, system-ui, sans-serif; }
.text-sm { font-size: 13px; line-height: 1; }
.text-2xs { font-size: 11px; line-height: 1; }
.font-medium { font-weight: 500; }
.whitespace-nowrap { white-space: nowrap; }
.cursor-pointer { cursor: pointer; }
.cursor-ns-resize { cursor: ns-resize; }
.cursor-ew-resize { cursor: ew-resize; }
.cursor-nwse-resize { cursor: nwse-resize; }
.cursor-nesw-resize { cursor: nesw-resize; }
.touch-none { touch-action: none; }
.pointer-events-none { pointer-events: none; }
.shadow-pop { box-shadow: 0 0 0 1px var(--hairline), inset 0 1px 0 rgba(255,255,255,0.04), 0 16px 40px -12px rgba(0,0,0,0.55); }
.shadow-panel { box-shadow: 0 -1px 0 var(--line), 0 -12px 32px -16px rgba(0,0,0,0.5); }
.hover\:bg-hover:hover { background: var(--hover); }
.hover\:text-fg:hover { color: var(--fg); }
.aria-expanded\:bg-active[aria-expanded="true"], .aria-pressed\:bg-active[aria-pressed="true"] { background: var(--active); }
.aria-expanded\:text-accent[aria-expanded="true"], .aria-pressed\:text-accent[aria-pressed="true"] { color: var(--accent); }
.data-\[failed\]\:text-red[data-failed] { color: var(--red); }
.focus-visible\:outline-accent:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
`
