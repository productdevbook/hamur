## Message

```text
HAMUR_W1234 Module "<module>" needs "<key>" <range>; <state>
```

## Cause

Hamur wrote this warning when a module asked for a version range of another module, and the other had no version or one outside the range. The range was removed with `moduleDependencies`, and nothing writes this code any more. A module's dependency on a package is a `peerDependencies` entry of its package, which the package manager checks.

## Fix

Write the range in `peerDependencies` of the package that needs the other module.
