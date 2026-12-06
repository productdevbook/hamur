## Message

```text
HAMUR_E0002 No Hamur adapter found (looked for @hamur/adapter-react, @hamur/adapter-vue, @hamur/adapter-preact, @hamur/adapter-svelte, @hamur/adapter-solid, @hamur/adapter-html, @hamur/adapter-angular and @hamur/adapter-qwik in dependencies and devDependencies). <hint>
```

## Cause

No `@hamur/adapter-<library>` package is in the app's `dependencies` or `devDependencies`, and `framework` is not set in the config.

## Fix

Install one adapter, for example `bun add @hamur/adapter-react`, or set `framework` in `hamur.config.ts`.

@include samples/errors/framework.ts
