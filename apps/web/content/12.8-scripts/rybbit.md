# `rybbit`

The `rybbit` registry script. It loads `https://app.rybbit.io/api/script.js` for the input of the example. Call `useScriptRybbit(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.rybbit` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.rybbit` |
| Function | `useScriptRybbit` of `@hamur/scripts/<library>` |
| Input keys | `siteId` (required), `host` |
| Default trigger | `client` |
| Script | `https://app.rybbit.io/api/script.js` |
| Hosts | `app.rybbit.io` |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/rybbit.ts

It loads after the app mounted and the first idle callback. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptRybbit`: a wrong value stops the build with a message that starts with `scripts.registry.rybbit`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
