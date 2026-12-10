# Upstream test oracle

The UI libraries run the regression tests of the library they started from: `react` is its `@base-ui/react` package at 1.9.0 (source and tests, MIT, by the MUI team), and `packages/ui-utils` is its `@base-ui/utils` 0.5.0, renamed `@hamur/ui-utils`, which the UI packages build on and vendor at release (`scripts/ui/release/finalize.ts`).

- `react/`: the components and tests the `react-next-upstream` suite and every `neutral-*` suite of `scripts/ui/test-all.ts` run against the UI adapters. Not published, never edited; a test is retired only by a recorded decision (`packages/ui-react/vitest.config.mts`).
- `react-reference/`: the generated API reference of the upstream components (`components/<id>/types.md`, `utils/<id>/types.md`), which `scripts/ui/docs/gen.ts` compares the UI adapters with.
- `test/`: the Vitest setup and shared Vite config those tests use.

Nothing in this folder is a UI library of hamur. It is private and `check:*` and the release leave it alone.
