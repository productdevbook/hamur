# `metaPixel`

The `metaPixel` registry script. It loads `https://connect.facebook.net/en_US/fbevents.js` for the input of the example. Call `useScriptMetaPixel(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.metaPixel` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.metaPixel` |
| Function | `useScriptMetaPixel` of `@hamur/scripts/<library>` |
| Input keys | `id` (required) |
| Default trigger | `client` |
| Script | `https://connect.facebook.net/en_US/fbevents.js` |
| Hosts | `connect.facebook.net`, `www.facebook.com` |
| Bundle | yes: `scripts.bundle: ["metaPixel"]` |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/meta-pixel.ts

It loads after the app mounted and the first idle callback. List `metaPixel` in `scripts.bundle` and the build serves the file from your origin with a SHA-384 `integrity` (see [Bundling](/scripts#bundle-a-script-into-your-build)). The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptMetaPixel`: a wrong value stops the build with a message that starts with `scripts.registry.metaPixel`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
