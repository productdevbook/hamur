## Message

```text
HAMUR_E0029 build.clientBundle "inline" needs app.history "hash"
```

## Cause

`build.clientBundle: "inline"` is set and `app.history` is not `"hash"`. A single file has no other URLs to load.

## Fix

Set `app.history` to `"hash"`.

@include samples/errors/inline-bundle.ts
