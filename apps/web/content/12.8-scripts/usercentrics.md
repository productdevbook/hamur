# `usercentrics`

The `usercentrics` registry script. It loads `https://web.cmp.usercentrics.eu/ui/loader.js` for the input of the example. Call `useScriptUsercentrics(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.usercentrics` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.usercentrics` |
| Function | `useScriptUsercentrics` of `@hamur/scripts/<library>` |
| Input keys | `id` (required) |
| Default trigger | `client` |
| Script | `https://web.cmp.usercentrics.eu/ui/loader.js` |
| Hosts | `web.cmp.usercentrics.eu`, `app.usercentrics.eu`, `api.usercentrics.eu` |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/usercentrics.ts

It loads after the app mounted and the first idle callback. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptUsercentrics`: a wrong value stops the build with a message that starts with `scripts.registry.usercentrics`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
