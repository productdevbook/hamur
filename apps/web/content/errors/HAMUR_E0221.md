## Message

```text
HAMUR_E0221 extends[<index>] "<display>" is a remote layer, which was removed; add it as a dependency (bun add <display>) and extend its package name
```

## Cause

Hamur wrote this code when an entry of `extends` started with `github:`, `gh:`, `gitlab:` or `https:`. `extends` was removed, and nothing writes this code any more. Hamur never downloads a layer: one from git or a tarball is a package dependency, installed and locked by the package manager.

## Fix

Add the layer with the package manager, then import it by its package name and list its call in `use`:

@include samples/layers/dependency-package.json

@include samples/layers/dependency.ts
