# `databuddy`

The `databuddy` registry script. It loads `https://cdn.databuddy.cc/databuddy.js` for the input of the example. Call `useScriptDatabuddy(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.databuddy` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.databuddy` |
| Function | `useScriptDatabuddy` of `@hamur/scripts/<library>` |
| Input keys | `clientId` (required) |
| Default trigger | `client` |
| Script | `https://cdn.databuddy.cc/databuddy.js` |
| Hosts | `cdn.databuddy.cc`, `basket.databuddy.cc` |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/databuddy.ts

It loads after the app mounted and the first idle callback. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptDatabuddy`: a wrong value stops the build with a message that starts with `scripts.registry.databuddy`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
