# Changelog

## 0.3.1 (2026-12-17)

A patch release with no new features. `@hamur/fonts` now writes fallback faces for a font family your app declares itself, so text no longer shifts when the font arrives, and `hamur.config` files load synchronously in the config-file plugin.

### 🐞 Bug Fixes

- Load both sites' fonts through @hamur/fonts - in [#548](https://github.com/productdevbook/hamur/pull/548) ([aa45f0b](https://github.com/productdevbook/hamur/commit/aa45f0b4952f29b2bc09a8f59c5ed9489c88f4d6))
- **hamur**: Load hamur.config files synchronously in the config-file plugin - in [#547](https://github.com/productdevbook/hamur/pull/547) ([da1e2a0](https://github.com/productdevbook/hamur/commit/da1e2a0a6e53f9b03fe56cb98fa42b7f65e5470e))
- **@hamur/fonts**: Write fallback faces for a family the app declares itself - in [#552](https://github.com/productdevbook/hamur/pull/552) ([1b7c2fc](https://github.com/productdevbook/hamur/commit/1b7c2fc3a74c0771310332622d2858c6b58cee6a))

The UI libraries have their own release notes: [UI v0.6.0](https://github.com/productdevbook/hamur/releases/tag/ui-v0.6.0).

##### [View changes on GitHub](https://github.com/productdevbook/hamur/compare/v0.3.0...v0.3.1)

## 0.3.0 (2026-12-16)

Upgrade with `bunx hamur migrate config --write`.

### 🚨 Breaking Changes

- **hamur**:
  - The config is a module tree: one `use` list replaces `modules`, `extends` and `moduleDependencies`, and `configKey` and the module options augmentation are gone. A module's options are its call: `use: [db({ ... }), sitemap({ hostname })]`. - in [#537](https://github.com/productdevbook/hamur/pull/537) ([b73c4c6](https://github.com/productdevbook/hamur/commit/b73c4c6c8da2b9a24e9e0f642b0e603060f756bd))
  - A layer is an imported config, listed in `use` like a module. - in [#537](https://github.com/productdevbook/hamur/pull/537) ([b73c4c6](https://github.com/productdevbook/hamur/commit/b73c4c6c8da2b9a24e9e0f642b0e603060f756bd))
  - The config is a function of `{ mode, command, dev, test }`: `defineConfig` takes only `(context) => config`, and a config file that exports an object fails with `HAMUR_E0015`. - in [#537](https://github.com/productdevbook/hamur/pull/537) ([b73c4c6](https://github.com/productdevbook/hamur/commit/b73c4c6c8da2b9a24e9e0f642b0e603060f756bd))
  - The `$development`, `$production`, `$test` and `$env` blocks are gone; read `mode`, `dev` and `test` in the config function instead. - in [#537](https://github.com/productdevbook/hamur/pull/537) ([b73c4c6](https://github.com/productdevbook/hamur/commit/b73c4c6c8da2b9a24e9e0f642b0e603060f756bd))

### 🚀 Features

- **hamur**: Build the app, its layers and its modules as one tree listed in use - in [#537](https://github.com/productdevbook/hamur/pull/537) ([b73c4c6](https://github.com/productdevbook/hamur/commit/b73c4c6c8da2b9a24e9e0f642b0e603060f756bd))

### 🐞 Bug Fixes

- **hamur**:
  - Say how to break a cycle of uses - in [#544](https://github.com/productdevbook/hamur/pull/544) ([085672a](https://github.com/productdevbook/hamur/commit/085672af4a5f34e95bdb07f554e124379f31f00e))
  - Say in the agent format how many migrate rows need a hand edit - in [#543](https://github.com/productdevbook/hamur/pull/543) ([0b70783](https://github.com/productdevbook/hamur/commit/0b7078391f518b0027c3402a293d6b9a339decb6))
  - Fail the load of a first-party options key, a module pair and moduleDependencies on a module - in [#542](https://github.com/productdevbook/hamur/pull/542) ([353a0d6](https://github.com/productdevbook/hamur/commit/353a0d6b42fc773df846a7a6c5cc13f703192edc))
  - Keep the config's indentation in migrate config, and no row for a block that sets every key - in [#541](https://github.com/productdevbook/hamur/pull/541) ([82b2a94](https://github.com/productdevbook/hamur/commit/82b2a94fe6acb5316c759248fcb97954a7b54cbd))
  - Root a layer at the hamur.config file that default-exports it - in [#540](https://github.com/productdevbook/hamur/pull/540) ([2c8dcfe](https://github.com/productdevbook/hamur/commit/2c8dcfe413d9ab86c2edf67f7c992ff462323443))
  - Name moduleDependencies' replacement and test unknown keys in every branch - in [#539](https://github.com/productdevbook/hamur/pull/539) ([6e31ddb](https://github.com/productdevbook/hamur/commit/6e31ddb3352a1d72c8a09a2f424c2701f92ee895))
  - Replace queried and SVG module files through replaceFile - in [#533](https://github.com/productdevbook/hamur/pull/533) ([ce6d1fa](https://github.com/productdevbook/hamur/commit/ce6d1fad22085c6faab3ab8f7c5e7952431975f0))
  - Name project files with / on Windows in the link check and the door error - in [#527](https://github.com/productdevbook/hamur/pull/527) ([13599ca](https://github.com/productdevbook/hamur/commit/13599ca657ac28085d30a4fdf3c1cbf9cddb4bd9))
- **@hamur/adapter-html**: Write vue and html module ids with / on Windows - in [#525](https://github.com/productdevbook/hamur/pull/525) ([33364ce](https://github.com/productdevbook/hamur/commit/33364ce1824a457c659449f0261ce95e73b80d5a))
- **@hamur/fonts**: Replace font cache files Windows holds open, and retry the removal of test folders - in [#526](https://github.com/productdevbook/hamur/pull/526) ([4a7f9f7](https://github.com/productdevbook/hamur/commit/4a7f9f7376968655e9f3f5fb9bfa884fedb7276f))
- **@hamur/vite-compat**: Give Vite plugins ids written with / on Windows - in [#531](https://github.com/productdevbook/hamur/pull/531) ([c9903f5](https://github.com/productdevbook/hamur/commit/c9903f5bc0e8bfcf64ed60134e074c4edfd1a260))

### 📖 Documentation

- Add a monorepo example with a shared layer package and a local layer - in [#545](https://github.com/productdevbook/hamur/pull/545) ([dc9ddba](https://github.com/productdevbook/hamur/commit/dc9ddba5281df2dc2b6306a1aa9253398633292f))
- Map Nuxt's config forms to use and the config function - in [#538](https://github.com/productdevbook/hamur/pull/538) ([0b69c12](https://github.com/productdevbook/hamur/commit/0b69c12448bed4c774529d5db3c724ce89d35764))

##### [View changes on GitHub](https://github.com/productdevbook/hamur/compare/v0.2.0...v0.3.0)

## 0.2.0 (2026-12-16)

### 🚀 Features

- **hamur**:
  - Count page scripts in the route report - in [#520](https://github.com/productdevbook/hamur/pull/520) ([bda3d2f](https://github.com/productdevbook/hamur/commit/bda3d2f2bc668349e2449a83c25f19e62e9a1cd6))
  - `app.hydrate` makes every page an island page - in [#517](https://github.com/productdevbook/hamur/pull/517) ([76c4cb9](https://github.com/productdevbook/hamur/commit/76c4cb9da9a2ee45afca76e8f8ecd91cb7b4063f))
  - Page scripts, a small script of a component without an island - in [#515](https://github.com/productdevbook/hamur/pull/515) ([38c609e](https://github.com/productdevbook/hamur/commit/38c609ef1037a448bbe2651c881534a135f6ee06))

### 🐞 Bug Fixes

- **hamur**:
  - Link the stylesheets of server-only components and server islands - in [#524](https://github.com/productdevbook/hamur/pull/524) ([611bb8e](https://github.com/productdevbook/hamur/commit/611bb8ecbeddc648e5322b4bf97071c444630476))
  - Keep the stylesheets of components on island and server-only pages - in [#512](https://github.com/productdevbook/hamur/pull/512) ([07107c3](https://github.com/productdevbook/hamur/commit/07107c34717217c0f06e1e33986f5d3ba46753df))
- **@hamur/adapter-vue**: Keep the edit of a component saved together with a module it imports - in [#516](https://github.com/productdevbook/hamur/pull/516) ([dee9e24](https://github.com/productdevbook/hamur/commit/dee9e2408566922163898acd5a07860b9b3e56e4))

### 🏎 Performance

- Serve sponsor avatars as WebP at the size they are shown - in [#522](https://github.com/productdevbook/hamur/pull/522) ([4e85c25](https://github.com/productdevbook/hamur/commit/4e85c2541089c0fd05757770a8d972b5bea4bb90))
- The docs site hydrates islands, not whole pages - in [#509](https://github.com/productdevbook/hamur/pull/509) ([862ab87](https://github.com/productdevbook/hamur/commit/862ab87e78cdae3841cdf9e3a4af1060e0f8fb42))
- Less repeated build work in the tests - in [#505](https://github.com/productdevbook/hamur/pull/505) ([470af04](https://github.com/productdevbook/hamur/commit/470af0495656907076c08c4e3145ba08ea389b47))
- **hamur**: Build declarations once per tsconfig and drop repeated CI work - in [#498](https://github.com/productdevbook/hamur/pull/498) ([0dfe915](https://github.com/productdevbook/hamur/commit/0dfe915e1797ee93d9441fe9e3a9c0cb7b1a9e6d))
- **@hamur/adapter-angular**: Less repeated work in the browser tests and the published packages - in [#506](https://github.com/productdevbook/hamur/pull/506) ([701c0bf](https://github.com/productdevbook/hamur/commit/701c0bf708f634c860f99b4a83f163edb0b10e45))
- **@hamur/content**: Content search needs no client plugin - in [#510](https://github.com/productdevbook/hamur/pull/510) ([e6469db](https://github.com/productdevbook/hamur/commit/e6469db7b5a6e1a777cf8f249472fef8a8531739))

### 📖 Documentation

- Say which stylesheets an island page and a server-only page link - in [#511](https://github.com/productdevbook/hamur/pull/511) ([1495530](https://github.com/productdevbook/hamur/commit/149553047f5420b17f099c440c62086f58517e13))
- Say how a static site ships little or no JavaScript - in [#507](https://github.com/productdevbook/hamur/pull/507) ([4ab7439](https://github.com/productdevbook/hamur/commit/4ab743946f0c56dd50b2edc973af1d9825826f3d))

##### [View changes on GitHub](https://github.com/productdevbook/hamur/compare/v0.1.0...v0.2.0)

## 0.1.0 (2026-12-15)

### 🚨 Breaking Changes

- **hamur**: `hamur/diagnostics/<block>` and `hamur/diagnostics/<block>/HAMUR_<code>` are gone, for every block. The table of a package is `@hamur/<package>/diagnostics` (`hamur/diagnostics/auth` is `@hamur/auth/diagnostics`). A package writes its code from its own constant `{ code, message }`, passed to `diagnostic` or `DiagnosticError` of `hamur/kit` or `hamur/server/internal`. The text of hamur's own codes is at https://server.hamur.dev/errors/HAMUR_<code> and has no import path. `DiagnosticCode` no longer holds the codes of the packages. - by [@productdevbook](https://github.com/productdevbook) in [#497](https://github.com/productdevbook/hamur/pull/497) ([9ccf9f0](https://github.com/productdevbook/hamur/commit/9ccf9f08fd814a891e131f9a9ce8fea8183b2c2e))
- **@hamur/starters**: Hamur refuses to start on Bun 1.4.4. Run `bun upgrade`. - by [@productdevbook](https://github.com/productdevbook) in [#501](https://github.com/productdevbook/hamur/pull/501) ([d2d2ff2](https://github.com/productdevbook/hamur/commit/d2d2ff29a1fdf17a2b8d3baa190c5533e79c1d7f))

### 🚀 Features

- Release hamur ui 0.5.0 - by [@productdevbook](https://github.com/productdevbook) in [#489](https://github.com/productdevbook/hamur/pull/489) ([d353ef1](https://github.com/productdevbook/hamur/commit/d353ef11779215f60ac079cad23cbfb5a56b0b30))
- **hamur**:
  - Hamur upgrade moves every first-party package to one exact version - by [@productdevbook](https://github.com/productdevbook) in [#482](https://github.com/productdevbook/hamur/pull/482) ([0d12cd2](https://github.com/productdevbook/hamur/commit/0d12cd2e7b862beb04c6efc076d1c349e94c58c8))
  - Read a package's diagnostics from its own table - by [@productdevbook](https://github.com/productdevbook) in [#479](https://github.com/productdevbook/hamur/pull/479) ([55728f6](https://github.com/productdevbook/hamur/commit/55728f6b2d217af4de92a2b5e70debae52579dbe))

### 🐞 Bug Fixes

- Keep every line of a breaking change in the release notes ([ad5b8b6](https://github.com/productdevbook/hamur/commit/ad5b8b67828dc697da4083b51acec2548fdd87de))
- **hamur**:
  - Find a request read another prerendered page's call made first - by [@productdevbook](https://github.com/productdevbook) in [#499](https://github.com/productdevbook/hamur/pull/499) ([b2d7a4a](https://github.com/productdevbook/hamur/commit/b2d7a4af61a51b3cde3edf232d7cee771a97da33))
  - Read Windows paths and stack frames in packages - by [@productdevbook](https://github.com/productdevbook) in [#493](https://github.com/productdevbook/hamur/pull/493) ([e708d6f](https://github.com/productdevbook/hamur/commit/e708d6f3bd03fa013855970e5cdb97bd2fce7e27))
  - Match a Windows stack frame to its load file - by [@productdevbook](https://github.com/productdevbook) in [#483](https://github.com/productdevbook/hamur/pull/483) ([82dadb1](https://github.com/productdevbook/hamur/commit/82dadb1a3cc318f7250f19c19b2470711d9be0e5))
  - Write project paths with / on Windows - by [@productdevbook](https://github.com/productdevbook) in [#481](https://github.com/productdevbook/hamur/pull/481) ([1dd16fa](https://github.com/productdevbook/hamur/commit/1dd16fa2ca2dc81bbffd4cbf6d218863e39768f1))
  - Replace a storage file Windows holds open - by [@productdevbook](https://github.com/productdevbook) in [#480](https://github.com/productdevbook/hamur/pull/480) ([a4069d2](https://github.com/productdevbook/hamur/commit/a4069d2118e4f5d5b6b72ea2a65579e512af8710))
- **@hamur/adapter-preact**: A layout shows no error once the page after an error page is on screen - by [@productdevbook](https://github.com/productdevbook) in [#500](https://github.com/productdevbook/hamur/pull/500) ([456c72b](https://github.com/productdevbook/hamur/commit/456c72bc56b9aaa34771bfd8d77f972f36399f03))
- **@hamur/adapter-qwik**: Keep a useState or useCookie write made while the client starts - by [@productdevbook](https://github.com/productdevbook) in [#502](https://github.com/productdevbook/hamur/pull/502) ([cc90a85](https://github.com/productdevbook/hamur/commit/cc90a85b188e06cf19ff6e7f6d75f1799fb2caa5))
- **@hamur/adapter-svelte**: Keep svelte's flags when a hot update evaluates them again - by [@productdevbook](https://github.com/productdevbook) in [#486](https://github.com/productdevbook/hamur/pull/486) ([0cb392a](https://github.com/productdevbook/hamur/commit/0cb392a3c00af0307c6acd7fcd95fb1243f5a1d6))
- **@hamur/adapter-vue**: UseError in a layout follows the page on screen - by [@productdevbook](https://github.com/productdevbook) in [#503](https://github.com/productdevbook/hamur/pull/503) ([0ee2f4f](https://github.com/productdevbook/hamur/commit/0ee2f4f361cdc8284caaa5c0f4fdafb35236faf4))

### 💅 Refactors

- **hamur**: Remove the diagnostics paths of hamur - by [@productdevbook](https://github.com/productdevbook) in [#497](https://github.com/productdevbook/hamur/pull/497) ([9ccf9f0](https://github.com/productdevbook/hamur/commit/9ccf9f08fd814a891e131f9a9ce8fea8183b2c2e))
- **@hamur/db**: Let the adapters and modules own their diagnostics, one message per code - by [@productdevbook](https://github.com/productdevbook) in [#487](https://github.com/productdevbook/hamur/pull/487) ([5ee5a72](https://github.com/productdevbook/hamur/commit/5ee5a72817c279f4a6d27f63b95e359587e2b4ff))

### 📖 Documentation

- Every package is released at hamur's version - by [@productdevbook](https://github.com/productdevbook) in [#494](https://github.com/productdevbook/hamur/pull/494) ([4a81f4c](https://github.com/productdevbook/hamur/commit/4a81f4cf328889f81d681738f6824139b545c2d3))

##### [View changes on GitHub](https://github.com/productdevbook/hamur/compare/v0.0.9...v0.1.0)

## 0.0.9 (2026-12-14)

<details>
<summary>Packages (17)</summary>

| Package              | Version |
| -------------------- | ------- |
| hamur                | 0.0.9   |
| @hamur/adapter-vue   | 0.0.9   |
| @hamur/auth          | 0.0.9   |
| @hamur/blob          | 0.0.9   |
| @hamur/content       | 0.0.9   |
| @hamur/db            | 0.0.9   |
| @hamur/devtools      | 0.0.9   |
| @hamur/i18n          | 0.0.9   |
| @hamur/image         | 0.0.9   |
| @hamur/mail          | 0.0.9   |
| @hamur/notifications | 0.0.9   |
| @hamur/og-image      | 0.0.9   |
| @hamur/pwa           | 0.0.9   |
| @hamur/seo           | 0.0.9   |
| @hamur/starters      | 0.0.9   |
| @hamur/test-utils    | 0.0.9   |
| create-hamur         | 0.0.9   |

</details>

Unchanged, and still the versions to install with it: @hamur/adapter-angular 0.0.7, @hamur/adapter-html 0.0.8, @hamur/adapter-preact 0.0.7, @hamur/adapter-qwik 0.0.7, @hamur/adapter-react 0.0.7, @hamur/adapter-solid 0.0.8, @hamur/adapter-svelte 0.0.8, @hamur/alpine 0.0.6, @hamur/css 0.0.7, @hamur/fonts 0.0.7, @hamur/fumadocs 0.0.5, @hamur/icon 0.0.7, @hamur/scripts 0.0.7, @hamur/tailwind 0.0.6, @hamur/vite-compat 0.0.7.

### 🐞 Bug Fixes

- **hamur**:
  - Replace files Windows holds open, and read a drive path from a URL - in [#473](https://github.com/productdevbook/hamur/pull/473) ([c747443](https://github.com/productdevbook/hamur/commit/c747443ed85aad617d0a886800354fe7252e116c))
  - Bound a handler call's input, and fuzz its decoders - in [#470](https://github.com/productdevbook/hamur/pull/470) ([6d52044](https://github.com/productdevbook/hamur/commit/6d520449fc7fcb826722dc2452dba64e046d220c))
- **@hamur/adapter-vue**: Import a file on another Windows drive by its absolute path - in [#472](https://github.com/productdevbook/hamur/pull/472) ([657635e](https://github.com/productdevbook/hamur/commit/657635ec344a3da6c0c98e96b6d3348848782283))

### 🏎 Performance

- **hamur**:
  - Load the diagnostics table without a module per code, and publish one file per block - in [#475](https://github.com/productdevbook/hamur/pull/475) ([4580174](https://github.com/productdevbook/hamur/commit/4580174ba52efb61616835e2a1580b7b5c5a7cbb))
  - Build the navigator's navigation-only parts in the engine chunk - in [#471](https://github.com/productdevbook/hamur/pull/471) ([d4ee759](https://github.com/productdevbook/hamur/commit/d4ee7594a231ba4b95b75a84bb5789b3a3532582))
  - Load server function calls, event streams and live queries only where a page uses them - in [#468](https://github.com/productdevbook/hamur/pull/468) ([f06cc7f](https://github.com/productdevbook/hamur/commit/f06cc7f244e884fd9ca035a1860a8d820bd0b902))

##### [View changes on GitHub](https://github.com/productdevbook/hamur/compare/v0.0.8...v0.0.9)

## 0.0.8 (2026-12-14)

<details>
<summary>Packages (28)</summary>

| Package                | Version |
| ---------------------- | ------- |
| hamur                  | 0.0.8   |
| @hamur/adapter-angular | 0.0.7   |
| @hamur/adapter-html    | 0.0.8   |
| @hamur/adapter-preact  | 0.0.7   |
| @hamur/adapter-qwik    | 0.0.7   |
| @hamur/adapter-react   | 0.0.7   |
| @hamur/adapter-solid   | 0.0.8   |
| @hamur/adapter-svelte  | 0.0.8   |
| @hamur/adapter-vue     | 0.0.8   |
| @hamur/auth            | 0.0.8   |
| @hamur/blob            | 0.0.8   |
| @hamur/content         | 0.0.8   |
| @hamur/css             | 0.0.7   |
| @hamur/db              | 0.0.8   |
| @hamur/devtools        | 0.0.8   |
| @hamur/fonts           | 0.0.7   |
| @hamur/i18n            | 0.0.8   |
| @hamur/icon            | 0.0.7   |
| @hamur/image           | 0.0.8   |
| @hamur/mail            | 0.0.8   |
| @hamur/notifications   | 0.0.8   |
| @hamur/og-image        | 0.0.8   |
| @hamur/pwa             | 0.0.8   |
| @hamur/scripts         | 0.0.7   |
| @hamur/seo             | 0.0.8   |
| @hamur/starters        | 0.0.8   |
| @hamur/test-utils      | 0.0.8   |
| create-hamur           | 0.0.8   |

</details>

Unchanged, and still the versions to install with it: @hamur/alpine 0.0.6, @hamur/fumadocs 0.0.5, @hamur/tailwind 0.0.6, @hamur/vite-compat 0.0.7.

### 🚀 Features

- Add @hamur/ui-nuxt, a Nuxt module for the UI library - in [#420](https://github.com/productdevbook/hamur/pull/420) ([08e572f](https://github.com/productdevbook/hamur/commit/08e572f95ebf01fca9cbdb774a68dd3e8a85cd04))
- Release hamur ui 0.4.0 - in [#411](https://github.com/productdevbook/hamur/pull/411) ([5a5ab6c](https://github.com/productdevbook/hamur/commit/5a5ab6c45541e5bb62f99e3dbb87b770d4b1cbd7))
- **hamur**:
  - Refuse unreviewed entries in the plain-error lists - in [#458](https://github.com/productdevbook/hamur/pull/458) ([f0e4932](https://github.com/productdevbook/hamur/commit/f0e49325295b945535252c045fdc16d5dd29cabb))
  - Answer route rules from the platform's own routes, with env targets - in [#461](https://github.com/productdevbook/hamur/pull/461) ([884c036](https://github.com/productdevbook/hamur/commit/884c0368bc4a0a5cf988972d3b1af73a60e2c679))
  - `experimental.islands` and `experimental.offlineRetry` graduate to `islands` and `app.offlineRetry` - in [#457](https://github.com/productdevbook/hamur/pull/457) ([05fcd0f](https://github.com/productdevbook/hamur/commit/05fcd0f18198c2a10ebfe40c82e30404f171569d))
  - Give the plain errors of shared, authz, log and storage a code - in [#455](https://github.com/productdevbook/hamur/pull/455) ([33da918](https://github.com/productdevbook/hamur/commit/33da9182847db6666d2ca4f1675aa9909c567d2c))
  - Give the remaining plain errors of the server a code - in [#454](https://github.com/productdevbook/hamur/pull/454) ([6194b96](https://github.com/productdevbook/hamur/commit/6194b96e8edc8abfbe71ea4bc925a9f531271d68))
  - Give the plain errors of the server's protocol handlers a code - in [#446](https://github.com/productdevbook/hamur/pull/446) ([e7456c1](https://github.com/productdevbook/hamur/commit/e7456c14ce1b59d22fe35cd16f57f24963c765a5))
  - Give the plain errors of the server's access, CORS and route rules a code - in [#445](https://github.com/productdevbook/hamur/pull/445) ([c1db98a](https://github.com/productdevbook/hamur/commit/c1db98a1e8b3f382967df94b6faf88199b4f823f))
  - Give the plain errors of the server's secrets and env a code - in [#444](https://github.com/productdevbook/hamur/pull/444) ([f56a208](https://github.com/productdevbook/hamur/commit/f56a208937e85fd6a95487d8bc28bb8684fadd46))
  - Give the plain errors of the server's storage, cache and sessions a code - in [#443](https://github.com/productdevbook/hamur/pull/443) ([b355fa9](https://github.com/productdevbook/hamur/commit/b355fa9eecbb2fdd8e23e5fb85a5c008140effbd))
  - Give the plain errors of the build and the import guard a code - in [#429](https://github.com/productdevbook/hamur/pull/429) ([6c341ec](https://github.com/productdevbook/hamur/commit/6c341ec17e53f84f51eaaa5bf2608d7fa903e19e))
  - Give the plain errors of the modules a code - in [#428](https://github.com/productdevbook/hamur/pull/428) ([69f7e5e](https://github.com/productdevbook/hamur/commit/69f7e5e117b50a4d0a4acd902918b0c630d8fb97))
  - Give the plain errors of the presets a code - in [#427](https://github.com/productdevbook/hamur/pull/427) ([dc57371](https://github.com/productdevbook/hamur/commit/dc57371b6ae51cae7e62a84df96355c968e7bd68))
- **@hamur/adapter-react**: Run the React Compiler under hamur dev - in [#460](https://github.com/productdevbook/hamur/pull/460) ([af6dbab](https://github.com/productdevbook/hamur/commit/af6dbaba11913034c1a44a8c87d4d0546858b7ad))
- **@hamur/image**:
  - Add the aliyun, awsAmplify, builderio, caisy, cloudimage, directus, filerobot, flyimg and github image providers - in [#432](https://github.com/productdevbook/hamur/pull/432) ([86b29a5](https://github.com/productdevbook/hamur/commit/86b29a531a44f4c87fd5b94994289a9c221a1c9d))
  - Add the sirv, strapi5, umbraco, unsplash, wagtail, edgeonePages and netlifyLargeMedia providers - in [#431](https://github.com/productdevbook/hamur/pull/431) ([69afead](https://github.com/productdevbook/hamur/commit/69afead79d131fef10a1b573ca76f509ed1df0b9))
  - Presets with sizes, provider defaults, object sizes, endpoint options, getMeta, typed modifiers, background and blur - in [#437](https://github.com/productdevbook/hamur/pull/437) ([532f9a6](https://github.com/productdevbook/hamur/commit/532f9a6131275a8a7e534f05946eaa5b00200f1a))
  - Add the glide, gumlet, hygraph, imageengine, picsum, prepr, prismic and shopify providers - in [#433](https://github.com/productdevbook/hamur/pull/433) ([77e1342](https://github.com/productdevbook/hamur/commit/77e1342bc2e69dc00cee8aaa64f93bb86880f661))

### 🐞 Bug Fixes

- **hamur**:
  - Prerender a cloudflare app that imports cloudflare:workers - in [#466](https://github.com/productdevbook/hamur/pull/466) ([9cb5ee0](https://github.com/productdevbook/hamur/commit/9cb5ee0ae76664092f0eb8c93cb2a698948006a2))
  - Keep the transport table and response status checks out of the production client - in [#463](https://github.com/productdevbook/hamur/pull/463) ([b009b4e](https://github.com/productdevbook/hamur/commit/b009b4ef5d808a6be04a1d43542994cedc3d0b58))
  - Content pages with trailing slashes, and the error in layouts - in [#449](https://github.com/productdevbook/hamur/pull/449) ([4d014ec](https://github.com/productdevbook/hamur/commit/4d014ece92240fd3bc8361cb59c3462a5104bec7))
  - Keep sideEffects in published packages, run islands in dev, and wake visible islands without a box - in [#451](https://github.com/productdevbook/hamur/pull/451) ([edb4705](https://github.com/productdevbook/hamur/commit/edb47054387485f3367cf141e2fd6ff4790c7274))
  - Server CJS interop in split bundles, workspace externals, and imports in server and shared tsconfigs - in [#450](https://github.com/productdevbook/hamur/pull/450) ([d133703](https://github.com/productdevbook/hamur/commit/d133703b972bdac62803d9c8976bbb019d96ef3d))
  - Migrate next leaves no load file for data a page only shows - in [#435](https://github.com/productdevbook/hamur/pull/435) ([c9fbab8](https://github.com/productdevbook/hamur/commit/c9fbab892753e53665ed9cc271bd0d82022f990b))
  - Navigate in place to a rerouted path and past a redirect rule whose condition does not hold - in [#434](https://github.com/productdevbook/hamur/pull/434) ([c52ff42](https://github.com/productdevbook/hamur/commit/c52ff42f079e0a1feecc13cda7c931714e2d6f7b))
  - Skip unchanged modules Bun re-sends in the first hot update - in [#441](https://github.com/productdevbook/hamur/pull/441) ([81e5eab](https://github.com/productdevbook/hamur/commit/81e5eab22673acadc240ca0fa58c32808332f518))
  - Resolve a door re-export to .tsx, .jsx and the other server file forms - in [#436](https://github.com/productdevbook/hamur/pull/436) ([4a9eeb7](https://github.com/productdevbook/hamur/commit/4a9eeb7f6f0045034697bf3f90e821585ea0acc9))
- **@hamur/adapter-preact**: Type Link's event handlers when to is not a literal - in [#447](https://github.com/productdevbook/hamur/pull/447) ([15782e9](https://github.com/productdevbook/hamur/commit/15782e9ebd32ac9a6758e5a07c1c17642c7a0599))
- **@hamur/adapter-vue**: Keep a Vue component's state when an update re-runs it unchanged - in [#408](https://github.com/productdevbook/hamur/pull/408) ([eac1f59](https://github.com/productdevbook/hamur/commit/eac1f59d96b3dfd181ac4683a907f1553ceecea1))
- **@hamur/image**: List the qualities an Img or Picture uses in the Vercel images.qualities - in [#430](https://github.com/productdevbook/hamur/pull/430) ([4f89908](https://github.com/productdevbook/hamur/commit/4f89908f8247d0e117256ba11ea0357935e57f94))

### 🏎 Performance

- **hamur**:
  - Load the navigation code at its first use - in [#448](https://github.com/productdevbook/hamur/pull/448) ([d734297](https://github.com/productdevbook/hamur/commit/d734297b0ec7529ecc62a7462825ec408ce7242f))
  - Preload what a document's start runs, and fetch the chunk graph at first need - in [#419](https://github.com/productdevbook/hamur/pull/419) ([bca09f2](https://github.com/productdevbook/hamur/commit/bca09f294ec29d92e53e04a3ff0b61bfd6e17096))
  - Request the client's scripts at low priority so the first paint goes first - in [#439](https://github.com/productdevbook/hamur/pull/439) ([ed5e56a](https://github.com/productdevbook/hamur/commit/ed5e56a830183e4a3a268630b92e2ca345650099))
  - Run a client plugin on an island page only when an island can read it - in [#410](https://github.com/productdevbook/hamur/pull/410) ([0643766](https://github.com/productdevbook/hamur/commit/064376691b1260d3a93b749a24a92cc1325eee85))

### 💅 Refactors

- **hamur**:
  - Drop the list of texts from diagnostic rows and reject a text where a row has a message - in [#425](https://github.com/productdevbook/hamur/pull/425) ([dc12c50](https://github.com/productdevbook/hamur/commit/dc12c502f067bee2654191afd969cd15773e81c4))
  - Give every build diagnostic one message - in [#424](https://github.com/productdevbook/hamur/pull/424) ([78eee0f](https://github.com/productdevbook/hamur/commit/78eee0fc713e607daebce8ff9e830f66ab40db1f))
  - Give the module and package diagnostics one message each - in [#423](https://github.com/productdevbook/hamur/pull/423) ([544a1a8](https://github.com/productdevbook/hamur/commit/544a1a8cd326479867e918f543ba14285cd5b3ae))
  - Give every config diagnostic one message - in [#422](https://github.com/productdevbook/hamur/pull/422) ([4620dc3](https://github.com/productdevbook/hamur/commit/4620dc30dbc39e3d338d72fa1efb4d9ca6790c5d))
  - Move the Markdown runtime diagnostics to per-code constants and finish most build rows - in [#417](https://github.com/productdevbook/hamur/pull/417) ([ed7cc99](https://github.com/productdevbook/hamur/commit/ed7cc990fd558430c94c949bed033e5a0a654927))
  - Move the adapter diagnostics to per-code text constants - in [#418](https://github.com/productdevbook/hamur/pull/418) ([5a998a4](https://github.com/productdevbook/hamur/commit/5a998a4e5cea7e57e917124b502edc16797bc0cb))
  - Move the remaining runtime server diagnostics to per-code text constants - in [#415](https://github.com/productdevbook/hamur/pull/415) ([a1a8ba6](https://github.com/productdevbook/hamur/commit/a1a8ba680e32c4f763359af13fb4e5f769487193))
  - Give the runtime rows of the server diagnostics per-code text constants - in [#413](https://github.com/productdevbook/hamur/pull/413) ([5cf4f12](https://github.com/productdevbook/hamur/commit/5cf4f12c061c4aea7eec136a9d0f37b1ab8c6fb5))
  - Give runtime diagnostics per-code text constants and move the client block to them - in [#405](https://github.com/productdevbook/hamur/pull/405) ([f60e9d9](https://github.com/productdevbook/hamur/commit/f60e9d9698dfe178483855a56949dd3ee1fff843))

##### [View changes on GitHub](https://github.com/productdevbook/hamur/compare/v0.0.7...v0.0.8)

## 0.0.7 (2026-12-13)

<details>
<summary>Packages (28)</summary>

| Package               | Version |
| --------------------- | ------- |
| hamur                 | 0.0.7   |
| @hamur/adapter-html   | 0.0.7   |
| @hamur/adapter-qwik   | 0.0.6   |
| @hamur/adapter-solid  | 0.0.7   |
| @hamur/adapter-svelte | 0.0.7   |
| @hamur/adapter-vue    | 0.0.7   |
| @hamur/alpine         | 0.0.6   |
| @hamur/auth           | 0.0.7   |
| @hamur/blob           | 0.0.7   |
| @hamur/content        | 0.0.7   |
| @hamur/css            | 0.0.6   |
| @hamur/db             | 0.0.7   |
| @hamur/devtools       | 0.0.7   |
| @hamur/fonts          | 0.0.6   |
| @hamur/i18n           | 0.0.7   |
| @hamur/icon           | 0.0.6   |
| @hamur/image          | 0.0.7   |
| @hamur/mail           | 0.0.7   |
| @hamur/notifications  | 0.0.7   |
| @hamur/og-image       | 0.0.7   |
| @hamur/pwa            | 0.0.7   |
| @hamur/scripts        | 0.0.6   |
| @hamur/seo            | 0.0.7   |
| @hamur/starters       | 0.0.7   |
| @hamur/tailwind       | 0.0.6   |
| @hamur/test-utils     | 0.0.7   |
| @hamur/vite-compat    | 0.0.7   |
| create-hamur          | 0.0.7   |

</details>

Unchanged, and still the versions to install with it: @hamur/adapter-angular 0.0.6, @hamur/adapter-preact 0.0.6, @hamur/adapter-react 0.0.6, @hamur/fumadocs 0.0.5.

### 🚀 Features

- **hamur**:
  - Type route rules from one declaration and let a module declare the rule keys it owns - in [#387](https://github.com/productdevbook/hamur/pull/387) ([5938e81](https://github.com/productdevbook/hamur/commit/5938e81b156d7927cd68964940b61f28cb4a634f))
  - A diagnostic row can carry its message, filled by diagnostic(code, values) - in [#343](https://github.com/productdevbook/hamur/pull/343) ([39d3233](https://github.com/productdevbook/hamur/commit/39d3233b0f2c2aeaa617186df1d79488238e13af))

### 🐞 Bug Fixes

- **hamur**:
  - Let app/error read meta.hydrate and meta.scripts like _not-found - in [#401](https://github.com/productdevbook/hamur/pull/401) ([a6faa73](https://github.com/productdevbook/hamur/commit/a6faa73e13a082312e3f7356763df397cf0a5b9f))
  - Leave hreflang and og:locale:alternate out of a noindex page - in [#396](https://github.com/productdevbook/hamur/pull/396) ([ffe2d46](https://github.com/productdevbook/hamur/commit/ffe2d460fa0998e241bb25de2acb7e31d024beca))
  - Register the service worker on island pages too - in [#397](https://github.com/productdevbook/hamur/pull/397) ([8aee8c2](https://github.com/productdevbook/hamur/commit/8aee8c21e07998284b7de7eb0fca71f83226c730))
  - Honour _not-found's own hydrate meta, and answer `*/*` with HTML on page URLs - in [#373](https://github.com/productdevbook/hamur/pull/373) ([f5656a5](https://github.com/productdevbook/hamur/commit/f5656a5f15ebe5b7fc37a2d566ce6ea3913784fd))
  - Print a start error of the node server without the source line - in [#381](https://github.com/productdevbook/hamur/pull/381) ([dfa98c1](https://github.com/productdevbook/hamur/commit/dfa98c15b73a8e055e1d4aa53f28e50df57f627f))
  - Include shared/ in the island tsconfig, keep a raw Response's body type, add $fetch maxBytes - in [#367](https://github.com/productdevbook/hamur/pull/367) ([ffc5fb1](https://github.com/productdevbook/hamur/commit/ffc5fb18e65c13e01cc3b5c649db0e71587f0b81))
  - Answer a throw that escapes the handler on Bun with Hamur's 500 and a log line - in [#364](https://github.com/productdevbook/hamur/pull/364) ([a657426](https://github.com/productdevbook/hamur/commit/a6574268f74fae9e342d47094114d0a43a925ecf))
  - Write no canonical or og:url on a not-found or error page - in [#349](https://github.com/productdevbook/hamur/pull/349) ([bb8c762](https://github.com/productdevbook/hamur/commit/bb8c762c7fd2d0643689bd9cdb2697d7da96d535))
  - Write app/icon.svg in every init template so the first page load makes no favicon 404 - in [#352](https://github.com/productdevbook/hamur/pull/352) ([611791c](https://github.com/productdevbook/hamur/commit/611791c187053777acbb93ad20d426073633ad06))
- **@hamur/adapter-qwik**: Write the qwikloader in the head, never inside the page's content - in [#354](https://github.com/productdevbook/hamur/pull/354) ([b56f090](https://github.com/productdevbook/hamur/commit/b56f09034ff7c1bedfa93390d3be09ddebb3b165))
- **@hamur/i18n**: Run client plugins on island pages, so useI18n works inside an island - in [#372](https://github.com/productdevbook/hamur/pull/372) ([fac0529](https://github.com/productdevbook/hamur/commit/fac052971947b2b43825fd7f39df55ca1df20cf3))

### 🏎 Performance

- **hamur**:
  - Load only what an html island page's islands read - in [#402](https://github.com/productdevbook/hamur/pull/402) ([a09c266](https://github.com/productdevbook/hamur/commit/a09c2667582f00255097f926c7326ae807543224))
  - Skip the payload request for a page whose payload file holds nothing - in [#395](https://github.com/productdevbook/hamur/pull/395) ([4a5b059](https://github.com/productdevbook/hamur/commit/4a5b05984662a5339205e4c846944e2d90246107))
  - Load the app adapter's island entry only for its own islands - in [#369](https://github.com/productdevbook/hamur/pull/369) ([cc5ff25](https://github.com/productdevbook/hamur/commit/cc5ff25a1af31732160321e98171a7bc414f2b96))
  - Start the idle preload only after the page's own files have finished - in [#356](https://github.com/productdevbook/hamur/pull/356) ([d3e1524](https://github.com/productdevbook/hamur/commit/d3e1524eff124203ac0d64294e6d8af0f3c874c7))
- **@hamur/adapter-html**: Load only the islands runtime on an island page - in [#380](https://github.com/productdevbook/hamur/pull/380) ([3449be4](https://github.com/productdevbook/hamur/commit/3449be445a2b0bb156142b512c4e00fd6b7b50b9))
- **@hamur/adapter-qwik**:
  - Render a Link again only when its match changes - in [#371](https://github.com/productdevbook/hamur/pull/371) ([aa2166d](https://github.com/productdevbook/hamur/commit/aa2166d50bbf74e9f3ab7f389ce85feada5cf691))
  - Preload the app modules chunk and the Qwik update listener - in [#350](https://github.com/productdevbook/hamur/pull/350) ([6a32039](https://github.com/productdevbook/hamur/commit/6a3203904a92f6c70c1bb68702000b752bf68817))

### 💅 Refactors

- **hamur**:
  - Write the last build diagnostic messages once, in their rows - in [#400](https://github.com/productdevbook/hamur/pull/400) ([9857844](https://github.com/productdevbook/hamur/commit/9857844995839837bc26d54039267ecb7e0ca85d))
  - Write the rest of the config diagnostic messages once, in their rows - in [#398](https://github.com/productdevbook/hamur/pull/398) ([5a7485e](https://github.com/productdevbook/hamur/commit/5a7485e827da4b011363fa06b122af8c793505cb))
  - Write the next build diagnostic messages once, in their rows - in [#399](https://github.com/productdevbook/hamur/pull/399) ([2a7aa29](https://github.com/productdevbook/hamur/commit/2a7aa29a3077e1500c6efcbe9b0bdb11e62f7e33))
  - Write the first build diagnostic messages once, in their rows - in [#394](https://github.com/productdevbook/hamur/pull/394) ([33f0f44](https://github.com/productdevbook/hamur/commit/33f0f441f990db32942295e24c7373892757e02e))
  - Write the first half of the config diagnostic messages once, in their rows - in [#392](https://github.com/productdevbook/hamur/pull/392) ([3e57256](https://github.com/productdevbook/hamur/commit/3e57256e8a26e5aafddc5b2327a71ee0094b1955))
  - Write the server preset diagnostic messages once, in their rows - in [#393](https://github.com/productdevbook/hamur/pull/393) ([9a4c21b](https://github.com/productdevbook/hamur/commit/9a4c21bdc5b008e1804db628da50ee1e3bdebffc))
  - Walk the handler's request steps from one list in createAppHandler - in [#384](https://github.com/productdevbook/hamur/pull/384) ([7965e12](https://github.com/productdevbook/hamur/commit/7965e1273c7dc7e33205509ad4db3c4276d35ffb))
  - Write the icon, image, og-image, mail, notifications and blob diagnostic messages once, in their rows - in [#383](https://github.com/productdevbook/hamur/pull/383) ([dbc9763](https://github.com/productdevbook/hamur/commit/dbc9763dced748d7aa9e4c04761cfa0f1f2cf8b2))
  - Move the navigator into app/navigator/ - in [#382](https://github.com/productdevbook/hamur/pull/382) ([9156239](https://github.com/productdevbook/hamur/commit/9156239c50efd4f63e2c93abc4a30673589a19c5))
  - Split createAppHandler into an index, its options and its contexts - in [#376](https://github.com/productdevbook/hamur/pull/376) ([db6a3f6](https://github.com/productdevbook/hamur/commit/db6a3f6cc256bc0fb37855e39100647c08c433bc))
  - Give the navigator parts one explicit state object - in [#379](https://github.com/productdevbook/hamur/pull/379) ([5ead86a](https://github.com/productdevbook/hamur/commit/5ead86a1ff595c1d0255c986c31bc4508069f700))
  - Declare the top-level scalar and path config keys in the schema - in [#377](https://github.com/productdevbook/hamur/pull/377) ([9c6d4eb](https://github.com/productdevbook/hamur/commit/9c6d4ebff92baadf8ca5796f8b5df3b20625ea6a))
  - Write the svelte, vue, solid, fonts, css, vite-compat, pwa, seo and scripts diagnostic messages once, in their rows - in [#378](https://github.com/productdevbook/hamur/pull/378) ([0b0897a](https://github.com/productdevbook/hamur/commit/0b0897ab042b1e06be7ac7b836577a9c08343e1a))
  - Move the navigation state, repaint, slots, page prefetch and types out of createNavigator - in [#375](https://github.com/productdevbook/hamur/pull/375) ([7940a13](https://github.com/productdevbook/hamur/commit/7940a134bc941a7fa20d814d90810720670e13c5))
  - Declare the tasks, dir, site, future and markdown config sections in the schema - in [#374](https://github.com/productdevbook/hamur/pull/374) ([e2a5856](https://github.com/productdevbook/hamur/commit/e2a5856f6e55bda15d8e7bc3c88453b744b63323))
  - Move the request dispatch and the server start out of the app handler - in [#370](https://github.com/productdevbook/hamur/pull/370) ([cf4bf96](https://github.com/productdevbook/hamur/commit/cf4bf9602922dd64b084a3d1512598993d198fd8))
  - Move the error page and link clicks out of createNavigator - in [#368](https://github.com/productdevbook/hamur/pull/368) ([ee3ecb0](https://github.com/productdevbook/hamur/commit/ee3ecb0f6135a69fee977af855a16f26aa40fd22))
  - Declare the preset config sections in the schema - in [#361](https://github.com/productdevbook/hamur/pull/361) ([ecc80d1](https://github.com/productdevbook/hamur/commit/ecc80d1c5829d98077d3ccc3a98cbf860d9304c4))
  - Move history, swap and asset handling out of createNavigator - in [#363](https://github.com/productdevbook/hamur/pull/363) ([9833d12](https://github.com/productdevbook/hamur/commit/9833d125783754ace3dd2800987bb69ed381a9dc))
  - Move the form post, responses, tracing, sockets, matching and error answers out of the app handler - in [#362](https://github.com/productdevbook/hamur/pull/362) ([a61b327](https://github.com/productdevbook/hamur/commit/a61b3273fe13e022088958b13e5e774874213016))
  - Move payload and data loading out of createNavigator - in [#360](https://github.com/productdevbook/hamur/pull/360) ([419009a](https://github.com/productdevbook/hamur/commit/419009aeae0209a78066544c336994b9418c9be8))
  - Move the document assembly and the loads of createAppHandler into runtime/handler/ - in [#359](https://github.com/productdevbook/hamur/pull/359) ([477daf8](https://github.com/productdevbook/hamur/commit/477daf8da042b3a6d8e52a8669c3c2b27a1215f9))
  - Declare the react, typescript, serviceWorker, skewProtection and debug config sections once - in [#358](https://github.com/productdevbook/hamur/pull/358) ([d6b5b16](https://github.com/productdevbook/hamur/commit/d6b5b165db3266be4aaaf5bbe1429f10aeccfb24))
  - Move navigate out of createNavigator - in [#346](https://github.com/productdevbook/hamur/pull/346) ([b49301d](https://github.com/productdevbook/hamur/commit/b49301de4f370854f74580df153673651182eb02))
  - Declare the devServer, prerender and experimental config sections once - in [#345](https://github.com/productdevbook/hamur/pull/345) ([3a94302](https://github.com/productdevbook/hamur/commit/3a943026792a3ea3560c7bb3d46e2e41bda511c3))
  - Move the page render of createAppHandler into runtime/handler/render.ts - in [#347](https://github.com/productdevbook/hamur/pull/347) ([275cbf5](https://github.com/productdevbook/hamur/commit/275cbf556602ed2e43b78a79adcfe85d774d6a9c))
- **@hamur/content**: Write the content and db diagnostic messages once, in their rows - in [#391](https://github.com/productdevbook/hamur/pull/391) ([400e244](https://github.com/productdevbook/hamur/commit/400e2449fa17bc9f3e109bdc9f48bdcaadef4da7))
- **@hamur/devtools**: Write the devtools and tailwind diagnostic messages once, in their rows - in [#366](https://github.com/productdevbook/hamur/pull/366) ([4f7958e](https://github.com/productdevbook/hamur/commit/4f7958e1c107b73cbf22d71eaf594ec2534a64f6))
- **@hamur/i18n**: Write the auth build and i18n diagnostic messages once, in their rows - in [#389](https://github.com/productdevbook/hamur/pull/389) ([80897e6](https://github.com/productdevbook/hamur/commit/80897e6335c007ad05872fee8828c4ab8f430bbe))

### 📖 Documentation

- Add the qwik-basic example - in [#353](https://github.com/productdevbook/hamur/pull/353) ([d87b363](https://github.com/productdevbook/hamur/commit/d87b363a9e7349dd220ae10c605dd5b571a7c300))

##### [View changes on GitHub](https://github.com/productdevbook/hamur/compare/v0.0.6...v0.0.7)

## 0.0.6 (2026-12-12)

<details>
<summary>Packages (25)</summary>

| Package                | Version |
| ---------------------- | ------- |
| hamur                  | 0.0.6   |
| @hamur/adapter-angular | 0.0.6   |
| @hamur/adapter-html    | 0.0.6   |
| @hamur/adapter-preact  | 0.0.6   |
| @hamur/adapter-qwik    | 0.0.5   |
| @hamur/adapter-react   | 0.0.6   |
| @hamur/adapter-solid   | 0.0.6   |
| @hamur/adapter-svelte  | 0.0.6   |
| @hamur/adapter-vue     | 0.0.6   |
| @hamur/auth            | 0.0.6   |
| @hamur/blob            | 0.0.6   |
| @hamur/content         | 0.0.6   |
| @hamur/db              | 0.0.6   |
| @hamur/devtools        | 0.0.6   |
| @hamur/i18n            | 0.0.6   |
| @hamur/image           | 0.0.6   |
| @hamur/mail            | 0.0.6   |
| @hamur/notifications   | 0.0.6   |
| @hamur/og-image        | 0.0.6   |
| @hamur/pwa             | 0.0.6   |
| @hamur/seo             | 0.0.6   |
| @hamur/starters        | 0.0.6   |
| @hamur/test-utils      | 0.0.6   |
| @hamur/vite-compat     | 0.0.6   |
| create-hamur           | 0.0.6   |

</details>

Unchanged, and still the versions to install with it: @hamur/alpine 0.0.5, @hamur/css 0.0.5, @hamur/fonts 0.0.5, @hamur/fumadocs 0.0.5, @hamur/icon 0.0.5, @hamur/scripts 0.0.5, @hamur/tailwind 0.0.5.

### 🚀 Features

- Release hamur ui 0.3.0 - in [#309](https://github.com/productdevbook/hamur/pull/309) ([230ce37](https://github.com/productdevbook/hamur/commit/230ce3749ab0a9597298e8721c6b27d6a53ef94a))
- Move the UI site and its showcase to Hamur - in [#257](https://github.com/productdevbook/hamur/pull/257) ([9fd8595](https://github.com/productdevbook/hamur/commit/9fd8595db5d2cd62138f098765579dfde6dab2eb))
- Release hamur ui 0.2.0 - in [#259](https://github.com/productdevbook/hamur/pull/259) ([59d4a82](https://github.com/productdevbook/hamur/commit/59d4a82d2f74cd4e35a4dc6206ddd5b2e77a3125))
- **emoji-data:** Add @hamur/emoji-data, per-locale emoji data from Unicode and CLDR - in [#226](https://github.com/productdevbook/hamur/pull/226) ([dbcb7be](https://github.com/productdevbook/hamur/commit/dbcb7be794865a5e021e53f740dbd907b21fa212))
- Release hamur ui 0.1.0 - in [#209](https://github.com/productdevbook/hamur/pull/209) ([fe6ef9a](https://github.com/productdevbook/hamur/commit/fe6ef9aa974f5ff2ad3d21731b20bb990c0e3bd3))
- Hamur ui - in [#206](https://github.com/productdevbook/hamur/pull/206) ([234c061](https://github.com/productdevbook/hamur/commit/234c06122f4b01d2760a831fc25c704d113e28c6))
- **hamur**:
  - Read a prerendered page's payload file for a URL with a query - in [#304](https://github.com/productdevbook/hamur/pull/304) ([25cb094](https://github.com/productdevbook/hamur/commit/25cb09459b5dfd3abc389edc9013fb9cab865a29))
  - Hamur add handler inserts a sorted export * line into the server door - in [#299](https://github.com/productdevbook/hamur/pull/299) ([9c057c5](https://github.com/productdevbook/hamur/commit/9c057c5716256eb9d968c19847491ee31889700c))
  - Hamur dev takes a free OS port when the default and its fallbacks are taken - in [#296](https://github.com/productdevbook/hamur/pull/296) ([3b23125](https://github.com/productdevbook/hamur/commit/3b23125e64192e0750ff31ccac7277db4f3f5046))
  - Add std, a schema builder in hamur/server - in [#290](https://github.com/productdevbook/hamur/pull/290) ([5d0e481](https://github.com/productdevbook/hamur/commit/5d0e48171835e4e1097487f5fa7faadb1dd9c900))
  - Write server source maps per preset and without sources, apart from the client's - in [#276](https://github.com/productdevbook/hamur/pull/276) ([3766c5b](https://github.com/productdevbook/hamur/commit/3766c5bdc92c0e6841fc582f92dc06435a87ccfc))
  - Leave a fully prerendered page with fixed params out of the server bundle - in [#275](https://github.com/productdevbook/hamur/pull/275) ([38c79b4](https://github.com/productdevbook/hamur/commit/38c79b4e7b3eba90f57acfed328e947676b2129c))
  - Leave out of the server bundle the islands that render only in the browser - in [#272](https://github.com/productdevbook/hamur/pull/272) ([00166bf](https://github.com/productdevbook/hamur/commit/00166bf46baa59fda66a0130e65cc6964769755b))
  - Host islands of any UI library in any adapter's app - in [#222](https://github.com/productdevbook/hamur/pull/222) ([582d834](https://github.com/productdevbook/hamur/commit/582d8343b4b8861b170ea1f515e1ac484473d7df))
  - Preload a route's render imports in one round - in [#208](https://github.com/productdevbook/hamur/pull/208) ([57c096e](https://github.com/productdevbook/hamur/commit/57c096e6f77c33736316d2525082abb97715b66b))
- **@hamur/adapter-angular**: Leave the only islands of Angular pages out of the server bundle - in [#286](https://github.com/productdevbook/hamur/pull/286) ([96fd4b9](https://github.com/productdevbook/hamur/commit/96fd4b9869a787c350d252243580b7519c1a0e34))
- **@hamur/adapter-vue**: Leave the only islands of Vue and Svelte files out of the server bundle - in [#278](https://github.com/productdevbook/hamur/pull/278) ([3af45ad](https://github.com/productdevbook/hamur/commit/3af45ad2b1ca2e506947cba6bda770f116cf0590))
- **@hamur/db**: Typecheck holds a query's named row to its SQL - in [#302](https://github.com/productdevbook/hamur/pull/302) ([c2d4b6c](https://github.com/productdevbook/hamur/commit/c2d4b6c5965d08b45cd83966f4de2b0b76c7e868))

### 🐞 Bug Fixes

- Name the per-package plain-errors file in the diagnostics check messages - in [#342](https://github.com/productdevbook/hamur/pull/342) ([ed71df5](https://github.com/productdevbook/hamur/commit/ed71df5c0ce859b4f39e3f66ecc8dc215a11fb46))
- Build the published packages before the wrangler-dev, workerd and webkit tests - in [#274](https://github.com/productdevbook/hamur/pull/274) ([bde8eab](https://github.com/productdevbook/hamur/commit/bde8eab871fb618daaa368630b9cbd311fc0432c))
- Keep the server DOM out of ui-web's browser bundle, and run ui perf on large pull requests - in [#270](https://github.com/productdevbook/hamur/pull/270) ([39fab46](https://github.com/productdevbook/hamur/commit/39fab467f60abcce5f7910123d3dd19a8847be67))
- Serve every module file to the test loader so renderComponent works with generated #hamur modules ([#228](https://github.com/productdevbook/hamur/issues/228)) - in [#231](https://github.com/productdevbook/hamur/pull/231) ([a1f9ab1](https://github.com/productdevbook/hamur/commit/a1f9ab141ab21744805e2b50f81c099e3ac3c46c))
- Take a released, unpacked package from npm in the packed Qwik content check - in [#204](https://github.com/productdevbook/hamur/pull/204) ([517bf14](https://github.com/productdevbook/hamur/commit/517bf14d8b9a30469a702b5ef509c314c4fd03b5))
- **hamur**:
  - Keep each build's kit context through overlapping builds, and keep the overlay through updates that change nothing - in [#291](https://github.com/productdevbook/hamur/pull/291) ([be2b46c](https://github.com/productdevbook/hamur/commit/be2b46cc4f1a3574e0cbde241d81d448000886bd))
  - Count server maps where the platform counts them, keep no dangling sourceMappingURL, and let Node read a requested map - in [#280](https://github.com/productdevbook/hamur/pull/280) ([210d169](https://github.com/productdevbook/hamur/commit/210d169a6a3f630adca4310d1a830f23485fe019))
  - Keep a traced package's directory that `files` names with a trailing slash - in [#268](https://github.com/productdevbook/hamur/pull/268) ([02e4559](https://github.com/productdevbook/hamur/commit/02e4559394f815cac6a7b29080e5a6dc6706383b))
  - Upload a branched Worker's modules, and load the error page on first use - in [#266](https://github.com/productdevbook/hamur/pull/266) ([260a2c5](https://github.com/productdevbook/hamur/commit/260a2c5c2857ee51be596c93f88c994779866a68))
  - Leave source maps over Cloudflare's limit out of the upload, with a warning - in [#264](https://github.com/productdevbook/hamur/pull/264) ([2760f84](https://github.com/productdevbook/hamur/commit/2760f84572f3affdfcccc0cbe7ca6ab177db2306))
  - Keep an island's server HTML when the host page makes its element again - in [#254](https://github.com/productdevbook/hamur/pull/254) ([7829673](https://github.com/productdevbook/hamur/commit/78296736db085f3378713e4a944f291fa9bf745c))
  - Keep :dir() and logical properties as written in built CSS - in [#250](https://github.com/productdevbook/hamur/pull/250) ([474ad45](https://github.com/productdevbook/hamur/commit/474ad45172428dd269cc8f8648c4a9347940f7b2))
  - Keep an island's nodes when a fragment link changes the hash - in [#249](https://github.com/productdevbook/hamur/pull/249) ([d7c6399](https://github.com/productdevbook/hamur/commit/d7c63993b2829c9c7b460653ea884a14dee5a62e))
  - Compile a package's react/ and solid/ files each with its own library - in [#247](https://github.com/productdevbook/hamur/pull/247) ([bb99f3c](https://github.com/productdevbook/hamur/commit/bb99f3c2f63599bc8b9974cd78bf2f2da6feef2b))
  - Leave a click an island's handler prevented to that handler - in [#248](https://github.com/productdevbook/hamur/pull/248) ([6dab666](https://github.com/productdevbook/hamur/commit/6dab6661f42493e6d5dbb0e267d00b7566d6c33d))
  - Read import.meta.glob with nested type arguments, and quiet the island runtime's own W1218 - in [#245](https://github.com/productdevbook/hamur/pull/245) ([2ccced3](https://github.com/productdevbook/hamur/commit/2ccced3826b6a8c21a4d22a975bbe9aa6c4fffaf))
  - Handle a dev server process that exits inside Bun.spawn - in [#242](https://github.com/productdevbook/hamur/pull/242) ([dd28bad](https://github.com/productdevbook/hamur/commit/dd28badd68ff50feafa91668e1503d04fa0cd9e4))
  - Keep an island's browser failure inside that island - in [#240](https://github.com/productdevbook/hamur/pull/240) ([ac2119f](https://github.com/productdevbook/hamur/commit/ac2119fdd3fd3a78cf1d53921489d1012e6576bf))
  - Close gaps in islands of other libraries found moving a five-library app - in [#238](https://github.com/productdevbook/hamur/pull/238) ([a909e9a](https://github.com/productdevbook/hamur/commit/a909e9ae15afd096850a3b639db16ff409bfd0e5))
  - Rewrite the relative paths of the app's wrangler config for .output/wrangler.json - in [#237](https://github.com/productdevbook/hamur/pull/237) ([2c7fd6b](https://github.com/productdevbook/hamur/commit/2c7fd6bb757ec378f047ebb2124f929f7e28fb21))
  - Install test-utils and vite-compat without writing them into the config ([#225](https://github.com/productdevbook/hamur/issues/225)) - in [#232](https://github.com/productdevbook/hamur/pull/232) ([c139e8d](https://github.com/productdevbook/hamur/commit/c139e8d1aec3d76b847321cfac9dd39f4cf0f206))
  - End Serialized and JsonSerialized on recursive arrays and tuples ([#221](https://github.com/productdevbook/hamur/issues/221)) - in [#223](https://github.com/productdevbook/hamur/pull/223) ([5dede5e](https://github.com/productdevbook/hamur/commit/5dede5e32d468c7099777d13f9d48b83751bcf01))
  - Type a published module's files from its declarations, not its sources ([#229](https://github.com/productdevbook/hamur/issues/229)) - in [#235](https://github.com/productdevbook/hamur/pull/235) ([d94def9](https://github.com/productdevbook/hamur/commit/d94def9891a42a6c65b89d2e11dc50ccb1b0f5cb))
  - Register the route paths in the dev server entry ([#227](https://github.com/productdevbook/hamur/issues/227)) - in [#234](https://github.com/productdevbook/hamur/pull/234) ([0f84c6c](https://github.com/productdevbook/hamur/commit/0f84c6c6aae44abe20a6cd2b2ea32f300ebdfcb1))
  - Close the client WebSocket with 1000 on pagehide ([#218](https://github.com/productdevbook/hamur/issues/218)) - in [#219](https://github.com/productdevbook/hamur/pull/219) ([724e697](https://github.com/productdevbook/hamur/commit/724e6974e972868940ce66b75fb0299429600fa8))
  - Leave pages under a not-found component out of the server bundle - in [#213](https://github.com/productdevbook/hamur/pull/213) ([7450531](https://github.com/productdevbook/hamur/commit/7450531223fb6140a448a4f5c73c640d5a273c50))
  - Do not collapse a public folder that has a page under it - in [#207](https://github.com/productdevbook/hamur/pull/207) ([2bf5efd](https://github.com/productdevbook/hamur/commit/2bf5efd5a0039fbcf6ebbc2109be3cd1f49079ee))
  - Do not add a trailing-slash redirect for a path the redirects file already redirects - in [#205](https://github.com/productdevbook/hamur/pull/205) ([c515176](https://github.com/productdevbook/hamur/commit/c515176ff8443345cf3ad3787212ee53f224d03e))
- **@hamur/adapter-angular**:
  - Fail the build on uncompiled Angular decorators and report an Angular error once - in [#253](https://github.com/productdevbook/hamur/pull/253) ([6d853cf](https://github.com/productdevbook/hamur/commit/6d853cfd0724247abf28a219bd9f990adec0f03d))
  - Compile an Angular source package with its own compiler options - in [#246](https://github.com/productdevbook/hamur/pull/246) ([5e09a6d](https://github.com/productdevbook/hamur/commit/5e09a6d8b5806a9ebce19fd2bb84c187237fce28))
  - Compile Angular islands of layers and source packages ahead of time - in [#241](https://github.com/productdevbook/hamur/pull/241) ([67a5465](https://github.com/productdevbook/hamur/commit/67a54659ccd9e4ec73d7a81925db48f4cf14e2d2))
- **@hamur/adapter-qwik**:
  - Register Qwik's navigation guards before a client-rendered page shows - in [#252](https://github.com/productdevbook/hamur/pull/252) ([e573c41](https://github.com/productdevbook/hamur/commit/e573c41a8125a7111bd04fbbf8054803e5e3c6f5))
  - Let a Qwik task that runs before the client started wait for it - in [#233](https://github.com/productdevbook/hamur/pull/233) ([d99a0cb](https://github.com/productdevbook/hamur/commit/d99a0cbd1008a07610f28236c17dfdab93ad2343))
  - Optimize the adapter's own sources when it is installed uncompiled - in [#217](https://github.com/productdevbook/hamur/pull/217) ([9de1153](https://github.com/productdevbook/hamur/commit/9de11539751dec41a70d35a4ace360e1953884aa))
- **@hamur/adapter-react**: Write every React Suspense boundary in place when a page is sent whole - in [#243](https://github.com/productdevbook/hamur/pull/243) ([7377ce8](https://github.com/productdevbook/hamur/commit/7377ce8bae6b45a3f50745a45a36d6aaa9860ff1))
- **@hamur/adapter-solid**: Write every adapter's Link attributes through linkAttributes() - in [#289](https://github.com/productdevbook/hamur/pull/289) ([645f860](https://github.com/productdevbook/hamur/commit/645f8601b5cd1b3d2a77246f9ecb2a7719fb37ae))
- **@hamur/adapter-svelte**: Hydrate the island elements a Svelte host's server wrote - in [#255](https://github.com/productdevbook/hamur/pull/255) ([3a4901c](https://github.com/productdevbook/hamur/commit/3a4901cfcfd794d6977e3ecd1c90660c4213ff55))

### 🏎 Performance

- One dev server per library in the hmr browser test, and wait for the watcher instead of sleeping - in [#319](https://github.com/productdevbook/hamur/pull/319) ([9cab5fb](https://github.com/productdevbook/hamur/commit/9cab5fbc853d86a5ad94d28518fb4fb6f53479bd))
- Make the wrangler-dev job's work smaller - in [#315](https://github.com/productdevbook/hamur/pull/315) ([64018ae](https://github.com/productdevbook/hamur/commit/64018ae458ea4a7caf36603a6bc1e695d61e846c))
- Let Chrome exit on its own and stop browser-test servers by process group - in [#281](https://github.com/productdevbook/hamur/pull/281) ([66a30a9](https://github.com/productdevbook/hamur/commit/66a30a90e252f747684aae9d00963fa63f64be90))
- Build @hamur/ui-angular and the size budget without re-checking the same sources - in [#265](https://github.com/productdevbook/hamur/pull/265) ([c3fc984](https://github.com/productdevbook/hamur/commit/c3fc984e1b85fdef7c65ae738e63a5eeb74addb0))
- **hamur**:
  - Preload a prerendered page's eager island chunks on hover and navigation - in [#335](https://github.com/productdevbook/hamur/pull/335) ([0f062c4](https://github.com/productdevbook/hamur/commit/0f062c4ebefadc0d104a8f1b725eb7fdebb5cb05))
  - Leave island chunks out of the import map - in [#292](https://github.com/productdevbook/hamur/pull/292) ([3b494c4](https://github.com/productdevbook/hamur/commit/3b494c4a8a081cc2a57cb14189663fc980639cae))
  - Hold a pending navigation's commit only while the pending state is shown - in [#282](https://github.com/productdevbook/hamur/pull/282) ([f1ef08c](https://github.com/productdevbook/hamur/commit/f1ef08cfcfa309aba2e7a6fca3ac8505dcb021e5))
  - Compile bun-compile executables with bytecode by default - in [#273](https://github.com/productdevbook/hamur/pull/273) ([52330e7](https://github.com/productdevbook/hamur/commit/52330e72dbccb0c26d849aba3a1cb5bf29c14cec))
  - Type-check test apps against the packages as published - in [#267](https://github.com/productdevbook/hamur/pull/267) ([3778e65](https://github.com/productdevbook/hamur/commit/3778e659dd81825736489dab05306b56fcd8c406))
  - Preload the client runtime once a resumed page is idle - in [#215](https://github.com/productdevbook/hamur/pull/215) ([2e334d9](https://github.com/productdevbook/hamur/commit/2e334d9e12baec1035aa45ab00d7e3cc323e0603))
  - Write only what must resolve at once into the import map - in [#211](https://github.com/productdevbook/hamur/pull/211) ([0005b72](https://github.com/productdevbook/hamur/commit/0005b7267a32fd2c3f1a2c7b69719e272fe73e49))
  - Leave prerendered pages that nothing renders out of the deployed server bundle - in [#210](https://github.com/productdevbook/hamur/pull/210) ([0a3d7da](https://github.com/productdevbook/hamur/commit/0a3d7dae7e0fdb0029ecd9657b1bbfa532e71cfc))
- **@hamur/adapter-qwik**: Preload a resumed page's render closure once it is idle - in [#320](https://github.com/productdevbook/hamur/pull/320) ([7671f4c](https://github.com/productdevbook/hamur/commit/7671f4c51d3a58335c7ec5c81e6b4b684050fb3f))

### 💅 Refactors

- **hamur**:
  - Move the standalone renders of createAppHandler into runtime/handler/standalone.ts - in [#341](https://github.com/productdevbook/hamur/pull/341) ([e5554d4](https://github.com/productdevbook/hamur/commit/e5554d40d682e9570cc80039da1d90e20405773d))
  - Declare the server config section once - in [#339](https://github.com/productdevbook/hamur/pull/339) ([d5af34e](https://github.com/productdevbook/hamur/commit/d5af34e26a65dc51560164c4233ca342685ee73e))
  - Move the beforeunload handler out of createNavigator - in [#340](https://github.com/productdevbook/hamur/pull/340) ([9d415c4](https://github.com/productdevbook/hamur/commit/9d415c441d857197a86cfd45870aea61adf506b8))
  - Move the preset types out of presets/index.ts - in [#338](https://github.com/productdevbook/hamur/pull/338) ([0b85c51](https://github.com/productdevbook/hamur/commit/0b85c51e7369b96fd1ff110105cb366596ca2871))
  - Move the error page answer of createAppHandler into runtime/handler/error-page.ts - in [#337](https://github.com/productdevbook/hamur/pull/337) ([9a9c6f1](https://github.com/productdevbook/hamur/commit/9a9c6f1b42afe7567053cd607e6ce7027411b7da))
  - Move navigation blockers out of createNavigator - in [#336](https://github.com/productdevbook/hamur/pull/336) ([fb8f165](https://github.com/productdevbook/hamur/commit/fb8f165dca3a4988a0015bde460d8d2006789c2f))
  - Declare the build config section once - in [#332](https://github.com/productdevbook/hamur/pull/332) ([1da37c1](https://github.com/productdevbook/hamur/commit/1da37c1bba5abcc9b368e83aace972dc90919b0a))
  - Move each built-in preset row into its own file - in [#334](https://github.com/productdevbook/hamur/pull/334) ([671693d](https://github.com/productdevbook/hamur/commit/671693dc8c140f3541b4204dea7f432c3dab8514))
  - Move the server component and island endpoints of createAppHandler into runtime/handler/server-component.ts - in [#333](https://github.com/productdevbook/hamur/pull/333) ([1b8bc0d](https://github.com/productdevbook/hamur/commit/1b8bc0ddcdf3b389ff2dc5675ab0f46f94ff4535))
  - Move leave and update guards out of createNavigator - in [#331](https://github.com/productdevbook/hamur/pull/331) ([a57efbf](https://github.com/productdevbook/hamur/commit/a57efbf8fdbde458aa3328374ee3511c1ca78f68))
  - Move the CDN headers of createAppHandler into runtime/handler/cdn.ts - in [#330](https://github.com/productdevbook/hamur/pull/330) ([b7b30cc](https://github.com/productdevbook/hamur/commit/b7b30ccf037491239880a3bc5a9b0df03ff6d0d3))
  - Move the preset build checks to presets/check.ts - in [#328](https://github.com/productdevbook/hamur/pull/328) ([6e6ee2d](https://github.com/productdevbook/hamur/commit/6e6ee2dcf0b9617fe704058cc2fd4342a560b162))
  - Declare the app config section once - in [#325](https://github.com/productdevbook/hamur/pull/325) ([752441e](https://github.com/productdevbook/hamur/commit/752441e0a1190d21406add853b0a8f25d7dd7a06))
  - Move view transitions out of createNavigator - in [#329](https://github.com/productdevbook/hamur/pull/329) ([751ffd2](https://github.com/productdevbook/hamur/commit/751ffd240fd2bdf4b735a5aaf1fd2e2c1d9309fa))
  - Move the server-function step of createAppHandler into runtime/handler/server-function.ts - in [#324](https://github.com/productdevbook/hamur/pull/324) ([7ce240c](https://github.com/productdevbook/hamur/commit/7ce240c86f5f93d74ad1c8036b5066b7d9cf7358))
  - Move link prefetch out of createNavigator - in [#322](https://github.com/productdevbook/hamur/pull/322) ([0eed038](https://github.com/productdevbook/hamur/commit/0eed03877a0cd7959b4d0b77b8bf95a0ebc69554))
  - Each preset row states its own checks - in [#323](https://github.com/productdevbook/hamur/pull/323) ([f1e9b39](https://github.com/productdevbook/hamur/commit/f1e9b3979c21d64fa1b77aa430041408a839a9c9))
  - Split the diagnostics table and the plain-error list by block - in [#317](https://github.com/productdevbook/hamur/pull/317) ([f8aa155](https://github.com/productdevbook/hamur/commit/f8aa15541dfee41d53c72cc0dce8224f8298e64e))
  - Move the cache step of createAppHandler into runtime/handler/cache.ts - in [#316](https://github.com/productdevbook/hamur/pull/316) ([5566135](https://github.com/productdevbook/hamur/commit/55661355a287895874c22844abc73a8fa6b79d0f))
  - CLI commands keep parseArgs option types - in [#314](https://github.com/productdevbook/hamur/pull/314) ([4081061](https://github.com/productdevbook/hamur/commit/40810611baa74c2b0e56bebe913b849f58661f27))
  - Each preset row carries its detection, storage and schedule - in [#312](https://github.com/productdevbook/hamur/pull/312) ([b07ce0b](https://github.com/productdevbook/hamur/commit/b07ce0b26e5ae28c62d4478ffd6436c1fb3e4c0d))
  - Move form submission out of createNavigator - in [#311](https://github.com/productdevbook/hamur/pull/311) ([74b6931](https://github.com/productdevbook/hamur/commit/74b693191207d7a5e0162948c26076d667635ae6))
  - Move the shell step of createAppHandler into runtime/handler/shell.ts - in [#313](https://github.com/productdevbook/hamur/pull/313) ([0665e8e](https://github.com/productdevbook/hamur/commit/0665e8edd99dbb2d70c4287ca71fb9206a581b2a))
  - One file per virtual module - in [#308](https://github.com/productdevbook/hamur/pull/308) ([14d8d65](https://github.com/productdevbook/hamur/commit/14d8d652be1a2cb32a348fdc9267ba1fdd7679f6))
  - Move the access step of createAppHandler into runtime/handler/access.ts - in [#310](https://github.com/productdevbook/hamur/pull/310) ([a4d4fbc](https://github.com/productdevbook/hamur/commit/a4d4fbce46a1c0fe7ed87bf864eb4b037bc0f556))
  - Move scroll and focus out of createNavigator - in [#306](https://github.com/productdevbook/hamur/pull/306) ([9f97840](https://github.com/productdevbook/hamur/commit/9f978407569da453287365d16ee8f7b84c92669d))
  - Move each platform's finalize step into its own preset file - in [#307](https://github.com/productdevbook/hamur/pull/307) ([58749ad](https://github.com/productdevbook/hamur/commit/58749add0e92f23862752036e91d7fa9a7f15b41))
  - Move the static step of createAppHandler into runtime/handler/static.ts - in [#305](https://github.com/productdevbook/hamur/pull/305) ([b72eed6](https://github.com/productdevbook/hamur/commit/b72eed6d17817812b030723126b5b97f0f31e20b))
  - One list of adapter exports, shared adapter files in hamur/adapter, and requireApp - in [#301](https://github.com/productdevbook/hamur/pull/301) ([c417066](https://github.com/productdevbook/hamur/commit/c417066f835b0b1743e89b4f630f893c409b407a))
- **@hamur/mail**: Mail transports, blob drivers and the notifications columns from one table each - in [#300](https://github.com/productdevbook/hamur/pull/300) ([ec3e23b](https://github.com/productdevbook/hamur/commit/ec3e23b939fef2112d541716051834b704b1b554))

### 📖 Documentation

- Generate the dev MCP tool table from the tool definitions - in [#298](https://github.com/productdevbook/hamur/pull/298) ([8184c29](https://github.com/productdevbook/hamur/commit/8184c29b4b013d8991610c38b88b27a1f5281db4))
- **@hamur/db**: Add the recipe for loading a list's parents to the database page - in [#297](https://github.com/productdevbook/hamur/pull/297) ([4e8b76a](https://github.com/productdevbook/hamur/commit/4e8b76aa9acf24f05e34ef8b40cbe6ec72ca281e))

##### [View changes on GitHub](https://github.com/productdevbook/hamur/compare/v0.0.5...v0.0.6)

## 0.0.5 (2026-12-09)

<details>
<summary>Packages (32)</summary>

| Package                | Version |
| ---------------------- | ------- |
| hamur                  | 0.0.5   |
| @hamur/adapter-angular | 0.0.5   |
| @hamur/adapter-html    | 0.0.5   |
| @hamur/adapter-preact  | 0.0.5   |
| @hamur/adapter-qwik    | 0.0.4   |
| @hamur/adapter-react   | 0.0.5   |
| @hamur/adapter-solid   | 0.0.5   |
| @hamur/adapter-svelte  | 0.0.5   |
| @hamur/adapter-vue     | 0.0.5   |
| @hamur/alpine          | 0.0.5   |
| @hamur/auth            | 0.0.5   |
| @hamur/blob            | 0.0.5   |
| @hamur/content         | 0.0.5   |
| @hamur/css             | 0.0.5   |
| @hamur/db              | 0.0.5   |
| @hamur/devtools        | 0.0.5   |
| @hamur/fonts           | 0.0.5   |
| @hamur/fumadocs        | 0.0.5   |
| @hamur/i18n            | 0.0.5   |
| @hamur/icon            | 0.0.5   |
| @hamur/image           | 0.0.5   |
| @hamur/mail            | 0.0.5   |
| @hamur/notifications   | 0.0.5   |
| @hamur/og-image        | 0.0.5   |
| @hamur/pwa             | 0.0.5   |
| @hamur/scripts         | 0.0.5   |
| @hamur/seo             | 0.0.5   |
| @hamur/starters        | 0.0.5   |
| @hamur/tailwind        | 0.0.5   |
| @hamur/test-utils      | 0.0.5   |
| @hamur/vite-compat     | 0.0.5   |
| create-hamur           | 0.0.5   |

</details>

### 🚀 Features

- List the plain errors and fail a new one in check:diagnostics - in [#147](https://github.com/productdevbook/hamur/pull/147) ([e1d1a04](https://github.com/productdevbook/hamur/commit/e1d1a04a2be5a0d11a0809de9c8346d92bc30822))
- A committed bench README with every scenario's table - in [#104](https://github.com/productdevbook/hamur/pull/104) ([1438727](https://github.com/productdevbook/hamur/commit/143872753036b3605faad6d8f3c793f9c85f5a65))
- Dev and SSR rows for the large-app benchmark - in [#86](https://github.com/productdevbook/hamur/pull/86) ([a0721b3](https://github.com/productdevbook/hamur/commit/a0721b32812cb9974c3c1f1da4c9a909772334b7))
- **hamur**:
  - Import hooks, resolve filters given as data and merged into the fewest Bun registrations - in [#156](https://github.com/productdevbook/hamur/pull/156) ([b1d7e5a](https://github.com/productdevbook/hamur/commit/b1d7e5ad66bbc28d3f3cca0b809a3e63561953c2))
  - A code for every plain error of config, adapter, dev, markdown, scan and test - in [#197](https://github.com/productdevbook/hamur/pull/197) ([68103c6](https://github.com/productdevbook/hamur/commit/68103c632bd207b2699552cedfea1e46d06acc86))
  - A code for every plain error of the app runtime - in [#198](https://github.com/productdevbook/hamur/pull/198) ([d5a7ee4](https://github.com/productdevbook/hamur/commit/d5a7ee4555c0d1ecc617520d05625e03e2266f6b))
  - Hamur migrate qwik-city writes the menu reader for useContent().menu - in [#194](https://github.com/productdevbook/hamur/pull/194) ([d5a33b4](https://github.com/productdevbook/hamur/commit/d5a33b4312384dd9e372bc47c497c7202cd8e84d))
  - Codes for the plain errors of the runtime - in [#193](https://github.com/productdevbook/hamur/pull/193) ([649b8d8](https://github.com/productdevbook/hamur/commit/649b8d8bf8a4a34571021f2692dc1aafd9704333))
  - Codes for the plain errors of auth, db, blob, mail and notifications - in [#170](https://github.com/productdevbook/hamur/pull/170) ([3f1c994](https://github.com/productdevbook/hamur/commit/3f1c994355a8374ba7af2d090fee9bc9232a020c))
  - Hamur init --framework qwik, and hamur add and info for Qwik - in [#172](https://github.com/productdevbook/hamur/pull/172) ([6cf8cb0](https://github.com/productdevbook/hamur/commit/6cf8cb0de1f8784d769cfedc6830112afaca0e77))
  - Warn in dev when a cached render reads what the cache fork drops - in [#184](https://github.com/productdevbook/hamur/pull/184) ([bc881b0](https://github.com/productdevbook/hamur/commit/bc881b08d61cd24bb6ad051055d553c92c18c5a1))
  - Codes for the plain errors of hamur/kit - in [#166](https://github.com/productdevbook/hamur/pull/166) ([e773544](https://github.com/productdevbook/hamur/commit/e773544918834a69ac4b699ed9b83ec897ac8f13))
  - Warn when the server output passes its platform's size limit - in [#167](https://github.com/productdevbook/hamur/pull/167) ([4f3ab54](https://github.com/productdevbook/hamur/commit/4f3ab54de3359f7b22924f1bb22f481dded23f6a))
  - Coded errors in the browser, and codes for every adapter's plain errors - in [#174](https://github.com/productdevbook/hamur/pull/174) ([42bbf9d](https://github.com/productdevbook/hamur/commit/42bbf9db43156668360dc34b4c89fc886e9f545b))
  - Hamur migrate deletes files and moves images and fonts as bytes - in [#153](https://github.com/productdevbook/hamur/pull/153) ([2eb26b9](https://github.com/productdevbook/hamur/commit/2eb26b9e1afc574bef5cfb35fbbe3f6776302dba))
  - Refuse an unsupported Bun or Node with a coded message; one list of UI libraries - in [#150](https://github.com/productdevbook/hamur/pull/150) ([caa3ec4](https://github.com/productdevbook/hamur/commit/caa3ec4ca86e0c28875b23dc00ed61f32a84b8ff))
  - Hamur migrate qwik-city - in [#140](https://github.com/productdevbook/hamur/pull/140) ([b3e95a1](https://github.com/productdevbook/hamur/commit/b3e95a18b7dbc283248ca30a27aa9537249abe84))
  - Hamur dev reads, clears and prints for the reader that runs it - in [#129](https://github.com/productdevbook/hamur/pull/129) ([d9aba9a](https://github.com/productdevbook/hamur/commit/d9aba9a7aa8e894bccffdc04c221b29fd6c2e887))
  - Routes, module search, dev status and task run results for every reader - in [#128](https://github.com/productdevbook/hamur/pull/128) ([35ec343](https://github.com/productdevbook/hamur/commit/35ec343b7d28d8fe2e93631fbcd559430f12dd7e))
  - Typecheck and seo audit for every reader - in [#125](https://github.com/productdevbook/hamur/pull/125) ([d5d7745](https://github.com/productdevbook/hamur/commit/d5d7745a065d7daeefe7053781c55fba8c5759e4))
  - Prompts that ask only a person, and hamur init without a terminal - in [#120](https://github.com/productdevbook/hamur/pull/120) ([4698553](https://github.com/productdevbook/hamur/commit/4698553e64ca2ef24342f6ff1fbaa9ff810eaab0))
  - Hamur build and generate for every reader - in [#121](https://github.com/productdevbook/hamur/pull/121) ([dafcb46](https://github.com/productdevbook/hamur/commit/dafcb46a41fc60ae75596dfd9aed44ca32db11b2))
  - CLI output for every reader - in [#117](https://github.com/productdevbook/hamur/pull/117) ([d2cf02a](https://github.com/productdevbook/hamur/commit/d2cf02a198bb4e0eb6b66efa3151119c3ec9ea09))
  - MDX pages and imports in the core - in [#116](https://github.com/productdevbook/hamur/pull/116) ([40230ee](https://github.com/productdevbook/hamur/commit/40230ee55b3aa3afab9c7e86c8dba9e28fe446c2))
  - Qwik as a framework ID, and resumable pages that load no client code before the first event - in [#102](https://github.com/productdevbook/hamur/pull/102) ([50e7517](https://github.com/productdevbook/hamur/commit/50e7517477d54e0c8cfa9ded87b8f90d96c2e040))
  - Hamur build --trace writes every build step to a Chrome trace file - in [#96](https://github.com/productdevbook/hamur/pull/96) ([2c45275](https://github.com/productdevbook/hamur/commit/2c452755575d0aff4f71e99ae97b62b2dd04849f))
  - Reproducible build output, independent of the build directory and the clock - in [#94](https://github.com/productdevbook/hamur/pull/94) ([7a563b8](https://github.com/productdevbook/hamur/commit/7a563b832e1b5bd1edcaa8530686df63d22638b8))
  - Build phase timings in the build report and a generated large-app benchmark - in [#84](https://github.com/productdevbook/hamur/pull/84) ([7a9b397](https://github.com/productdevbook/hamur/commit/7a9b397caa439a6d0acd74c8d91e2cd10ead7373))
- **@hamur/adapter-qwik**:
  - MDX pages and imports in Qwik, and useMarkdownPage() - in [#161](https://github.com/productdevbook/hamur/pull/161) ([fe9f721](https://github.com/productdevbook/hamur/commit/fe9f721abeb1d163e41deb8350a096985d541be0))
  - Qwik client parts, Markdown, SVG and server and client components - in [#138](https://github.com/productdevbook/hamur/pull/138) ([458d0e5](https://github.com/productdevbook/hamur/commit/458d0e5bb0c105a951e26d7ea08c4bc81f65a550))
  - Qwik data, state, head, request functions and error boundaries - in [#114](https://github.com/productdevbook/hamur/pull/114) ([c0cf544](https://github.com/productdevbook/hamur/commit/c0cf544a4e4020b1b3d7e6a8f38c9e3443998d42))
  - Qwik routing: Link, Outlet, Navigate, Form and the route functions - in [#110](https://github.com/productdevbook/hamur/pull/110) ([25ab6fa](https://github.com/productdevbook/hamur/commit/25ab6faea1bdf806f662d3bd8f3f8172b3dced41))
  - Qwik pages resume and reload under hamur dev - in [#108](https://github.com/productdevbook/hamur/pull/108) ([219b17f](https://github.com/productdevbook/hamur/commit/219b17f8282128b011d46d3049a96f12b56074eb))
  - Qwik pages render on the server and resume in the browser - in [#107](https://github.com/productdevbook/hamur/pull/107) ([3c5fbb2](https://github.com/productdevbook/hamur/commit/3c5fbb28a63b7e393c79fd57bbb6b73b7e845286))
  - @hamur/adapter-qwik package with Qwik's optimizer in the build - in [#105](https://github.com/productdevbook/hamur/pull/105) ([b0efa9c](https://github.com/productdevbook/hamur/commit/b0efa9c352aa80069f2f5debbfcb4de6a1a53131))
- **@hamur/adapter-solid**: MDX in React, Preact, Vue and Solid; useMarkdownPage in every adapter - in [#118](https://github.com/productdevbook/hamur/pull/118) ([ec1514f](https://github.com/productdevbook/hamur/commit/ec1514f991935e94a4732a83d0d7adc006e6c4a9))
- **@hamur/content**: @hamur/content/qwik - in [#160](https://github.com/productdevbook/hamur/pull/160) ([4904eca](https://github.com/productdevbook/hamur/commit/4904eca163d998a2eae1e7ccbff8472991f9401d))

### 🐞 Bug Fixes

- Check:clocks reads code through the shared source masker - in [#201](https://github.com/productdevbook/hamur/pull/201) ([c43e29e](https://github.com/productdevbook/hamur/commit/c43e29e943db61e8e5154dd2a23badd1700e08ef))
- Mask regex literals when scanning source - in [#165](https://github.com/productdevbook/hamur/pull/165) ([0026702](https://github.com/productdevbook/hamur/commit/0026702bdc31789ca72775da4e6984c607849eef))
- The large-app bench builds with --format text - in [#127](https://github.com/productdevbook/hamur/pull/127) ([ec9f25d](https://github.com/productdevbook/hamur/commit/ec9f25d7de09427b01db965b099a245b93ee7e53))
- The large-app bench runner no longer keeps each build's report in memory - in [#119](https://github.com/productdevbook/hamur/pull/119) ([919994c](https://github.com/productdevbook/hamur/commit/919994ca7d760f3a27a32ec8c82a9701728ca47c))
- A bench run that keeps going when one scenario fails, and locked rival installs - in [#106](https://github.com/productdevbook/hamur/pull/106) ([c1ffbeb](https://github.com/productdevbook/hamur/commit/c1ffbebb12055e8566aec32e1910cd060f54b6f0))
- Collapse the package table in the release notes - in [#73](https://github.com/productdevbook/hamur/pull/73) ([3296c4a](https://github.com/productdevbook/hamur/commit/3296c4a58ce8dfbeab80bf0ec1936b133b452523))
- **hamur**:
  - Windows: client entry lookup, virtual file writes, colon-free file names, / in messages - in [#171](https://github.com/productdevbook/hamur/pull/171) ([26763ca](https://github.com/productdevbook/hamur/commit/26763cac205d27913c6d25fdb418f1c45c099bd9))
  - Four gaps found porting a Qwik City site: title twice, plugin options, public/ urls, script ?url - in [#179](https://github.com/productdevbook/hamur/pull/179) ([7481459](https://github.com/productdevbook/hamur/commit/7481459b08fa0acfab06064ac9793639dc1074e4))
  - A dev server generation is torn down once, and close() waits for every teardown - in [#200](https://github.com/productdevbook/hamur/pull/200) ([a79a9d8](https://github.com/productdevbook/hamur/commit/a79a9d89ffd0ade24d1eb7e61f99c23cf426ae03))
  - One source masker that reads JSX and TypeScript right, for the build, migrate and the repo checks - in [#196](https://github.com/productdevbook/hamur/pull/196) ([b8f8dab](https://github.com/productdevbook/hamur/commit/b8f8dabffe8a4097642bdfb13f2ff5f81220b0e2))
  - A unit generation keeps tree-shaken imports and sees modules written from a saved file - in [#199](https://github.com/productdevbook/hamur/pull/199) ([d2695de](https://github.com/productdevbook/hamur/commit/d2695de89973831eff8dd74897c4c522285fe75e))
  - Equal copies of a Qwik server-only component keep the server's HTML, and its uid hashes 64 bits - in [#191](https://github.com/productdevbook/hamur/pull/191) ([8f72b91](https://github.com/productdevbook/hamur/commit/8f72b917be537307b66bdb1df24f41b1c40f7304))
  - Hamur dev streams a handler's answer instead of waiting for its end ([#136](https://github.com/productdevbook/hamur/issues/136)) - in [#159](https://github.com/productdevbook/hamur/pull/159) ([76134e9](https://github.com/productdevbook/hamur/commit/76134e9e1cfdc84010a0c1f5fd70ced4baa9c8e6))
  - Measure a vercel Edge Function against the Edge limit, not the Node one - in [#187](https://github.com/productdevbook/hamur/pull/187) ([f794b2f](https://github.com/productdevbook/hamur/commit/f794b2f367667419578a447eabb65db8138e8766))
  - Process.env text in a string no longer fails the build, and Serialized<T> keeps a plain object with name and message ([#152](https://github.com/productdevbook/hamur/issues/152), [#145](https://github.com/productdevbook/hamur/issues/145)) - in [#158](https://github.com/productdevbook/hamur/pull/158) ([2ec96f6](https://github.com/productdevbook/hamur/commit/2ec96f66c2e7d3e6414742fc5975593377b334df))
  - Map Qwik City layouts, 404, plugins and the Vite config the way Hamur reads them - in [#176](https://github.com/productdevbook/hamur/pull/176) ([4f386eb](https://github.com/productdevbook/hamur/commit/4f386eb631ce7e1ee0328bb6a8481b86222e0db3))
  - EnsureStatic catches every read of the request headers - in [#151](https://github.com/productdevbook/hamur/pull/151) ([e405dc5](https://github.com/productdevbook/hamur/commit/e405dc5ee443ae375263a607aea3de6c33a81efb))
  - An edit to a server-only MDX page reaches its browser module and reloads the page in hamur dev - in [#175](https://github.com/productdevbook/hamur/pull/175) ([2303ffe](https://github.com/productdevbook/hamur/commit/2303ffe7ded25214947bc461b51209a88b670b5c))
  - Import.meta.dev is true in the dev browser bundle, and a stylesheet comes back after its parse error ([#146](https://github.com/productdevbook/hamur/issues/146), [#135](https://github.com/productdevbook/hamur/issues/135)) - in [#162](https://github.com/productdevbook/hamur/pull/162) ([c2ed3e2](https://github.com/productdevbook/hamur/commit/c2ed3e2e98ee6ec886d89db863ea9eb87566b981))
  - Four MDX gaps: compiled .mdx in build steps, markdownPage of server-only pages, DevOnly, Solid page props - in [#139](https://github.com/productdevbook/hamur/pull/139) ([f8e0d72](https://github.com/productdevbook/hamur/commit/f8e0d72b0e79ae00884c73b3d92599d0e1938eb2))
  - Build() writes .output/report.json, so buildHamur() leaves the file hamur build does - in [#132](https://github.com/productdevbook/hamur/pull/132) ([ee20d39](https://github.com/productdevbook/hamur/commit/ee20d39e095d8f40db59289f38d7ff8865d317ff))
  - Chunk keys, CSS dependents and checker paths under a symlinked root - in [#126](https://github.com/productdevbook/hamur/pull/126) ([23e338a](https://github.com/productdevbook/hamur/commit/23e338afa5d5ea513a525f4a1518bb943e813d51))
  - A build through a symlinked directory loads each module once - in [#123](https://github.com/productdevbook/hamur/pull/123) ([7bf8de5](https://github.com/productdevbook/hamur/commit/7bf8de5c774b160ef3fc98c6b7a4aea769b65378))
  - Angular dev no longer re-parses its declarations for every generated module - in [#122](https://github.com/productdevbook/hamur/pull/122) ([98ab14a](https://github.com/productdevbook/hamur/commit/98ab14a936ecfb8e16fb3fb6dc25e7375f84db7a))
  - Build memory and dev start time at 45,000 files, and the bench's i18n app - in [#113](https://github.com/productdevbook/hamur/pull/113) ([55a1cc6](https://github.com/productdevbook/hamur/commit/55a1cc6bce8db02a06b746bdbe9423bc297335fe))
  - Stream buffered bodies on node and close the socket when a ready body fails - in [#85](https://github.com/productdevbook/hamur/pull/85) ([fb4cd07](https://github.com/productdevbook/hamur/commit/fb4cd07b6427f2e36a1c9eab2844c6c395dbc46f))
  - Start a held navigation in the task after the click - in [#82](https://github.com/productdevbook/hamur/pull/82) ([4cd1ab3](https://github.com/productdevbook/hamur/commit/4cd1ab3ddc71087f2efb582585cb3f2b702e2bc8))
  - Close sockets and live streams on pagehide so back restores the page from the back/forward cache - in [#80](https://github.com/productdevbook/hamur/pull/80) ([61f2c88](https://github.com/productdevbook/hamur/commit/61f2c88320b835c47e3cfa23b7295bed880b70d0))
- **@hamur/adapter-preact**: Leave strings, comments and template text out of the dev JSX locator ([#149](https://github.com/productdevbook/hamur/issues/149)) - in [#157](https://github.com/productdevbook/hamur/pull/157) ([cf58f0e](https://github.com/productdevbook/hamur/commit/cf58f0eb53beba95cd2dfd55c26b15cf524311d1))
- **@hamur/adapter-qwik**:
  - Qwik's page check reads only pages and skips comments; the app host takes no layout box - in [#177](https://github.com/productdevbook/hamur/pull/177) ([94eee8c](https://github.com/productdevbook/hamur/commit/94eee8c152d7670840fa8febec5639d081432bbf))
  - A streamed Qwik page answers with the status it sets after the data it awaits - in [#192](https://github.com/productdevbook/hamur/pull/192) ([a8a60bc](https://github.com/productdevbook/hamur/commit/a8a60bc579bdcc69a10c607589f83d27d9d53bb0))
  - Qwik Retry and Catch, a function titleTemplate, .server and .client components - in [#155](https://github.com/productdevbook/hamur/pull/155) ([7a3003a](https://github.com/productdevbook/hamur/commit/7a3003a209c406aa19b6d800be075c5454182fc9))
  - The same gzip bytes on every OS, and Qwik builds through a symlinked root - in [#124](https://github.com/productdevbook/hamur/pull/124) ([00d84e9](https://github.com/productdevbook/hamur/commit/00d84e9a9c72ec3c1165bb28007ff9f9d298ea0c))
  - Qwik's route announcer is hidden when its server render wrote empty class and style attributes - in [#112](https://github.com/productdevbook/hamur/pull/112) ([b606d8a](https://github.com/productdevbook/hamur/commit/b606d8a81044798f6be8ded7a4fd6905d83010f0))
  - Qwik builds catch-all routes, and a component loaded before the client starts - in [#111](https://github.com/productdevbook/hamur/pull/111) ([f091828](https://github.com/productdevbook/hamur/commit/f09182847159ff8bc5f048ba881ef7b385dfcea2))
- **@hamur/notifications**: Type check @hamur/og-image in an app without @hamur/fonts - in [#74](https://github.com/productdevbook/hamur/pull/74) ([b0b5b73](https://github.com/productdevbook/hamur/commit/b0b5b73978683359098ae51e39352b66e849d2d2))

### 🏎 Performance

- Measure brotli quality and window for dynamic bodies - in [#195](https://github.com/productdevbook/hamur/pull/195) ([12f25ca](https://github.com/productdevbook/hamur/commit/12f25ca0a5267d19eb1245751898602f19f11443))
- **hamur**:
  - Register only the shared client files as Bun.serve routes - in [#182](https://github.com/productdevbook/hamur/pull/182) ([0c02b48](https://github.com/productdevbook/hamur/commit/0c02b48080919baf1ae69879ae377183e854c7de))
  - The navigator's refresh, shallow, intercept and pending-component features load when used - in [#178](https://github.com/productdevbook/hamur/pull/178) ([6fadc5e](https://github.com/productdevbook/hamur/commit/6fadc5e9d574d7c7b4fd2b344c3e5e642a370f77))
  - The dev server rebuild after an edit follows what the edit touches - in [#154](https://github.com/productdevbook/hamur/pull/154) ([b37a2f6](https://github.com/productdevbook/hamur/commit/b37a2f60480390963e5373b045ca840d49eb6a05))
  - The client entry carries no chunk graph; the server manifest lists each file once - in [#183](https://github.com/productdevbook/hamur/pull/183) ([41739d9](https://github.com/productdevbook/hamur/commit/41739d9c5e402ae1134342624241d246b7852a79))
  - Serialise the import map once, not on every request under a CSP nonce - in [#163](https://github.com/productdevbook/hamur/pull/163) ([d352e7d](https://github.com/productdevbook/hamur/commit/d352e7d664005a70c336a2dfaca1246a327719d5))
  - Plain data takes a fast path in the payload serializer - in [#142](https://github.com/productdevbook/hamur/pull/142) ([43de36e](https://github.com/productdevbook/hamur/commit/43de36e9b3a8c946f4ae15063b6f0384dd45f67b))
  - Keep compressed bodies by the hash of the body; docker image healthy over TLS and reachable over UDP - in [#141](https://github.com/productdevbook/hamur/pull/141) ([7fe8686](https://github.com/productdevbook/hamur/commit/7fe8686bfbc3aa65dc9d3ba22c7b23dd600d4245))
  - The dev server answers edits on a 45,000-file app - in [#133](https://github.com/productdevbook/hamur/pull/133) ([f4dcc26](https://github.com/productdevbook/hamur/commit/f4dcc26aa86ea92fe7591137d8341019220921f2))
  - Reuse minify and compression results by content - in [#98](https://github.com/productdevbook/hamur/pull/98) ([9c86f00](https://github.com/productdevbook/hamur/commit/9c86f00b38d99dd6a12d473d3408b346c839c733))
  - Size the build output by content, gzip only what a browser downloads - in [#97](https://github.com/productdevbook/hamur/pull/97) ([42380af](https://github.com/productdevbook/hamur/commit/42380af6436852a1239a6cde020631f423524389))
  - Measure output and client chunk gzip sizes on a worker pool - in [#91](https://github.com/productdevbook/hamur/pull/91) ([1902e7b](https://github.com/productdevbook/hamur/commit/1902e7be419146b9f36ec59aa32cec86fe94872a))
  - Minify client chunks 16 at a time - in [#90](https://github.com/productdevbook/hamur/pull/90) ([1b8d7b0](https://github.com/productdevbook/hamur/commit/1b8d7b0cf51f3f3ec7811dfe9061162778b918e8))
  - Keep the import guard's package verdict per folder in a build - in [#89](https://github.com/productdevbook/hamur/pull/89) ([896c972](https://github.com/productdevbook/hamur/commit/896c9722159f8dc915b4ecd54b383cbe93a7122f))
  - Read chunk imports by their URL prefix, keep import matches per build, keep the guard's verdict per folder - in [#88](https://github.com/productdevbook/hamur/pull/88) ([d8ac137](https://github.com/productdevbook/hamur/commit/d8ac137b604aed1ef634935794152761ddf1c0ce))
  - Cut per-import and per-file work in the build's hot paths - in [#87](https://github.com/productdevbook/hamur/pull/87) ([99895fc](https://github.com/productdevbook/hamur/commit/99895fc7f35792c76159d6d2158d7fa6ad2f288d))
  - Send a finished render as one body and compress it in one call - in [#83](https://github.com/productdevbook/hamur/pull/83) ([777be4a](https://github.com/productdevbook/hamur/commit/777be4ad84d37ac35959969df6e7c84102fc32b5))
  - Use navigation preload in the generated service worker - in [#81](https://github.com/productdevbook/hamur/pull/81) ([97fb768](https://github.com/productdevbook/hamur/commit/97fb7687eb716151a164e1c80031b9d8167da07a))
  - Link a shared payload part from a prerendered page instead of inlining it - in [#79](https://github.com/productdevbook/hamur/pull/79) ([0c2fcb5](https://github.com/productdevbook/hamur/commit/0c2fcb5606de4262c9e05970ccc8f92cd12bd481))
  - Hold payload parts parsed by hash and ask for them at the caller's priority - in [#78](https://github.com/productdevbook/hamur/pull/78) ([4a847b7](https://github.com/productdevbook/hamur/commit/4a847b76f651affe9f2096ce98fd8b8cb7518335))
  - Do less after a navigation commits - in [#76](https://github.com/productdevbook/hamur/pull/76) ([2ef6ab5](https://github.com/productdevbook/hamur/commit/2ef6ab5b124c69faa247c0d66372b8530734de9a))
  - Start a held navigation inside the click and import a chunk once - in [#75](https://github.com/productdevbook/hamur/pull/75) ([1e3d6f3](https://github.com/productdevbook/hamur/commit/1e3d6f38c4c9a21cb49590dc78e520562fd4be36))
- **@hamur/i18n**: Build the i18n link resolver's route matcher once; fix: a WebKit page opens after the last one closed - in [#181](https://github.com/productdevbook/hamur/pull/181) ([344324c](https://github.com/productdevbook/hamur/commit/344324cb941b3822a3a311515d33144f9ed60942))

### 📖 Documentation

- An MDX page in react-basic, and when to choose MDX over Markdown with MDC - in [#190](https://github.com/productdevbook/hamur/pull/190) ([9a9698d](https://github.com/productdevbook/hamur/commit/9a9698dd32c39e359b229fb65561067a96ceda13))
- Say what Hamur trusts and what a client can put in a handler's input - in [#185](https://github.com/productdevbook/hamur/pull/185) ([7a0ef6c](https://github.com/productdevbook/hamur/commit/7a0ef6c8939f6f276534b6ace12936b557c05dcf))
- Link the Fumadocs docs on Hamur from the Next guide and the Fumadocs recipe - in [#143](https://github.com/productdevbook/hamur/pull/143) ([8cc783e](https://github.com/productdevbook/hamur/commit/8cc783e4a7322aa27a08ba350714fb67e7ba3af7))
- Refresh the benchmark tables - in [#134](https://github.com/productdevbook/hamur/pull/134) ([7778faa](https://github.com/productdevbook/hamur/commit/7778faae08c2c9afa371cfbc3a5eacd21c998a23))
- CLI output for people, agents, CI and scripts - in [#131](https://github.com/productdevbook/hamur/pull/131) ([4a84700](https://github.com/productdevbook/hamur/commit/4a84700714c9a7f3418c09a2c241b226ceb12b6b))
- Bench tables from run 47752887584 - in [#115](https://github.com/productdevbook/hamur/pull/115) ([92293a4](https://github.com/productdevbook/hamur/commit/92293a41a9a8c76e9860a031e39851a68c08399a))
- Bench tables from run 47716664689 - in [#109](https://github.com/productdevbook/hamur/pull/109) ([29425c4](https://github.com/productdevbook/hamur/commit/29425c409b91f4fe1637b34cf4e29e4bb596c86e))
- Memo-evict appears whenever the memo passes its limit - in [#101](https://github.com/productdevbook/hamur/pull/101) ([fbd9edb](https://github.com/productdevbook/hamur/commit/fbd9edbb5f3ae4b489374b4c2d8d1390d9f898f9))
- A Valibot recipe for every place Hamur takes a schema - in [#99](https://github.com/productdevbook/hamur/pull/99) ([352efb7](https://github.com/productdevbook/hamur/commit/352efb74ab546617cde785b6e0847f0b9064df21))
- **hamur**:
  - Say what the Qwik Router guide left out: prevUrl, replace, the Tailwind module, a folder's layout and the root file - in [#186](https://github.com/productdevbook/hamur/pull/186) ([f682a52](https://github.com/productdevbook/hamur/commit/f682a520de3596b60fa81658427feec24835935b))
  - Show each preset's tier, and check the tiers against CI - in [#168](https://github.com/productdevbook/hamur/pull/168) ([b1726ff](https://github.com/productdevbook/hamur/commit/b1726ff0c0a037b21945c6ecc3863541b3bc1596))

##### [View changes on GitHub](https://github.com/productdevbook/hamur/compare/v0.0.4...v0.0.5)
