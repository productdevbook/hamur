## Message

```text
HAMUR_W1215 <page> links to <target>#<id>, but <target> has no element with id "<id>"
```

## Cause

A prerendered link has a `#id` fragment, and the target page has no element with the id.

## Fix

Fix the id, or the link. Set `prerender.onMissingId` to change what happens.

@include samples/errors/prerender.ts
