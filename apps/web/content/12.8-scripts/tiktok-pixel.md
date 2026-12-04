# `tiktokPixel`

The `tiktokPixel` registry script. It loads `https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=C1234567890ABCDEF&lib=ttq` for the input of the example. Call `useScriptTiktokPixel(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.tiktokPixel` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.tiktokPixel` |
| Function | `useScriptTiktokPixel` of `@hamur/scripts/<library>` |
| Input keys | `id` (required) |
| Default trigger | `client` |
| Script | `https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=C1234567890ABCDEF&lib=ttq` |
| Hosts | `analytics.tiktok.com`, `business-api.tiktok.com` |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/tiktok-pixel.ts

It loads after the app mounted and the first idle callback. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptTiktokPixel`: a wrong value stops the build with a message that starts with `scripts.registry.tiktokPixel`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
