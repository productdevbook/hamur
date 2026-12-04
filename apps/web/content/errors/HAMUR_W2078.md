## Message

```text
HAMUR_W2078 server.cdnPurge.<host>.token is a literal string, which the build writes into the server output; use env("NAME") to read it at server start
```

## Cause

`server.cdnPurge.<host>.token` is a literal string in the config, which the build writes into the server output.

## Fix

Declare the variable in `app/env.ts` and write `env("NAME")`, so the token is read at server start.

@include samples/errors/cdn-purge.ts
