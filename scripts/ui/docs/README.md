# Docs data

`bun scripts/ui/docs/gen.ts` writes `scripts/ui/reports/docs/<id>.json` for every component of
`packages/ui-react` (40), and `scripts/ui/reports/docs/index.json` with one row per component: part and prop
counts, the frameworks that port it and those that do not yet (`notPorted`), the open parity and
upstream differences, and the issues that track them. Each component file holds the parts, the props
(type, default, required, JSDoc), each prop's name and channel in Vue, Svelte, Angular and Solid, the
data attributes, the CSS variables, and the differences across frameworks and with upstream.

- `--only a,b` writes and checks only components `a` and `b` (not `index.json`). It still reads every
  component, so its output is the same as a full run's (see "Order" below).
- `--check` writes nothing and exits 1 when a file is stale, when a difference is in neither
  `allowlist.json` nor `tracked.json`, or when an entry of either matches nothing.

A component upstream does not have (`listbox`: no folder in `tests/ui-upstream/react/src`, no `types.md`) has
`origin: "new"` in its file and no upstream differences: its react-next source is the reference, and
the framework parity checks still run.

Two lists, both keyed by component, then by the difference's id:

- `allowlist.json`: differences that are meant, valued by the reason.
- `tracked.json`: differences that are bugs, valued by the number of the issue that fixes them. A
  fix removes the difference, and `--check` then fails on the entry, so the fix deletes it.

Files:

- `react.ts`: the TypeScript checker on `packages/ui-react` and `tests/ui-upstream/react` (one program for
  both), reading each `src/<id>/index.ts`: the parts of its `export * as X` namespace or an export
  that is a part itself (`Button`), the attributes it exports as `<Part>DataAttributes` and
  `<Part>CssVariables`; and the parser of upstream's generated `types.md`. A part made by a
  factory, with no namespace of its own (`MentionInputList = withMentionInputState(ComboboxList)`),
  is read through the `<Export>Props` type its module exports beside it.
- `adapters.ts`: `oxc-parser` scans of the Vue, Svelte, Angular and Solid sources, from the adapter's
  `src/<id>/index.ts` (or its package entry when the subpath does not export the component).
  A Svelte or Solid member typed `never` (`value?: never`) takes the inherited member away, as
  `Omit` does, and `Omit<A, K>` reads `K` through an alias and `(typeof LIST)[number]` of an
  `as const` array. Vue props are read through a spread of a local function's returned object
  (`...sliderProps(...)`) and of a factory argument's property (`...options.extraProps`). An
  Angular class whose selector names several parts of the component
  (`[hamurMediaPlayerSeekControl], [hamurMediaPlayerVolumeControl]`) is each of those parts.
  A Svelte or Solid generic props alias is read with its type arguments
  (`MentionInputPartProps<ComboboxListProps, State>` has `ComboboxListProps`'s members), and a
  Solid part bound with a function type (`const List: (props: ListProps) => any = wrap(...)`)
  through that type. A Vue part that hands its attributes, `render` among them, to the same part
  of another component (`h(ComboboxList, { ...attrs })` in `MentionInputList`,
  `PopoverPositioner` in `DatePickerPositioner`) accepts that part's props; a wrapper that
  declares its own `render`, or wraps another part (`FloatingPortal`), states its API itself.
- `gen.ts`: the framework idioms (`IDIOMS`, `FRAMEWORK_OWN`), the parity and upstream
  comparisons, the output. A re-documented DOM event name is the element's own handler only while
  its type takes a React event (`Menu.Item`'s `onClick`); a part that omits the element's handler
  for its own callback (`MediaPlayer.Root`'s `onVolumeChange: ChangeHandler<number>`) is expected
  as an emit, an output or a prop like any other callback.

Defaults: a primitive's come from its descriptors; any other component's from the react-next
`@default` JSDoc. An adapter's default written as a literal is compared with it
(`<framework>:<Part>:<prop>:default`); one written as an expression is not. Svelte's are the
`$props()` destructuring defaults of the part's file, or of the one component it renders; Solid's are
`props.<name> ?? <default>` in the part function, or in the one component it renders
(`createComponent(X, ...)` or `<X />`) when the part gives none (BN-370). An `@default` that is not
a literal (an array such as Toast Root's `swipeDirection`) is not compared (`isLiteralDefault`). The
spec modules of `packages/ui-core/src/spec` (BN-295) are gone (BN-453).

Order: the checker prints a union's members, and a mapped type's (`Omit<...>`) properties, in the
order of its internal type ids, which depends on the program and on what was resolved first. Props
are therefore sorted (upstream's `types.md` order, then declaration position), types are compared
with their top-level union members sorted, and every component is read in the same order on each
run.

Rules and choices: `docs/design/04-verification.md` (item 8, "As built (BN-250)" and "(BN-251)").

## History

`bun scripts/ui/docs/history.ts` writes `scripts/ui/reports/docs/history.json` from git; `--check` writes nothing
and exits 1 when the file is stale. Two runs on the same commit write the same file.

- Points: each entry of `milestones.json` (the first run, the finished milestones M1 to M7, and
  Solid with Dialog), then `latest`, the newest commit of HEAD that changed
  `scripts/ui/reports/tests-baseline.json`, `scripts/ui/reports/size-baseline.json` or `scripts/ui/reports/perf.json`. Every file is
  read with `git show <commit>:<path>`: only committed data counts, so save and commit a baseline,
  then run the script. A commit that only writes `history.json` keeps it fresh.
- Tests per framework, summed over the suites of `tests-baseline.json` by project (the name before
  `/`): `react-next-upstream` and `react-next` are React; `<fw>` and `neutral-<fw>` are that
  framework (Vue, Svelte, Angular, Solid); `core` and `dom` are `shared`. `<package>/build` rows
  are build checks counted as one test each, and count nowhere. A project missing from `SUITES`
  fails the run. A framework with no suite at a point is `null` (Solid before M9), not 0.
  `failed` per point is the sum over every suite.
- Sizes per component and framework, one entry per point in `points` order: `bundle` (min and
  gzip) from `size-baseline.json`, `own`, `shared` and `total` from `perf.json`; `null` where the
  file or the component is missing at that commit. Upstream's column is not read.
- Per component: `contributors` (git author names with their commit counts, from `%aN`; no emails,
  co-author trailers not read), `commits`, `updated`, `changes` (the last eight: date, commit,
  scope, summary) and `upstreamAuthors` (authors of `tests/ui-upstream/react/src/<id>`). A path belongs to
  `<id>` when it is `packages/<pkg>/src/<id>/...` or a file whose name before the first dot is
  `<id>` or its camelCase (`packages/ui-dom/src/radioGroup.ts`), for `core`, `dom`, `react-next`,
  `vue`, `svelte`, `angular` and `solid`. Shared files (`dom/src/popups`,
  `slider-prehydration.ts`) belong to no component. Merge commits and `[bot]` authors are left out.

Milestone totals this mapping gives (passed, React, Vue, Svelte, Angular, Solid; failed; Latest as
of 2026-11-04):

| Point        | Commit    | Passed                            | Failed |
| ------------ | --------- | --------------------------------- | ------ |
| First run    | de365ce21 | 6282, 10085, 7622, 5172, -        | 1160   |
| M1           | 98543509c | 6282, 10894, 10995, 5177, -       | 0      |
| M2           | 2c4060824 | 7165, 12288, 11974, 5930, -       | 0      |
| M3           | 22b291eff | 10562, 15231, 14948, 8638, -      | 0      |
| M4           | adb1698c6 | 11856, 16570, 16322, 9733, -      | 0      |
| M5           | 4dbf4aa68 | 17795, 18901, 18578, 11616, -     | 0      |
| M6           | 74b28b8b0 | 17795, 22512, 22192, 14815, -     | 0      |
| M7           | 557dd739f | 17795, 22882, 22463, 15097, -     | 0      |
| Solid Dialog | a97046ec4 | 17795, 22882, 22463, 15097, 1869  | 0      |
| Latest       | 2072c60a2 | 17795, 22900, 22484, 15117, 17396 | 0      |

The hand-made snapshots of M7 and Solid Dialog had one more for each framework whose
`<package>/build` row existed (Angular from 180671f21, Vue and Svelte from 4cf22e53b) but not for
`react-next/build`; build rows are left out here for every framework.

`tests-baseline.json` at 56d60611b is not valid JSON (merge leftovers); no point uses it, and the
script stops with the commit named if one does.
