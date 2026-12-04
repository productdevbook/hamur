# `googleRecaptcha`

The `googleRecaptcha` registry script. It loads `https://www.google.com/recaptcha/api.js?render=6LcExample0123456789abcdefghijklmnopqrst` for the input of the example. Call `useScriptGoogleRecaptcha(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.googleRecaptcha` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.googleRecaptcha` |
| Function | `useScriptGoogleRecaptcha` of `@hamur/scripts/<library>` |
| Input keys | `siteKey` (required), `version`, `hl` |
| Default trigger | `manual` |
| Script | `https://www.google.com/recaptcha/api.js?render=6LcExample0123456789abcdefghijklmnopqrst` |
| Hosts | `www.google.com`, `www.gstatic.com` |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/google-recaptcha.ts

It loads when `load()` is called or when the trigger you pass fires. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptGoogleRecaptcha`: a wrong value stops the build with a message that starts with `scripts.registry.googleRecaptcha`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
