## Message

```text
HAMUR_W1206 Prerender wrote no path for routes marked for prerender: <paths>; give them entries, link to them, or set prerender.onUnseenRoutes: "ignore"
```

## Cause

A page is marked for prerender, and the prerender wrote no path for it.

## Fix

Give the page `entries`, link to it from a prerendered page, or set `prerender.onUnseenRoutes: "ignore"`.

@include samples/errors/prerender.ts
