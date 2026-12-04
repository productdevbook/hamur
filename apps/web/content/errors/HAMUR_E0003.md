## Message

```text
HAMUR_E0003 Cannot find the layer "<entry>" from <from>
```

## Cause

An `extends` entry that is a local path points at a folder that does not exist, counting from the file that lists it.

## Fix

Fix the path, or install the package if the entry names one. A local layer is a folder with `hamur.config.ts`, `app/` or `server/`.

@include samples/errors/layers.ts
