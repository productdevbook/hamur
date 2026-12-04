# `hotjar`

The `hotjar` registry script. It loads `https://static.hotjar.com/c/hotjar-1234567.js?sv=6` for the input of the example. Call `useScriptHotjar(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.hotjar` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.hotjar` |
| Function | `useScriptHotjar` of `@hamur/scripts/<library>` |
| Input keys | `id` (required), `sv` |
| Default trigger | `client` |
| Script | `https://static.hotjar.com/c/hotjar-1234567.js?sv=6` |
| Hosts | `static.hotjar.com`, `script.hotjar.com`, `in.hotjar.com` |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/hotjar.ts

It loads after the app mounted and the first idle callback. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptHotjar`: a wrong value stops the build with a message that starts with `scripts.registry.hotjar`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
