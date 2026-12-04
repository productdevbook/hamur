## Message

```text
HAMUR_E0030 build.clientBundle "<bundle>" needs app.routeDiscovery "initial": lazy discovery loads route chunks
```

## Cause

A single client bundle (`build.clientBundle` other than the default) is set with lazy route discovery. Lazy discovery loads route chunks, which a single bundle does not have.

## Fix

Set `app.routeDiscovery` to `"initial"`, or use the default client bundle.

@include samples/errors/inline-bundle.ts
