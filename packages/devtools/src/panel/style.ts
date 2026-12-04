export const PANEL_CSS = String.raw`
:root {
  --app: #f5f4f2;
  --panel: #fffefc;
  --raised: #ffffff;
  --hover: #f6f5f3;
  --active: #f0efee;
  --field: #f9f7f6;
  --line: #e8e6e5;
  --line-strong: #dedcdb;
  --hairline: rgba(255,248,240,0.08);
  --fg: #222120;
  --fg-2: #5b5956;
  --fg-3: #7e7c79;
  --fg-4: #a5a3a0;
  --side: #605e5b;
  --side-icon: #888683;
  --accent: #db5e29;
  --accent-soft: rgba(219,94,41,0.1);
  --amber: #be7c1b;
  --red: #cf4445;
  --green: #2b8d52;
  --blue: #5375cf;
  --violet: #8661bb;
  color-scheme: light;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --app: #121110;
    --panel: #191817;
    --raised: #1f1e1d;
    --hover: #21201f;
    --active: #252423;
    --field: #1d1c1b;
    --line: #272725;
    --line-strong: #2f2e2d;
    --hairline: rgba(255,248,240,0.08);
    --fg: #f8f6f4;
    --fg-2: #a3a09d;
    --fg-3: #74726e;
    --fg-4: #54524f;
    --side: #93908d;
    --side-icon: #6f6d6a;
    --accent: #ff8a4a;
    --accent-soft: rgba(255,138,74,0.12);
    --amber: #e0ac49;
    --red: #eb635e;
    --green: #60b780;
    --blue: #889fe8;
    --violet: #af8cdc;
    color-scheme: dark;
  }
}
:root[data-theme="dark"] {
  --app: #121110;
  --panel: #191817;
  --raised: #1f1e1d;
  --hover: #21201f;
  --active: #252423;
  --field: #1d1c1b;
  --line: #272725;
  --line-strong: #2f2e2d;
  --hairline: rgba(255,248,240,0.08);
  --fg: #f8f6f4;
  --fg-2: #a3a09d;
  --fg-3: #74726e;
  --fg-4: #54524f;
  --side: #93908d;
  --side-icon: #6f6d6a;
  --accent: #ff8a4a;
  --accent-soft: rgba(255,138,74,0.12);
  --amber: #e0ac49;
  --red: #eb635e;
  --green: #60b780;
  --blue: #889fe8;
  --violet: #af8cdc;
  color-scheme: dark;
}
*, ::before, ::after { box-sizing: border-box; }
html, body { height: 100%; margin: 0; }
body { font-family: Inter, system-ui, sans-serif; line-height: 1.45; -webkit-font-smoothing: antialiased; font-feature-settings: "cv11", "ss01"; }
button, input, select, textarea { font: inherit; color: inherit; }
svg { overflow: visible; flex: none; }
[hidden] { display: none !important; }
.flex{display:flex}
.inline-flex{display:inline-flex}
.grid{display:grid}
.block{display:block}
.sticky{position:sticky}
.relative{position:relative}
.absolute{position:absolute}
.top-0{top:0}
.top-0\.5{top:0.125rem}
.top-2{top:0.5rem}
.right-2{right:0.5rem}
.inset-y-0\.5{top:0.125rem;bottom:0.125rem}
.flex-1{flex:1 1 0%}
.flex-none{flex:none}
.flex-col{flex-direction:column}
.flex-wrap{flex-wrap:wrap}
.items-center{align-items:center}
.items-start{align-items:flex-start}
.self-start{align-self:flex-start}
.justify-center{justify-content:center}
.justify-between{justify-content:space-between}
.place-items-center{place-items:center}
.grid-cols-4{grid-template-columns:repeat(4,minmax(0,1fr))}
.grid-cols-\[12rem_minmax\(0\,1fr\)_4\.5rem\]{grid-template-columns:12rem minmax(0,1fr) 4.5rem}
.grid-cols-\[repeat\(auto-fill\,minmax\(8\.5rem\,1fr\)\)\]{grid-template-columns:repeat(auto-fill,minmax(8.5rem,1fr))}
.min-w-0{min-width:0}
.min-w-40{min-width:10rem}
.min-h-0{min-height:0}
.min-h-7{min-height:1.75rem}
.min-h-8{min-height:2rem}
.min-h-20{min-height:5rem}
.w-full{width:100%}
.max-w-full{max-width:100%}
.max-h-full{max-height:100%}
.max-h-80{max-height:20rem}
.max-h-96{max-height:24rem}
.overflow-auto{overflow:auto}
.overflow-x-auto{overflow-x:auto}
.overflow-hidden{overflow:hidden}
.list-none{list-style:none}
.border-collapse{border-collapse:collapse}
.align-middle{vertical-align:middle}
.align-top{vertical-align:top}
.text-left{text-align:left}
.text-center{text-align:center}
.text-right{text-align:right}
.truncate{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.whitespace-nowrap{white-space:nowrap}
.whitespace-pre-wrap{white-space:pre-wrap}
.break-all{word-break:break-all}
.break-words{overflow-wrap:break-word}
.no-underline{text-decoration:none}
.underline{text-decoration:underline}
.decoration-dotted{text-decoration-style:dotted}
.cursor-pointer{cursor:pointer}
.object-contain{object-fit:contain}
.rounded{border-radius:4px}
.rounded-sm{border-radius:2px}
.rounded-md{border-radius:6px}
.rounded-lg{border-radius:8px}
.rounded-full{border-radius:9999px}
.font-sans{font-family:Inter,system-ui,sans-serif}
.font-mono{font-family:'JetBrains Mono',ui-monospace,monospace}
.text-2xs{font-size:0.6875rem}
.text-xs{font-size:0.75rem}
.text-sm{font-size:0.8125rem}
.text-xl{font-size:1.25rem}
.font-medium{font-weight:500}
.font-semibold{font-weight:600}
.tracking-tight{letter-spacing:-0.02em}
.leading-none{line-height:1}
.leading-normal{line-height:1.5}
.uppercase{text-transform:uppercase}
.not-italic{font-style:normal}
.tabular-nums{font-variant-numeric:tabular-nums}
.bg-transparent{background:transparent}
.text-inherit{color:inherit}
.accent-accent{accent-color:var(--accent)}
.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border-width:0}
.h-1\.5{height:0.375rem}
.h-1{height:0.25rem}
.h-3\.5{height:0.875rem}
.h-5{height:1.25rem}
.h-20{height:5rem}
.h-32{height:8rem}
.h-4{height:1rem}
.size-5{width:1.25rem;height:1.25rem}
.size-2{width:0.5rem;height:0.5rem}
.size-6{width:1.5rem;height:1.5rem}
.h-6{height:1.5rem}
.size-7{width:1.75rem;height:1.75rem}
.h-7{height:1.75rem}
.h-8{height:2rem}
.h-9{height:2.25rem}
.h-10{height:2.5rem}
.h-11{height:2.75rem}
.h-12{height:3rem}
.w-4{width:1rem}
.w-11{width:2.75rem}
.w-12{width:3rem}
.w-20{width:5rem}
.w-24{width:6rem}
.w-28{width:7rem}
.w-40{width:10rem}
.w-48{width:12rem}
.w-60{width:15rem}
.w-56{width:14rem}
.w-64{width:16rem}
.w-72{width:18rem}
.w-80{width:20rem}
.w-96{width:24rem}
.gap-0\.5{gap:0.125rem}
.gap-1{gap:0.25rem}
.gap-1\.5{gap:0.375rem}
.gap-2{gap:0.5rem}
.gap-2\.5{gap:0.625rem}
.gap-3{gap:0.75rem}
.gap-3\.5{gap:0.875rem}
.gap-4{gap:1rem}
.gap-5{gap:1.25rem}
.m-0{margin:0}
.mx-1\.5{margin-left:0.375rem;margin-right:0.375rem}
.mx-4{margin-left:1rem;margin-right:1rem}
.mx-auto{margin-left:auto;margin-right:auto}
.my-1{margin-top:0.25rem;margin-bottom:0.25rem}
.my-1\.5{margin-top:0.375rem;margin-bottom:0.375rem}
.my-2{margin-top:0.5rem;margin-bottom:0.5rem}
.mt-1{margin-top:0.25rem}
.mt-2{margin-top:0.5rem}
.mr-2{margin-right:0.5rem}
.mr-1\.5{margin-right:0.375rem}
.mr-3\.5{margin-right:0.875rem}
.mr-18{margin-right:4.5rem}
.mr-auto{margin-right:auto}
.mb-1{margin-bottom:0.25rem}
.mb-1\.5{margin-bottom:0.375rem}
.mb-2{margin-bottom:0.5rem}
.ml-2{margin-left:0.5rem}
.ml-48{margin-left:12rem}
.ml-auto{margin-left:auto}
.p-0{padding:0}
.p-1\.5{padding:0.375rem}
.p-2{padding:0.5rem}
.p-4{padding:1rem}
.px-1{padding-left:0.25rem;padding-right:0.25rem}
.px-0\.5{padding-left:0.125rem;padding-right:0.125rem}
.px-1\.5{padding-left:0.375rem;padding-right:0.375rem}
.px-2{padding-left:0.5rem;padding-right:0.5rem}
.px-2\.5{padding-left:0.625rem;padding-right:0.625rem}
.py-2\.5{padding-top:0.625rem;padding-bottom:0.625rem}
.py-0\.5{padding-top:0.125rem;padding-bottom:0.125rem}
.py-1{padding-top:0.25rem;padding-bottom:0.25rem}
.py-1\.5{padding-top:0.375rem;padding-bottom:0.375rem}
.py-2{padding-top:0.5rem;padding-bottom:0.5rem}
.px-3{padding-left:0.75rem;padding-right:0.75rem}
.py-3{padding-top:0.75rem;padding-bottom:0.75rem}
.px-3\.5{padding-left:0.875rem;padding-right:0.875rem}
.py-3\.5{padding-top:0.875rem;padding-bottom:0.875rem}
.px-4{padding-left:1rem;padding-right:1rem}
.py-4{padding-top:1rem;padding-bottom:1rem}
.px-5{padding-left:1.25rem;padding-right:1.25rem}
.pt-0\.5{padding-top:0.125rem}
.pt-1{padding-top:0.25rem}
.pt-1\.5{padding-top:0.375rem}
.pt-3\.5{padding-top:0.875rem}
.pt-3{padding-top:0.75rem}
.pl-0\.5{padding-left:0.125rem}
.pr-1\.5{padding-right:0.375rem}
.pr-3{padding-right:0.75rem}
.pb-0\.5{padding-bottom:0.125rem}
.pb-1{padding-bottom:0.25rem}
.pb-1\.5{padding-bottom:0.375rem}
.pb-2{padding-bottom:0.5rem}
.pl-4{padding-left:1rem}
.border-0{border:0}
.border-t{border-top:1px solid}
.border-r{border-right:1px solid}
.border-b{border-bottom:1px solid}
.border-l{border-left:1px solid}
.border-2{border-width:2px;border-style:solid}
.border-b-2{border-bottom:2px solid}
.border-dashed{border-style:dashed}
.ring-1{box-shadow:var(--tw-ring-inset,) 0 0 0 1px var(--tw-ring-c,currentColor)}
.ring-inset{--tw-ring-inset:inset}
.bg-app{background:var(--app)}
.text-app{color:var(--app)}
.bg-panel{background:var(--panel)}
.bg-active{background:var(--active)}
.bg-field{background:var(--field)}
.border-line{border-color:var(--line)}
.border-line-strong{border-color:var(--line-strong)}
.border-fg{border-color:var(--fg)}
.border-accent{border-color:var(--accent)}
.border-transparent{border-color:transparent}
.ring-line{--tw-ring-c:var(--line)}
.ring-line-strong{--tw-ring-c:var(--line-strong)}
.ring-accent{--tw-ring-c:var(--accent)}
.bg-fg{background:var(--fg)}
.text-fg{color:var(--fg)}
.text-fg-2{color:var(--fg-2)}
.text-fg-3{color:var(--fg-3)}
.text-fg-4{color:var(--fg-4)}
.text-side{color:var(--side)}
.text-side-icon{color:var(--side-icon)}
.bg-accent{background:var(--accent)}
.bg-accent-soft{background:var(--accent-soft)}
.bg-fg-3{background:var(--fg-3)}
.bg-fg-4{background:var(--fg-4)}
.bg-green{background:var(--green)}
.bg-red{background:var(--red)}
.text-amber{color:var(--amber)}
.text-green{color:var(--green)}
.text-blue{color:var(--blue)}
.text-red{color:var(--red)}
.bg-blue{background:var(--blue)}
.bg-amber{background:var(--amber)}
.opacity-0{opacity:0}
.opacity-55{opacity:0.55}
.hover\:bg-hover:hover{background:var(--hover)}
.hover\:text-fg:hover{color:var(--fg)}
.hover\:underline:hover{text-decoration:underline}
.group:hover .group-hover\:opacity-100{opacity:1}
.focus\:opacity-100:focus{opacity:1}
.placeholder\:text-fg-4::placeholder{color:var(--fg-4)}
.disabled\:cursor-default:disabled{cursor:default}
.disabled\:opacity-40:disabled{opacity:0.4}
.empty\:hidden:empty{display:none}
.focus-visible\:outline-none:focus-visible{outline:2px solid transparent;outline-offset:2px}
.focus-visible\:ring-2:focus-visible{box-shadow:var(--tw-ring-inset,) 0 0 0 2px var(--tw-ring-c,currentColor)}
.focus-visible\:ring-accent:focus-visible{--tw-ring-c:var(--accent)}
[data-treemap] { --c: 84%; --p: 74%; --m: 64%; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) [data-treemap] { --c: 26%; --p: 34%; --m: 42%; } }
:root[data-theme="dark"] [data-treemap] { --c: 26%; --p: 34%; --m: 42%; }
[data-treemap] svg { display: block; max-width: 100%; height: auto; border: 1px solid var(--line); border-radius: 6px; }
[data-treemap] svg rect { stroke: var(--panel); stroke-width: 1; }
[data-treemap] svg text { font: 11px 'JetBrains Mono', ui-monospace, monospace; fill: var(--fg); pointer-events: none; }
`
