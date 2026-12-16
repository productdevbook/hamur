## Message

```text
HAMUR_E0222 extends[<index>] takes a path or a package name<removed>
```

## Cause

Hamur wrote this code when an entry of `extends` was not a string, such as the `[entry, { auth, install }]` pair of a remote layer. `extends` was removed, and nothing writes this code any more. A layer is imported and called, `base()`, and a layer takes no options.

## Fix

Add the layer as a dependency, import it, and list its call in `use`:

@include samples/layers/use.ts
