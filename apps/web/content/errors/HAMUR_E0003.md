## Message

```text
HAMUR_E0003 Cannot find the layer "<entry>" from <from>
```

## Cause

Hamur wrote this code when an `extends` entry named a folder that did not exist. `extends` was removed: a layer is a config that the app imports and lists in `use`, so a layer that is not there is a failed import, and nothing writes this code any more.

## Fix

Import the layer's config by the path of its file, or by its package name, and list its call in `use`. A local layer is a folder with a `hamur.config.ts` that calls `defineConfig`, `app/` or `server/`.

@include samples/layers/use.ts
