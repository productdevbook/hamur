## Message

```text
HAMUR_W2044 Route rule "<pattern>" basicAuth.password is a literal in the config file, which ends up in the repository; use env("NAME")
```

## Cause

A route rule's `basicAuth.password` is a string in the config file, which ends up in the repository.

## Fix

Declare the variable in `app/env.ts`, write `env("NAME")` and set the secret in the environment.

@include samples/errors/basic-auth.ts
