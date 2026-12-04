# `snapchatPixel`

The `snapchatPixel` registry script. It loads `https://sc-static.net/scevent.min.js` for the input of the example. Call `useScriptSnapchatPixel(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.snapchatPixel` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.snapchatPixel` |
| Function | `useScriptSnapchatPixel` of `@hamur/scripts/<library>` |
| Input keys | `id` (required) |
| Default trigger | `client` |
| Script | `https://sc-static.net/scevent.min.js` |
| Hosts | `sc-static.net`, `tr.snapchat.com` |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/snapchat-pixel.ts

It loads after the app mounted and the first idle callback. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptSnapchatPixel`: a wrong value stops the build with a message that starts with `scripts.registry.snapchatPixel`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
