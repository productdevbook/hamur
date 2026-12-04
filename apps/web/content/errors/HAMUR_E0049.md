## Message

```text
HAMUR_E0049 <shown> must hold an array of { from, to, status? }
```

## Cause

The redirects JSON file holds something other than an array.

## Fix

Make the file one array of `{ from, to, status? }` objects.

@include samples/errors/redirects.json
