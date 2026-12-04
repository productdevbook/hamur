## Message

```text
HAMUR_W2050 Route rule "<pattern>" timeout <rule> is at or above the <platform> function's <duration> s duration; the platform ends the function first
```

## Cause

A route rule's `timeout` is at or above the duration of the platform's function. The platform ends the function first.

## Fix

Use a shorter `timeout`.

@include samples/errors/body-limit.ts
