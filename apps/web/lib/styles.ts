/** hamur.dev's docs shell (its shell.css, ui.css and blog.css), the `ds-` prefix kept. Light and dark through `light-dark()`, set by `html[data-theme]`. */
export const styles = `
@font-face {
  font-family: 'Inter Variable';
  font-style: normal;
  font-display: swap;
  font-weight: 100 900;
  src: url('/fonts/inter-latin-opsz.woff2') format('woff2-variations');
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
}
@font-face {
  font-family: 'Paper Mono';
  src: url('/fonts/paper-mono.woff2') format('woff2');
  font-weight: 400 600;
  font-display: swap;
}
@font-face {
  font-family: 'Inter Variable Fallback: Arial';
  src: local('Arial');
  size-adjust: 107.34%;
  ascent-override: 90.25%;
  descent-override: 22.47%;
  line-gap-override: 0%;
}
@font-face {
  font-family: 'Paper Mono Fallback: Courier New';
  src: local('Courier New');
  size-adjust: 100.98%;
  ascent-override: 94.57%;
  descent-override: 24.26%;
  line-gap-override: 0%;
}
:root {
  color-scheme: light dark;
  --accent: #149eca;
  --bg: light-dark(#f8f8f6, #161616);
  --fg: light-dark(#1c1c1a, #dcdcd8);
  --fg2: light-dark(#30302d, #c9c9c5);
  --muted: light-dark(#4c4c48, #a3a3a0);
  --muted2: light-dark(#62625e, #8f8f8c);
  --line-strong: light-dark(#d3d3ce, #3a3a3a);
  --line: light-dark(#e2e2dd, #2c2c2c);
  --line-soft: light-dark(#eaeae5, #242424);
  --seg: light-dark(#e9e9e5, #202020);
  --subtle: light-dark(#f1f1ee, #1c1c1c);
  --raise: light-dark(#eaeae6, #242424);
  --code: light-dark(#f2f2ee, #101010);
  --shadow-pop: 0 10px 30px light-dark(rgb(0 0 0 / 0.08), rgb(0 0 0 / 0.4));
  --scrim-bg: light-dark(rgb(0 0 0 / 0.24), rgb(0 0 0 / 0.5));
  --font-sans: 'Inter Variable', Inter, 'Inter Variable Fallback: Arial', system-ui, sans-serif;
  --font-mono: 'Paper Mono', 'Paper Mono Fallback: Courier New', ui-monospace, monospace;
}
:root[data-theme='light'] { color-scheme: light; }
:root[data-theme='dark'] { color-scheme: dark; -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; }
html, body { margin: 0; background: var(--bg); }
.ds { min-height: 100vh; background: var(--bg); overflow-x: clip; font-family: var(--font-sans); font-optical-sizing: auto; color: var(--fg); }
.ds a { color: var(--fg); text-underline-offset: 4px; }
.ds button { cursor: pointer; }
.ds :focus-visible { outline: 2px solid var(--fg); outline-offset: 2px; border-radius: 4px; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.ds-grow { flex: 1; }
.ds-skip { position: absolute; left: 8px; top: 8px; z-index: 100; padding: 8px 12px; border-radius: 6px; background: var(--fg); color: var(--bg) !important; transform: translateY(-200%); }
.ds-skip:focus { transform: none; }
.ds-accent { height: 2px; background: var(--accent); }
.ds-version { margin: 0; padding: 8px 16px; text-align: center; font-size: 14px; border-bottom: 1px solid var(--accent); }

:is(.ds-search, .ds-icon, .ds-pick-search, .ds-pick-foot, .ds-rail-row, .ds-sheet-head), .ds-topbar, .ds-side-controls, :is(.ds-toc, .ds-rail-links) a { display: flex; align-items: center; gap: 8px; }

.ds-frame { display: flex; max-width: 1440px; margin: 0 auto; }
.ds-side, .ds-rail { box-sizing: border-box; display: flex; flex-direction: column; }
.ds-side { flex: 0 0 240px; padding: 16px 12px 32px 16px; border-right: 1px solid var(--line-soft); gap: 14px; }
.ds-main { flex: 999 1 560px; min-width: 0; box-sizing: border-box; padding: 24px 24px 48px 28px; }
.ds-rail { flex: 0 0 260px; padding: 16px 20px 32px 12px; gap: 18px; }
.ds-rail > * { flex: none; }
.ds-rail > .ds-toc { flex: 0 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; }

.ds-logo { display: flex; align-items: center; gap: 8px; width: fit-content; padding: 4px 10px; font: 500 15px var(--font-mono); letter-spacing: -0.01em; text-decoration: none; }
.ds-logo svg { flex: 0 0 auto; }
.ds-logo-sub { margin-left: -2px; color: var(--muted2); font-weight: 400; }

.ds-search, .ds-icon { box-sizing: border-box; height: 36px; padding: 0 12px; border: 1px solid var(--line); border-radius: 6px; background: transparent; color: var(--fg); font: 13px var(--font-sans); }
.ds-search { width: 100%; padding-right: 10px; background: var(--subtle); color: var(--muted); font-size: 14px; }
.ds-search:hover { background: var(--raise); }
.ds-search-label { flex: 1; text-align: left; }
.ds-icon { flex: 0 0 auto; width: 36px; justify-content: center; padding: 0; border: 0; }
.ds-icon:hover { background: var(--line-soft); }
.ds-icon > span { display: flex; }
.ds-sun, :root[data-theme='dark'] .ds-moon { display: none !important; }
:root[data-theme='dark'] .ds-sun { display: flex !important; }
.ds-kbd { padding: 0 5px; border: 1px solid var(--line-strong); border-radius: 4px; background: var(--bg); font: 11px/16px var(--font-mono); color: var(--muted); }

.ds-pick, .ds-sheet { box-sizing: border-box; display: flex; flex-direction: column; background: var(--bg); color: var(--fg); font-family: var(--font-sans); outline: none; }
.ds-pick:not([open]), .ds-sheet:not([open]) { display: none; }
.ds-pick { position: fixed; inset: auto; margin: 0; padding: 0; width: min(380px, calc(100vw - 32px)); max-height: none; overflow: hidden; border: 1px solid var(--line); border-radius: 10px; box-shadow: var(--shadow-pop); }
.ds-pick::backdrop { background: transparent; }
.ds-pick-item { display: flex; align-items: center; gap: 8px; height: 34px; padding: 0 10px; border-radius: 6px; font-size: 14px; color: var(--fg); text-decoration: none; cursor: pointer; user-select: none; -webkit-user-select: none; }
.ds-pick-item[data-two] { flex-direction: column; align-items: flex-start; justify-content: center; gap: 0; height: auto; min-height: 34px; padding: 6px 10px; }
.ds-pick-item small { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; line-height: 18px; color: var(--muted); }
.ds-pick-item[data-highlighted], .ds-pick-item:hover { background: var(--line-soft); }
.ds-pick-search { height: 44px; padding: 0 12px; border-bottom: 1px solid var(--line); font-size: 14px; color: var(--muted); }
.ds-pick-search input { flex: 1; min-width: 0; height: 100%; padding: 0; border: 0; outline: none; background: transparent; color: var(--fg); font: 14px var(--font-sans); }
.ds-pick-search input::-webkit-search-cancel-button { display: none; }
.ds-pick-search input::placeholder { color: var(--muted2); }
.ds-pick-list { max-height: min(420px, 60vh); overflow-y: auto; overscroll-behavior: contain; padding: 6px; }
.ds-pick-group + .ds-pick-group { margin-top: 6px; }
.ds-pick-glabel { display: flex; justify-content: space-between; padding: 6px 10px 4px; font: 500 12px var(--font-sans); color: var(--muted2); }
.ds-pick-empty { margin: 0; padding: 16px 10px; font-size: 14px; color: var(--muted); }
.ds-pick-foot { gap: 12px; padding: 8px 12px; border-top: 1px solid var(--line); font-size: 12px; color: var(--muted); }

.ds-nav { display: flex; flex-direction: column; gap: 16px; }
.ds-nav .ds-sections { padding-bottom: 14px; border-bottom: 1px solid var(--line-soft); }
.ds-nav ul, .ds-toc ul, .ds-rail-links { margin: 0; padding: 0; list-style: none; }
.ds-group-title { margin: 0; padding: 0 8px 4px; font: 500 12px var(--font-sans); color: var(--muted2); }
.ds-toc .ds-group-title, .ds-rail .ds-group-title { padding: 0 0 6px; }
.ds-link, .ds-toc a, .ds-rail-links a { width: fit-content; padding: 3px 0; font: 13px/20px var(--font-sans); text-decoration: none 1px; }
.ds-link { display: block; padding: 3px 8px; font-size: 14px; }
.ds .ds-link, .ds :is(.ds-toc a, .ds-rail-links a) { color: var(--fg2); }
:is(a.ds-link, .ds-toc a, .ds-rail-links a):hover, a.ds-link[aria-current='page'] { text-decoration-line: underline; }
a.ds-link[aria-current='page'] { font-weight: 600; }
.ds-sections .ds-link { width: auto; border-radius: 6px; font-weight: 500; }
.ds-sections .ds-link[aria-current] { background: var(--seg); }
summary.ds-group-title { cursor: pointer; }
summary.ds-group-title:hover { color: var(--fg); }
.ds-rail-row, .ds-side-controls { gap: 4px; }
.ds-rail-sec { padding-top: 14px; border-top: 1px solid var(--line-soft); }
.ds-switch { display: grid; grid-template-columns: 1fr 1fr; gap: 2px; padding: 3px; border: 1px solid var(--line); border-radius: 8px; background: var(--seg); }
.ds-switch-tab { display: flex; flex-direction: column; align-items: flex-start; gap: 1px; padding: 6px 10px; border: 1px solid transparent; border-radius: 6px; color: var(--fg); text-decoration: none; }
:is(.ds, .ds-sheet) .ds-switch-tab:hover { background: var(--line-soft); }
:is(.ds, .ds-sheet) .ds-switch-tab[aria-current] { border-color: var(--line); background: var(--bg); box-shadow: 0 1px 2px rgb(0 0 0 / 0.06); }
.ds-switch-label { font: 500 14px/18px var(--font-sans); }
.ds-switch-sub { font: 11px/14px var(--font-sans); color: var(--muted); }
.ds-sponsors { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.ds .ds-sponsor { box-sizing: border-box; display: flex; align-items: center; justify-content: center; gap: 8px; height: 44px; padding: 0 10px; border: 1px solid var(--line); border-radius: 8px; color: var(--muted); font: 12px var(--font-sans); text-decoration: none; text-underline-offset: 3px; }
a.ds-sponsor:hover span { text-decoration: underline; }
.ds-sponsor span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ds-sponsor img { flex: 0 0 auto; border-radius: 50%; }
.ds .ds-become { display: flex; align-items: center; gap: 6px; width: fit-content; margin-top: 12px; padding: 3px 0; color: var(--fg2); font: 13px/20px var(--font-sans); text-decoration: none; }
.ds .ds-become:hover { text-decoration: underline; }
.ds-ci { display: flex; flex-direction: column; }
.ds-ci-logo { display: block; width: fit-content; margin: 4px 0 0; color: var(--fg); line-height: 0; }
.ds-ci-logo:hover { color: var(--muted); }
.ds-ci-mark { display: block; width: 120px; height: auto; }
.ds-ci p { margin: 8px 0 0; padding: 0; font: 12px/1.5 var(--font-sans); color: var(--muted); }
.ds-toc a[data-depth='1'] { padding-left: 12px; }
.ds .ds-toc a[aria-current] { color: var(--fg); font-weight: 500; margin-left: -10px; padding-left: 10px; box-shadow: inset 2px 0 0 var(--accent); }
.ds .ds-toc a[aria-current][data-depth='1'] { padding-left: 22px; }

.ds-footer { margin-top: 32px; padding-top: 24px; border-top: 1px solid var(--line); display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; font-size: 13px; color: var(--muted); }
.ds-footer-links { display: flex; flex-wrap: wrap; gap: 16px; }
.ds .ds-footer a { color: var(--fg2); }

.ds-topbar { position: sticky; top: 0; z-index: 20; gap: 4px; height: 52px; padding: 0 16px; border-bottom: 1px solid var(--line-soft); background: var(--bg); }
.ds-topbar, .ds-narrow, .ds-side-controls { display: none; }
@media (max-width: 1059.98px) {
  .ds-rail { display: none; }
}
@media (min-width: 820px) and (max-width: 1059.98px) {
  .ds-side-controls { display: flex; }
}
@media (max-width: 819.98px) {
  .ds-topbar { display: flex; }
  .ds-side { display: none; }
  .ds-narrow { display: inline-flex; }
  .ds-main { padding: 20px 16px 40px; }
}
@media (max-width: 420px) {
  .ds-topbar a[aria-label='GitHub'] { display: none; }
}

.ds-sheet { position: fixed; inset: 0 auto 0 0; margin: 0; width: min(320px, calc(100vw - 48px)); height: 100dvh; max-height: none; padding: 12px 16px 48px; overflow-y: auto; overscroll-behavior: contain; gap: 20px; border: 0; border-right: 1px solid var(--line); animation: ds-sheet-in 200ms ease; }
.ds-sheet::backdrop { background: var(--scrim-bg); animation: ds-fade-in 150ms; }
.ds-sheet-head { justify-content: space-between; }
@keyframes ds-sheet-in { from { transform: translateX(-100%); } }
@keyframes ds-fade-in { from { opacity: 0; } }
@media (prefers-reduced-motion: reduce) {
  .ds-sheet, .ds-sheet::backdrop { animation: none; }
}

.ds-prose { max-width: 760px; font: 15px/24px var(--font-sans); color: var(--muted); overflow-wrap: break-word; }
.ds-prose > :first-child { margin-top: 0; }
.ds-prose h1 { margin: 0; font: 600 36px/44px var(--font-sans); letter-spacing: -0.02em; color: var(--fg); text-wrap: balance; }
.ds-prose h1 + p { margin: 10px 0 0; font: 18px/28px var(--font-sans); color: var(--muted); }
.ds-prose :is(h2, h3, h4) { color: var(--fg); text-wrap: balance; scroll-margin-top: 16px; }
.ds-prose h2 { margin: 48px 0 10px; font: 600 22px/30px var(--font-sans); letter-spacing: -0.01em; }
.ds-prose h3 { margin: 32px 0 8px; font: 600 17px/26px var(--font-sans); letter-spacing: -0.005em; }
.ds-prose h4 { margin: 24px 0 6px; font: 600 15px/24px var(--font-sans); }
.ds-prose h2 + h3 { margin-top: 20px; }
.ds-prose p { margin: 0 0 12px; }
.ds-prose strong { font-weight: 600; color: var(--fg); }
.ds .ds-prose a { color: var(--fg); text-decoration: underline 1px var(--muted2); text-underline-offset: 3px; }
.ds .ds-prose a:hover { text-decoration: underline 2px currentColor; }
.ds-prose :not(pre) > code { padding: 1px 5px; border-radius: 4px; background: var(--raise); font-family: var(--font-mono); font-size: 0.84em; color: var(--fg); overflow-wrap: anywhere; }
.ds-prose :is(ul, ol) { margin: 0 0 12px; padding-left: 24px; }
.ds-prose li { margin: 4px 0; padding-left: 4px; }
.ds-prose li::marker { color: var(--muted2); }
.ds-prose ol > li::marker { font: 13px var(--font-mono); }
.ds-prose li > :is(ul, ol) { margin: 4px 0 0; }
.ds-prose li > p { margin: 8px 0 0; }
.ds-prose blockquote { margin: 20px 0; padding: 12px 14px; border: 1px solid var(--line); border-radius: 10px; background: var(--subtle); font: 14px/21px var(--font-sans); color: var(--fg2); }
.ds-prose blockquote > :last-child { margin-bottom: 0; }
.ds-prose hr { margin: 40px 0; border: 0; border-top: 1px solid var(--line); }
.ds-prose img { max-width: 100%; height: auto; }

.ds-code, .ds-table { margin: 20px 0; }
.ds-code { border: 1px solid var(--line); border-radius: 10px; overflow: hidden; background: var(--code); }
.ds-code-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 40px; padding: 0 6px 0 18px; border-bottom: 1px solid var(--line-soft); background: var(--subtle); font: 12px/16px var(--font-mono); color: var(--muted); }
.ds-copy { height: 28px; padding: 0 10px; border: 0; border-radius: 6px; background: transparent; color: var(--muted); font: 12px var(--font-sans); }
.ds-copy:hover { background: var(--line-soft); color: var(--fg); }
.ds-code pre { margin: 0; padding: 16px 18px; overflow-x: auto; font: 13px/21px var(--font-mono); color: var(--fg); tab-size: 2; }
.ds-code pre code { font-family: inherit; }
.ds-code pre { color: light-dark(#0e1116, #dbd7ca); }
.tk-kw, .tk-tag { color: light-dark(#a0111f, #4d9375); }
.tk-str { color: light-dark(#032563, #c98a7d); }
.tk-num { color: light-dark(#702c00, #4c9a91); }
.tk-fn { color: light-dark(#622cbc, #80a665); }
.tk-prop { color: light-dark(#023b95, #b8a965); }
.tk-com { color: light-dark(#66707b, #758575); font-style: italic; }
.ds-table { overflow-x: auto; }
.ds-ml-filter { display: flex; flex-wrap: wrap; gap: 8px; margin: 20px 0 0; }
.ds-ml-input { box-sizing: border-box; height: 36px; padding: 0 12px; border: 1px solid var(--line); border-radius: 6px; background: var(--subtle); color: var(--fg); font: 14px var(--font-sans); }
.ds-ml-input:first-child { flex: 1 1 200px; }
.ds-ml-badge { margin-left: 6px; padding: 0 6px; border: 1px solid var(--line-strong); border-radius: 4px; font-size: 11px; color: var(--muted); }
[data-module][hidden] { display: none; }
.ds .ds-table:focus-visible { outline-offset: -2px; border-radius: 8px; }
.ds-table table { width: 100%; border-collapse: collapse; font-size: 14px; line-height: 22px; }
.ds-table :is(th, td) { padding: 10px 12px; border-bottom: 1px solid var(--line-soft); text-align: left; vertical-align: top; color: var(--fg2); }
.ds-table thead th { border-bottom-color: var(--line); font: 500 13px var(--font-sans); color: var(--muted); white-space: nowrap; }
.ds-table td:first-child { font-weight: 500; color: var(--fg); }
.ds-table tbody tr:last-child > * { border-bottom: 0; }

@media (max-width: 819.98px) {
  .ds-prose :is(h2, h3, h4) { scroll-margin-top: 68px; }
  .ds-prose h1 { font-size: 30px; line-height: 38px; }
}
@media (max-width: 640px) {
  .ds-code pre { padding: 14px; font-size: 12.5px; }
}

.ds-page { max-width: 880px; }
.ds-row { display: flex; align-items: center; gap: 8px; }
.ds-list { margin: 0; padding: 0; list-style: none; }
.ds-eyebrow { margin: 0 0 12px; flex-wrap: wrap; font: 12px/16px var(--font-mono); letter-spacing: 0.04em; text-transform: uppercase; color: var(--muted); }
.ds-eyebrow [aria-hidden] { color: var(--line-strong); }
.ds-eyebrow b { font-weight: 400; color: var(--fg); }
.ds-h1 { margin: 0; font: 600 36px/44px var(--font-sans); letter-spacing: -0.02em; text-wrap: balance; }
.ds-h2 { margin: 48px 0 10px; font: 600 22px/30px var(--font-sans); letter-spacing: -0.01em; scroll-margin-top: 16px; }
.ds-p { margin: 0 0 12px; max-width: 680px; font: 15px/24px var(--font-sans); color: var(--muted); }
.ds-p code, .hp-lead code { font: 13px var(--font-mono); color: var(--fg); }
.ds-more { margin: 12px 0 0; font-size: 13px; }
.ds .ds-more a { color: var(--fg2); }
.ds-actions { margin: 20px 0 0; flex-wrap: wrap; gap: 10px; }
.ds-card { border: 1px solid var(--line); border-radius: 10px; overflow: hidden; }
.ds .ds-btn { box-sizing: border-box; flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 44px; padding: 0 18px; border: 1px solid var(--line-strong); border-radius: 8px; background: var(--bg); color: var(--fg); font: 500 15px var(--font-sans); text-decoration: none; }
.ds .ds-btn:hover { background: var(--raise); }
.ds .ds-btn[data-variant='primary'] { padding: 0 20px; border-color: var(--fg); background: var(--fg); color: var(--bg); }
.ds-defs { margin: 0; border-top: 1px solid var(--line-soft); }
.ds-defs > div { display: flex; flex-wrap: wrap; gap: 6px 24px; padding: 18px 0; border-bottom: 1px solid var(--line-soft); }
.ds-defs dt { flex: 0 0 210px; margin: 0; font: 600 15px var(--font-sans); }
.ds-defs dd { flex: 1 1 320px; margin: 0; font: 15px/24px var(--font-sans); color: var(--muted); }

.hp-h1 { margin: 0; max-width: 760px; font: 600 52px/56px var(--font-sans); letter-spacing: -0.035em; text-wrap: balance; }
.hp-lead { margin: 12px 0 0; max-width: 620px; font: 19px/30px var(--font-sans); color: var(--muted); }
.hp-sample .ds-code { margin: 16px 0 0; }
.hp-tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); }
.hp-tiles li { margin: -1px 0 0 -1px; border-left: 1px solid var(--line-soft); border-top: 1px solid var(--line-soft); }
.ds .hp-tile { box-sizing: border-box; height: 100%; display: flex; flex-direction: column; gap: 8px; padding: 18px; text-decoration: none; }
.ds .hp-tile:focus-visible { outline-offset: -2px; }
.hp-tile b { font: 600 15px var(--font-sans); }
.hp-tile:hover b { text-decoration: underline; }
.hp-tile code { font: 12px var(--font-mono); color: var(--fg2); }
.hp-tile span { font-size: 12px; color: var(--muted); }
.hp-sponsors { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 8px; margin: 16px 0 20px; }
.ds .hp-sponsor { gap: 10px; padding: 8px 10px; border: 1px solid var(--line); border-radius: 10px; font: 14px/20px var(--font-sans); color: var(--fg2); text-decoration: none; }
.ds .hp-sponsor:hover { color: var(--fg); border-color: var(--fg2); }
.hp-sponsor img { flex: none; border-radius: 50%; }
.hp-sponsor span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hp-ci { margin-top: 24px; }
.hp-ci .ds-group-title { padding: 0 0 6px; }

.rm-lead { margin: 10px 0 0; max-width: 680px; font: 18px/28px var(--font-sans); color: var(--muted); }
.rm-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 8px; margin: 0 0 16px; }
.rm-stats > div { padding: 14px 16px; border: 1px solid var(--line); border-radius: 10px; }
.rm-stats dt { font: 600 24px/32px var(--font-sans); letter-spacing: -0.01em; font-variant-numeric: tabular-nums; }
.rm-stats dd { margin: 2px 0 0; font-size: 13px; color: var(--muted); }
.rm-figure { margin: 0; }
.rm-ribbon { display: flex; gap: 2px; height: 28px; overflow: hidden; border-radius: 8px; }
.rm-ribbon span { min-width: 3px; height: 100%; }
.rm-caption { display: flex; justify-content: space-between; gap: 12px; margin-top: 8px; font: 12px var(--font-mono); color: var(--muted2); }
.rm-phase { margin: 32px 0 12px; display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 12px; }
.rm-phase h3 { margin: 0; font: 600 17px/26px var(--font-sans); }
.rm-phase span { font-size: 13px; color: var(--muted2); }
.rm-phase span:last-child { margin-left: auto; font: 12px var(--font-mono); color: var(--muted); }
.rm-done { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); column-gap: 18px; }
.rm-done li { min-height: 34px; gap: 10px; font-size: 14px; }
.rm-id { flex: 0 0 44px; font: 12px var(--font-mono); color: var(--muted2); }
.rm-count { font: 12px var(--font-mono); color: var(--muted); font-variant-numeric: tabular-nums; }
.rm-name { flex: 1; min-width: 0; }
.rm-doing { display: flex; flex-direction: column; gap: 10px; }
.rm-doing li { display: flex; flex-direction: column; gap: 8px; padding: 14px 16px; border: 1px solid var(--line); border-radius: 12px; }
.rm-doing b { flex: 1; min-width: 0; font: 600 15px var(--font-sans); }
.rm-doing p { margin: 0; font: 14px/22px var(--font-sans); color: var(--muted); }
.rm-bar { display: block; height: 6px; overflow: hidden; border-radius: 999px; background: var(--raise); }
.rm-bar span { display: block; height: 100%; border-radius: 999px; background: var(--accent); }
.rm-planned { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 10px; }
.rm-planned li { display: flex; flex-direction: column; gap: 6px; padding: 12px 14px; border: 1px dashed var(--line-strong); border-radius: 12px; }
.rm-planned b { font: 600 14px/19px var(--font-sans); }
.rm-planned .ds-row { justify-content: space-between; }

@media (max-width: 819.98px) {
  .hp-h1 { font-size: 38px; line-height: 42px; }
  .hp-lead { font-size: 17px; line-height: 27px; }
  .ds-h2 { scroll-margin-top: 68px; }
}
`
