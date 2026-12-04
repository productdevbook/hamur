## Message

```text
HAMUR_W2049 bodyLimit on "<pattern>" is above Vercel's 4.5 MB request body limit
```

## Cause

A route rule's `bodyLimit` is above Vercel's 4.5 MB request body limit.

## Fix

Use a limit of 4.5 MB or less.

@include samples/errors/body-limit.ts
