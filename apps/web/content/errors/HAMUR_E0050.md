## Message

```text
HAMUR_E0050 <place> must be { from: string, to: string, status?: 301 | 302 | 307 | 308 }
```

## Cause

An entry of the redirects JSON file is not `{ from: string, to: string, status? }`.

## Fix

Fix the entry named in the message.

@include samples/errors/redirects.json
