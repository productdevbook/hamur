## Message

```text
HAMUR_E0028 build.clientBundle "inline" needs ssr: false and the static preset
```

## Cause

`build.clientBundle: "inline"` is set, but the app is rendered on the server or the preset is not `static`. An inline bundle is a single HTML file.

## Fix

Set `ssr: false` and use the `static` preset, or choose another `build.clientBundle`.

@include samples/errors/inline-bundle.ts
