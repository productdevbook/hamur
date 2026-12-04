# `crisp`

The `crisp` registry script. It loads `https://client.crisp.chat/l.js` for the input of the example. Call `useScriptCrisp(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.crisp` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.crisp` |
| Function | `useScriptCrisp` of `@hamur/scripts/<library>` |
| Input keys | `id` (required) |
| Default trigger | `manual` |
| Script | `https://client.crisp.chat/l.js` |
| Hosts | `client.crisp.chat` |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/crisp.ts

It loads when `load()` is called or when the trigger you pass fires. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptCrisp`: a wrong value stops the build with a message that starts with `scripts.registry.crisp`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
