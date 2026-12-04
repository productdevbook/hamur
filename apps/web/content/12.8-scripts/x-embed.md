# `xEmbed`

The `xEmbed` registry script. It loads `https://platform.twitter.com/widgets.js` for the input of the example. Call `useScriptXEmbed(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.xEmbed` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.xEmbed` |
| Function | `useScriptXEmbed` of `@hamur/scripts/<library>` |
| Input keys | none |
| Default trigger | `manual` |
| Script | `https://platform.twitter.com/widgets.js` |
| Hosts | `platform.twitter.com`, `syndication.twitter.com` |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/x-embed.ts

It loads when `load()` is called or when the trigger you pass fires. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptXEmbed`: a wrong value stops the build with a message that starts with `scripts.registry.xEmbed`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
