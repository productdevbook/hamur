## Message

```text
HAMUR_E1292 Module "<name>" needs "<key>"; add it to modules in hamur.config.ts
```

## Cause

Hamur wrote this code when a module listed a dependency in `moduleDependencies` that had no `module` to install and was not in `modules`. Both keys were removed, and nothing writes this code any more. A module lists what it needs in its own `use`, called with its options, so the dependency installs with it.

## Fix

List the dependency in the `use` of the module that needs it:

@include samples/api/kit-module-dependencies.ts
