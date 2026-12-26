# Error codes

Every error and warning that Hamur writes for the app's config, files or command line has a code. The code starts the message and ends in a link to its page, `/errors/<code>`. A page gives the message, the cause and the fix. `HAMUR_E` is an error and `HAMUR_W` a warning. A code is never reused: one that nothing writes any more stays here, marked retired.

## Config, environment and command line (0001 – 0999)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E0001](/errors/HAMUR_E0001) | More than one adapter is installed |  |
| [HAMUR_E0002](/errors/HAMUR_E0002) | No adapter is installed |  |
| [HAMUR_E0003](/errors/HAMUR_E0003) | A local layer cannot be found | retired |
| [HAMUR_E0004](/errors/HAMUR_E0004) | An extends entry has the wrong shape | retired |
| [HAMUR_E0005](/errors/HAMUR_E0005) | A local layer is given remote layer options | retired |
| [HAMUR_E0006](/errors/HAMUR_E0006) | A remote layer's auth is not a string | retired |
| [HAMUR_E0007](/errors/HAMUR_E0007) | A remote layer's install is not a boolean | retired |
| [HAMUR_E0008](/errors/HAMUR_E0008) | --config names a file that is not .ts, .js or .mjs |  |
| [HAMUR_E0009](/errors/HAMUR_E0009) | The config file does not exist |  |
| [HAMUR_E0010](/errors/HAMUR_E0010) | --set has no key=value |  |
| [HAMUR_E0011](/errors/HAMUR_E0011) | A key=value setting cannot be parsed |  |
| [HAMUR_E0012](/errors/HAMUR_E0012) | --set names a $ block | retired |
| [HAMUR_E0013](/errors/HAMUR_E0013) | --set names a key the command line cannot change |  |
| [HAMUR_E0014](/errors/HAMUR_E0014) | The config file fails to load |  |
| [HAMUR_E0015](/errors/HAMUR_E0015) | The config file does not export defineConfig |  |
| [HAMUR_E0016](/errors/HAMUR_E0016) | The root directory does not exist |  |
| [HAMUR_E0017](/errors/HAMUR_E0017) | The root is not a directory |  |
| [HAMUR_E0018](/errors/HAMUR_E0018) | The config holds invalid values |  |
| [HAMUR_E0019](/errors/HAMUR_E0019) | app.head.titleTemplate is a function in the config |  |
| [HAMUR_E0020](/errors/HAMUR_E0020) | A vercel or netlify option has the wrong type |  |
| [HAMUR_E0021](/errors/HAMUR_E0021) | experimental.svelteAsync is set without svelte |  |
| [HAMUR_E0022](/errors/HAMUR_E0022) | experimental.reactCompiler is set without react |  |
| [HAMUR_E0023](/errors/HAMUR_E0023) | The react option is set without the react adapter |  |
| [HAMUR_E0024](/errors/HAMUR_E0024) | Trusted Types are on with the solid adapter | retired |
| [HAMUR_E0025](/errors/HAMUR_E0025) | Client trace reports are on without server tracing |  |
| [HAMUR_E0026](/errors/HAMUR_E0026) | Hash pages with strict-dynamic need build.sri |  |
| [HAMUR_E0027](/errors/HAMUR_E0027) | Inline styles are on while the CSP refuses them |  |
| [HAMUR_E0028](/errors/HAMUR_E0028) | An inline client bundle needs ssr: false and the static preset |  |
| [HAMUR_E0029](/errors/HAMUR_E0029) | An inline client bundle needs hash history |  |
| [HAMUR_E0030](/errors/HAMUR_E0030) | Lazy route discovery is on with a single client bundle |  |
| [HAMUR_E0031](/errors/HAMUR_E0031) | A runtime base URL needs a preset that serves its own files |  |
| [HAMUR_E0032](/errors/HAMUR_E0032) | The SPA loading template file does not exist |  |
| [HAMUR_E0033](/errors/HAMUR_E0033) | The dotenv file does not exist |  |
| [HAMUR_E0034](/errors/HAMUR_E0034) | The mode is not a valid name |  |
| [HAMUR_E0035](/errors/HAMUR_E0035) | An rc file line has no key=value |  |
| [HAMUR_E0036](/errors/HAMUR_E0036) | An rc file sets a key that belongs in the config |  |
| [HAMUR_E0037](/errors/HAMUR_E0037) | An rc file cannot be read |  |
| [HAMUR_E0038](/errors/HAMUR_E0038) | The redirects file cannot be read |  |
| [HAMUR_E0039](/errors/HAMUR_E0039) | A redirect's from is not an app path |  |
| [HAMUR_E0040](/errors/HAMUR_E0040) | A redirect's from has a query |  |
| [HAMUR_E0041](/errors/HAMUR_E0041) | A redirect's from is a pattern |  |
| [HAMUR_E0042](/errors/HAMUR_E0042) | A redirect's to has a wildcard |  |
| [HAMUR_E0043](/errors/HAMUR_E0043) | A redirect's status is not a redirect status |  |
| [HAMUR_E0044](/errors/HAMUR_E0044) | A redirect's to is not a valid target |  |
| [HAMUR_E0045](/errors/HAMUR_E0045) | A redirect's to holds a control character |  |
| [HAMUR_E0046](/errors/HAMUR_E0046) | A redirect's to holds a lone surrogate |  |
| [HAMUR_E0047](/errors/HAMUR_E0047) | A redirect is listed twice |  |
| [HAMUR_E0048](/errors/HAMUR_E0048) | The redirects JSON file is not valid JSON |  |
| [HAMUR_E0049](/errors/HAMUR_E0049) | The redirects JSON file holds no array |  |
| [HAMUR_E0050](/errors/HAMUR_E0050) | A redirects JSON entry has the wrong shape |  |
| [HAMUR_E0051](/errors/HAMUR_E0051) | The redirects CSV file has a wrong header |  |
| [HAMUR_E0052](/errors/HAMUR_E0052) | A redirects CSV line has the wrong number of fields |  |
| [HAMUR_E0053](/errors/HAMUR_E0053) | A remote layer spec is malformed | retired |
| [HAMUR_E0054](/errors/HAMUR_E0054) | A remote layer URL is not a valid https URL | retired |
| [HAMUR_E0055](/errors/HAMUR_E0055) | A remote layer URL holds credentials | retired |
| [HAMUR_E0056](/errors/HAMUR_E0056) | A remote layer cannot be downloaded | retired |
| [HAMUR_E0057](/errors/HAMUR_E0057) | A remote layer archive is too large to download | retired |
| [HAMUR_E0058](/errors/HAMUR_E0058) | A remote layer archive is too large unpacked | retired |
| [HAMUR_E0059](/errors/HAMUR_E0059) | A remote layer archive holds too many files | retired |
| [HAMUR_E0060](/errors/HAMUR_E0060) | A remote layer archive holds an unsafe path | retired |
| [HAMUR_E0061](/errors/HAMUR_E0061) | A remote layer archive holds a link | retired |
| [HAMUR_E0062](/errors/HAMUR_E0062) | A remote layer archive holds an entry that is not a file or a folder | retired |
| [HAMUR_E0063](/errors/HAMUR_E0063) | A remote layer archive holds no layer | retired |
| [HAMUR_E0064](/errors/HAMUR_E0064) | A remote layer cannot be written to disk | retired |
| [HAMUR_E0065](/errors/HAMUR_E0065) | A remote layer's package.json is not valid JSON | retired |
| [HAMUR_E0066](/errors/HAMUR_E0066) | A remote layer's install fails | retired |
| [HAMUR_E0067](/errors/HAMUR_E0067) | A flag has no value |  |
| [HAMUR_E0068](/errors/HAMUR_E0068) | A command gets an argument it does not take |  |
| [HAMUR_E0069](/errors/HAMUR_E0069) | --log-level is not a log level |  |
| [HAMUR_E0070](/errors/HAMUR_E0070) | The CLI cannot edit the config file |  |
| [HAMUR_E0071](/errors/HAMUR_E0071) | --docker is used with a preset other than bun or node |  |
| [HAMUR_E0072](/errors/HAMUR_E0072) | --open is not an app path |  |
| [HAMUR_E0073](/errors/HAMUR_E0073) | A command has no such subcommand |  |
| [HAMUR_E0074](/errors/HAMUR_E0074) | hamur audit finds no prerendered HTML |  |
| [HAMUR_E0075](/errors/HAMUR_E0075) | --archive is combined with --watch |  |
| [HAMUR_E0076](/errors/HAMUR_E0076) | --docker is combined with --watch |  |
| [HAMUR_E0077](/errors/HAMUR_E0077) | --analyze is given an unknown format |  |
| [HAMUR_E0078](/errors/HAMUR_E0078) | --insights is used without --analyze=html |  |
| [HAMUR_E0079](/errors/HAMUR_E0079) | The --insights file does not exist |  |
| [HAMUR_E0080](/errors/HAMUR_E0080) | The --insights file cannot be read |  |
| [HAMUR_E0081](/errors/HAMUR_E0081) | --routes holds an invalid pattern |  |
| [HAMUR_E0082](/errors/HAMUR_E0082) | --check-links is passed to hamur generate |  |
| [HAMUR_E0083](/errors/HAMUR_E0083) | --routes matches no page |  |
| [HAMUR_E0084](/errors/HAMUR_E0084) | hamur typecheck runs under Yarn Plug'n'Play |  |
| [HAMUR_E0085](/errors/HAMUR_E0085) | The type checker is not installed |  |
| [HAMUR_E0086](/errors/HAMUR_E0086) | The type checker package has no binary |  |
| [HAMUR_E0087](/errors/HAMUR_E0087) | The type checker finds no Node on PATH |  |
| [HAMUR_E0088](/errors/HAMUR_E0088) | hamur typecheck finds no tsconfig.json |  |
| [HAMUR_E0089](/errors/HAMUR_E0089) | The output was built with another mode |  |
| [HAMUR_E0090](/errors/HAMUR_E0090) | The preset has no local preview runner |  |
| [HAMUR_E0091](/errors/HAMUR_E0091) | A static output has no index.html to preview |  |
| [HAMUR_E0092](/errors/HAMUR_E0092) | The server entry to preview does not exist |  |
| [HAMUR_E0093](/errors/HAMUR_E0093) | The preview archive cannot be read |  |
| [HAMUR_E0094](/errors/HAMUR_E0094) | The preview archive holds an unsafe path |  |
| [HAMUR_E0095](/errors/HAMUR_E0095) | The preview archive holds a link |  |
| [HAMUR_E0096](/errors/HAMUR_E0096) | The preview archive holds an entry that is not a file or a folder |  |
| [HAMUR_E0097](/errors/HAMUR_E0097) | The preview archive is too large unpacked |  |
| [HAMUR_E0098](/errors/HAMUR_E0098) | The preview archive holds too many files |  |
| [HAMUR_E0099](/errors/HAMUR_E0099) | The preview archive does not exist |  |
| [HAMUR_E0100](/errors/HAMUR_E0100) | The preview archive has no hamur.json |  |
| [HAMUR_E0101](/errors/HAMUR_E0101) | --port is not a port number |  |
| [HAMUR_E0102](/errors/HAMUR_E0102) | The command needs a module that is not installed |  |
| [HAMUR_E0103](/errors/HAMUR_E0103) | hamur inspect has no file |  |
| [HAMUR_E0104](/errors/HAMUR_E0104) | --target is neither client nor server |  |
| [HAMUR_E0105](/errors/HAMUR_E0105) | hamur inspect names a file that is not a module of the app |  |
| [HAMUR_E0106](/errors/HAMUR_E0106) | hamur docs is given an invalid topic |  |
| [HAMUR_E0107](/errors/HAMUR_E0107) | hamur warm has no valid origin |  |
| [HAMUR_E0108](/errors/HAMUR_E0108) | --concurrency is not a positive integer |  |
| [HAMUR_E0109](/errors/HAMUR_E0109) | The hamur warm paths file cannot be read |  |
| [HAMUR_E0110](/errors/HAMUR_E0110) | A hamur warm path does not start with / |  |
| [HAMUR_E0111](/errors/HAMUR_E0111) | hamur warm finds no build |  |
| [HAMUR_E0112](/errors/HAMUR_E0112) | npm_config_registry is not an http or https URL |  |
| [HAMUR_E0113](/errors/HAMUR_E0113) | The package registry cannot be reached |  |
| [HAMUR_E0114](/errors/HAMUR_E0114) | A package version is not published on the registry | retired |
| [HAMUR_E0115](/errors/HAMUR_E0115) | hamur has no such dist-tag |  |
| [HAMUR_E0116](/errors/HAMUR_E0116) | The registry answers a dist-tag with something that is not a version |  |
| [HAMUR_E0117](/errors/HAMUR_E0117) | hamur has no such version |  |
| [HAMUR_E0118](/errors/HAMUR_E0118) | There is no build to deploy |  |
| [HAMUR_E0119](/errors/HAMUR_E0119) | The build to deploy was made with --routes |  |
| [HAMUR_E0120](/errors/HAMUR_E0120) | The preset has no deploy command |  |
| [HAMUR_E0121](/errors/HAMUR_E0121) | The deploy CLI is not on PATH |  |
| [HAMUR_E0122](/errors/HAMUR_E0122) | hamur module add is given a local path |  |
| [HAMUR_E0123](/errors/HAMUR_E0123) | hamur module add is given an invalid package name |  |
| [HAMUR_E0124](/errors/HAMUR_E0124) | The module does not support the app's library |  |
| [HAMUR_E0125](/errors/HAMUR_E0125) | hamur module add has no module name |  |
| [HAMUR_E0126](/errors/HAMUR_E0126) | The root has no package.json |  |
| [HAMUR_E0127](/errors/HAMUR_E0127) | The app's package.json is not valid JSON |  |
| [HAMUR_E0128](/errors/HAMUR_E0128) | The package manager is not on PATH |  |
| [HAMUR_E0129](/errors/HAMUR_E0129) | The package install exits with an error |  |
| [HAMUR_E0130](/errors/HAMUR_E0130) | --json is passed to a command other than hamur module search | retired |
| [HAMUR_E0131](/errors/HAMUR_E0131) | --dry-run or --no-install is passed to a command other than hamur module add |  |
| [HAMUR_E0132](/errors/HAMUR_E0132) | package.json changes while hamur upgrade runs |  |
| [HAMUR_E0133](/errors/HAMUR_E0133) | package.json depends on no Hamur package |  |
| [HAMUR_E0134](/errors/HAMUR_E0134) | The hamur dependency has no version range |  |
| [HAMUR_E0135](/errors/HAMUR_E0135) | The registry answers with no package document |  |
| [HAMUR_E0136](/errors/HAMUR_E0136) | The target version is older than the installed one |  |
| [HAMUR_E0137](/errors/HAMUR_E0137) | The target version has breaking changes |  |
| [HAMUR_E0138](/errors/HAMUR_E0138) | --json is combined with --markdown or --copy | retired |
| [HAMUR_E0139](/errors/HAMUR_E0139) | The task does not exist |  |
| [HAMUR_E0140](/errors/HAMUR_E0140) | The task fails |  |
| [HAMUR_E0141](/errors/HAMUR_E0141) | The running server does not answer the task request |  |
| [HAMUR_E0142](/errors/HAMUR_E0142) | hamur task run has no task name |  |
| [HAMUR_E0143](/errors/HAMUR_E0143) | --payload is not JSON |  |
| [HAMUR_E0144](/errors/HAMUR_E0144) | The starter has no template version |  |
| [HAMUR_E0145](/errors/HAMUR_E0145) | A template cannot be downloaded |  |
| [HAMUR_E0146](/errors/HAMUR_E0146) | A template archive is too large to download |  |
| [HAMUR_E0147](/errors/HAMUR_E0147) | A template archive is too large unpacked |  |
| [HAMUR_E0148](/errors/HAMUR_E0148) | A template archive holds too many files |  |
| [HAMUR_E0149](/errors/HAMUR_E0149) | A template archive holds an unsafe path |  |
| [HAMUR_E0150](/errors/HAMUR_E0150) | A template archive holds a link |  |
| [HAMUR_E0151](/errors/HAMUR_E0151) | A template archive holds an entry that is not a file or a folder |  |
| [HAMUR_E0152](/errors/HAMUR_E0152) | A template spec is malformed |  |
| [HAMUR_E0153](/errors/HAMUR_E0153) | A template URL holds credentials |  |
| [HAMUR_E0154](/errors/HAMUR_E0154) | A template URL is not a valid https URL |  |
| [HAMUR_E0155](/errors/HAMUR_E0155) | A template's package.json is not valid JSON |  |
| [HAMUR_E0156](/errors/HAMUR_E0156) | The starter release lacks the library's folder |  |
| [HAMUR_E0157](/errors/HAMUR_E0157) | A template has no package.json or hamur.config.ts at its root |  |
| [HAMUR_E0158](/errors/HAMUR_E0158) | A template holds a file and a file inside it |  |
| [HAMUR_E0159](/errors/HAMUR_E0159) | The CLI would write through a symbolic link |  |
| [HAMUR_E0160](/errors/HAMUR_E0160) | hamur init would write inside a file |  |
| [HAMUR_E0161](/errors/HAMUR_E0161) | hamur init would write a file over a folder |  |
| [HAMUR_E0162](/errors/HAMUR_E0162) | A template path is outside the app |  |
| [HAMUR_E0163](/errors/HAMUR_E0163) | git init fails |  |
| [HAMUR_E0164](/errors/HAMUR_E0164) | The starter does not exist |  |
| [HAMUR_E0165](/errors/HAMUR_E0165) | --modules is empty |  |
| [HAMUR_E0166](/errors/HAMUR_E0166) | --modules names an unknown first-party module |  |
| [HAMUR_E0167](/errors/HAMUR_E0167) | --package-manager is not a known package manager |  |
| [HAMUR_E0168](/errors/HAMUR_E0168) | hamur init has no --framework |  |
| [HAMUR_E0169](/errors/HAMUR_E0169) | --framework names an unknown library |  |
| [HAMUR_E0170](/errors/HAMUR_E0170) | The starter has no version for the library |  |
| [HAMUR_E0171](/errors/HAMUR_E0171) | The target folder is not empty |  |
| [HAMUR_E0172](/errors/HAMUR_E0172) | hamur add is given an invalid name |  |
| [HAMUR_E0173](/errors/HAMUR_E0173) | --route or --method is passed to a template other than handler |  |
| [HAMUR_E0174](/errors/HAMUR_E0174) | --read is passed to a template other than page |  |
| [HAMUR_E0175](/errors/HAMUR_E0175) | --route is not an app path |  |
| [HAMUR_E0176](/errors/HAMUR_E0176) | --method is not an HTTP method |  |
| [HAMUR_E0177](/errors/HAMUR_E0177) | --method other than get or post has no --route |  |
| [HAMUR_E0178](/errors/HAMUR_E0178) | hamur add has no such template |  |
| [HAMUR_E0179](/errors/HAMUR_E0179) | hamur add has no name |  |
| [HAMUR_E0180](/errors/HAMUR_E0180) | hamur add has no templates for the library |  |
| [HAMUR_E0181](/errors/HAMUR_E0181) | hamur add finds no page to add the file to | retired |
| [HAMUR_E0182](/errors/HAMUR_E0182) | hamur add would replace an existing file |  |
| [HAMUR_E0183](/errors/HAMUR_E0183) | The door already exports the name |  |
| [HAMUR_E0184](/errors/HAMUR_E0184) | hamur add finds no config file to edit |  |
| [HAMUR_E0185](/errors/HAMUR_E0185) | A folder changes while hamur cleanup removes it |  |
| [HAMUR_E0186](/errors/HAMUR_E0186) | hamur cleanup refuses to remove a folder |  |
| [HAMUR_E0187](/errors/HAMUR_E0187) | --inspect and --inspect-brk are combined |  |
| [HAMUR_E0188](/errors/HAMUR_E0188) | An --inspect IPv6 host has no brackets |  |
| [HAMUR_E0189](/errors/HAMUR_E0189) | An --inspect port is out of range |  |
| [HAMUR_W0190](/errors/HAMUR_W0190) | A config key that was removed is set |  |
| [HAMUR_W0191](/errors/HAMUR_W0191) | The config sets an unknown experimental or future flag |  |
| [HAMUR_W0192](/errors/HAMUR_W0192) | server.csp.directives names no CSP directive |  |
| [HAMUR_W0193](/errors/HAMUR_W0193) | A runtimeConfig key shares the env name of a Hamur setting | retired |
| [HAMUR_W0194](/errors/HAMUR_W0194) | A route rule's stream: true has no effect |  |
| [HAMUR_W0195](/errors/HAMUR_W0195) | The config's hooks name an unknown hook |  |
| [HAMUR_W0196](/errors/HAMUR_W0196) | The config has an unknown key |  |
| [HAMUR_W0197](/errors/HAMUR_W0197) | app.keepalive is set in an html app |  |
| [HAMUR_W0198](/errors/HAMUR_W0198) | hamur cleanup cannot load the config and cleans the default directories |  |
| [HAMUR_E0199](/errors/HAMUR_E0199) | hamur migrate has no source it reads |  |
| [HAMUR_E0200](/errors/HAMUR_E0200) | The directory given to hamur migrate does not exist |  |
| [HAMUR_E0201](/errors/HAMUR_E0201) | hamur migrate does not recognise the app |  |
| [HAMUR_E0202](/errors/HAMUR_E0202) | vue-tsc or svelte-check meets TypeScript 7 |  |
| [HAMUR_E0203](/errors/HAMUR_E0203) | hamur migrate got --force without --write |  |
| [HAMUR_E0204](/errors/HAMUR_E0204) | hamur migrate --write would write outside the app |  |
| [HAMUR_E0205](/errors/HAMUR_E0205) | hamur migrate --write found uncommitted changes |  |
| [HAMUR_E0206](/errors/HAMUR_E0206) | A file rewritten by hamur migrate does not parse |  |
| [HAMUR_E0207](/errors/HAMUR_E0207) | A file changed while hamur migrate wrote |  |
| [HAMUR_E0208](/errors/HAMUR_E0208) | Two rewrites of hamur migrate overlap |  |
| [HAMUR_E0209](/errors/HAMUR_E0209) | hamur dev --background is combined with --inspect-brk |  |
| [HAMUR_E0210](/errors/HAMUR_E0210) | hamur dev --background ended before it served |  |
| [HAMUR_E0211](/errors/HAMUR_E0211) | hamur dev --background did not start in time |  |
| [HAMUR_E0212](/errors/HAMUR_E0212) | hamur dev logs finds no log |  |
| [HAMUR_E0213](/errors/HAMUR_E0213) | hamur dev logs -n is not a positive integer |  |
| [HAMUR_E0214](/errors/HAMUR_E0214) | hamur upgrade --fix is combined with a version option |  |
| [HAMUR_W0215](/errors/HAMUR_W0215) | hamur upgrade --fix cannot load the config and reads the default directories |  |
| [HAMUR_E0216](/errors/HAMUR_E0216) | hamur upgrade got --force without --fix |  |
| [HAMUR_E0217](/errors/HAMUR_E0217) | AGENTS.md has a hamur begin line without an end line |  |
| [HAMUR_E0218](/errors/HAMUR_E0218) | AGENTS.md has a hamur end line before the begin line |  |
| [HAMUR_E0219](/errors/HAMUR_E0219) | AGENTS.md has more than one hamur block |  |
| [HAMUR_E0220](/errors/HAMUR_E0220) | A use entry is a string |  |
| [HAMUR_E0221](/errors/HAMUR_E0221) | An extends entry is a remote layer | retired |
| [HAMUR_E0222](/errors/HAMUR_E0222) | An extends entry is not a string | retired |
| [HAMUR_E0223](/errors/HAMUR_E0223) | hamur down or hamur up without server.maintenance |  |
| [HAMUR_E0224](/errors/HAMUR_E0224) | hamur down --secret is not a valid secret |  |
| [HAMUR_E0225](/errors/HAMUR_E0225) | hamur down or hamur up --url cannot call the task endpoint |  |
| [HAMUR_E0226](/errors/HAMUR_E0226) | A hamur down option is invalid |  |
| [HAMUR_E0227](/errors/HAMUR_E0227) | hamur down or hamur up in process with a mount that is not shared |  |
| [HAMUR_E0228](/errors/HAMUR_E0228) | hamur task failed or retry runs without the db queue |  |
| [HAMUR_E0229](/errors/HAMUR_E0229) | hamur task retry has no run id |  |
| [HAMUR_E0230](/errors/HAMUR_E0230) | hamur upgrade finds @hamur packages without hamur |  |
| [HAMUR_E0231](/errors/HAMUR_E0231) | No version of an @hamur package accepts the target hamur |  |
| [HAMUR_E0232](/errors/HAMUR_E0232) | Two @hamur packages picked by hamur upgrade do not fit |  |
| [HAMUR_E0233](/errors/HAMUR_E0233) | Hamur has no such command |  |
| [HAMUR_E0234](/errors/HAMUR_E0234) | A command does not take a flag |  |
| [HAMUR_E0235](/errors/HAMUR_E0235) | A flag that takes no value is given one |  |
| [HAMUR_E0236](/errors/HAMUR_E0236) | --format names no output format |  |
| [HAMUR_W0237](/errors/HAMUR_W0237) | HAMUR_FORMAT names no output format |  |
| [HAMUR_E0238](/errors/HAMUR_E0238) | --json is replaced by --format json |  |
| [HAMUR_E0239](/errors/HAMUR_E0239) | A command that runs until stopped is given --format json |  |
| [HAMUR_W0240](/errors/HAMUR_W0240) | A prerendered page has no title |  |
| [HAMUR_W0241](/errors/HAMUR_W0241) | A prerendered page has no meta description |  |
| [HAMUR_W0242](/errors/HAMUR_W0242) | Two prerendered pages share a title |  |
| [HAMUR_W0243](/errors/HAMUR_W0243) | Two prerendered pages share a description |  |
| [HAMUR_W0244](/errors/HAMUR_W0244) | A meta description is too short or too long |  |
| [HAMUR_W0245](/errors/HAMUR_W0245) | A prerendered page has no html lang |  |
| [HAMUR_W0246](/errors/HAMUR_W0246) | A prerendered page has no canonical link |  |
| [HAMUR_W0247](/errors/HAMUR_W0247) | An image has no alt text |  |
| [HAMUR_W0248](/errors/HAMUR_W0248) | A page does not have one h1 |  |
| [HAMUR_W0249](/errors/HAMUR_W0249) | A noindex page is listed in the sitemap |  |
| [HAMUR_W0250](/errors/HAMUR_W0250) | npm search is unavailable |  |
| [HAMUR_E0251](/errors/HAMUR_E0251) | Bun is older than Hamur supports |  |
| [HAMUR_E0252](/errors/HAMUR_E0252) | An option of server.graphql has the wrong type |  |
| [HAMUR_E0253](/errors/HAMUR_E0253) | server.graphql.path is not a path |  |
| [HAMUR_E0254](/errors/HAMUR_E0254) | The GraphQL and OpenAPI endpoints share a path |  |
| [HAMUR_E0255](/errors/HAMUR_E0255) | A value of server.graphql is out of range |  |
| [HAMUR_E0256](/errors/HAMUR_E0256) | The GraphQL document limit is above the body limit |  |
| [HAMUR_E0257](/errors/HAMUR_E0257) | A GraphQL cost key is not a schema coordinate |  |
| [HAMUR_E0258](/errors/HAMUR_E0258) | A package added with hamur module add has no default export |  |
| [HAMUR_W0259](/errors/HAMUR_W0259) | A route rule has an unknown key | retired |
| [HAMUR_E0260](/errors/HAMUR_E0260) | hamur migrate refuses a Qwik 1 app |  |
| [HAMUR_W0261](/errors/HAMUR_W0261) | server.csp.directives connect-src does not allow the CDN |  |
| [HAMUR_W0262](/errors/HAMUR_W0262) | An experimental key graduated |  |
| [HAMUR_W0263](/errors/HAMUR_W0263) | An experimental key was removed |  |
| [HAMUR_E0264](/errors/HAMUR_E0264) | --set names use or a module's options |  |
| [HAMUR_E0265](/errors/HAMUR_E0265) | defineConfig is given an object |  |
| [HAMUR_E0266](/errors/HAMUR_E0266) | A layer is not the default export of a hamur.config file |  |
| [HAMUR_E0267](/errors/HAMUR_E0267) | --theme is not a theme code |  |
| [HAMUR_E0268](/errors/HAMUR_E0268) | --theme is used with a library or a starter it has no files for |  |
| [HAMUR_E0269](/errors/HAMUR_E0269) | The theme cannot be downloaded |  |
| [HAMUR_E0270](/errors/HAMUR_E0270) | hamur module replaces runs where there is no package.json |  |
| [HAMUR_W0271](/errors/HAMUR_W0271) | An image has no width and height |  |
| [HAMUR_W0272](/errors/HAMUR_W0272) | An image file is larger than the space it is declared for |  |
| [HAMUR_W0273](/errors/HAMUR_W0273) | A raster image could be WebP |  |
| [HAMUR_W0274](/errors/HAMUR_W0274) | The first image of a page is lazy |  |
| [HAMUR_W0275](/errors/HAMUR_W0275) | A large public file is revalidated on every visit |  |
| [HAMUR_W0276](/errors/HAMUR_W0276) | A script in the head blocks rendering |  |
| [HAMUR_W0277](/errors/HAMUR_W0277) | A stylesheet from another origin blocks rendering |  |
| [HAMUR_W0278](/errors/HAMUR_W0278) | A small stylesheet blocks rendering |  |
| [HAMUR_W0279](/errors/HAMUR_W0279) | A route's first-load JavaScript is over its budget |  |
| [HAMUR_W0280](/errors/HAMUR_W0280) | A third-party file is cached for less than a day |  |
| [HAMUR_W0281](/errors/HAMUR_W0281) | A third-party URL could not be read |  |
| [HAMUR_E0282](/errors/HAMUR_E0282) | --rules names no audit group or rule |  |
| [HAMUR_E0283](/errors/HAMUR_E0283) | hamur seo audit is replaced by hamur audit |  |
| [HAMUR_E0284](/errors/HAMUR_E0284) | The build has no report for the audit |  |
| [HAMUR_E0285](/errors/HAMUR_E0285) | audit.firstLoad is not a size |  |
| [HAMUR_E0286](/errors/HAMUR_E0286) | hamur add page --read names no handler a page can read |  |
| [HAMUR_E0287](/errors/HAMUR_E0287) | Access to a path was denied |  |
| [HAMUR_E0288](/errors/HAMUR_E0288) | A filesystem ran out of space |  |
| [HAMUR_E0289](/errors/HAMUR_E0289) | A redirects JSON entry has an unknown key |  |
| [HAMUR_E0290](/errors/HAMUR_E0290) | hamur dev stop does not signal process 1 |  |

## Scan, build and dev (1001 – 1999)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E1001](/errors/HAMUR_E1001) | A page file has the name of a metadata file |  |
| [HAMUR_E1002](/errors/HAMUR_E1002) | A param has an invalid name |  |
| [HAMUR_E1003](/errors/HAMUR_E1003) | A page file name holds a reserved character |  |
| [HAMUR_E1004](/errors/HAMUR_E1004) | A page file name holds a malformed escape |  |
| [HAMUR_E1005](/errors/HAMUR_E1005) | An escape in a page file name stands for / |  |
| [HAMUR_E1006](/errors/HAMUR_E1006) | An escape in a page file name stands for a control character |  |
| [HAMUR_E1007](/errors/HAMUR_E1007) | An escape in a page file name stands for a surrogate |  |
| [HAMUR_E1008](/errors/HAMUR_E1008) | A page file name has unbalanced brackets |  |
| [HAMUR_E1009](/errors/HAMUR_E1009) | A catch-all param shares its segment |  |
| [HAMUR_E1010](/errors/HAMUR_E1010) | An optional param shares its segment |  |
| [HAMUR_E1011](/errors/HAMUR_E1011) | A catch-all param is not the last segment |  |
| [HAMUR_E1012](/errors/HAMUR_E1012) | A param is used twice in one path |  |
| [HAMUR_E1013](/errors/HAMUR_E1013) | A slot holds a slot |  |
| [HAMUR_E1014](/errors/HAMUR_E1014) | A slot at the root has no page |  |
| [HAMUR_E1015](/errors/HAMUR_E1015) | A slot belongs to a page that does not exist |  |
| [HAMUR_E1016](/errors/HAMUR_E1016) | An intercepting folder is outside a slot |  |
| [HAMUR_E1017](/errors/HAMUR_E1017) | (..) goes above the root |  |
| [HAMUR_E1018](/errors/HAMUR_E1018) | A named view is not in a slot folder |  |
| [HAMUR_E1019](/errors/HAMUR_E1019) | A meta path or alias is an invalid pattern |  |
| [HAMUR_E1020](/errors/HAMUR_E1020) | A server-only page has child routes |  |
| [HAMUR_E1021](/errors/HAMUR_E1021) | A server-only page is in a slot or an intercepting folder |  |
| [HAMUR_E1022](/errors/HAMUR_E1022) | meta.path is set on a page with child routes |  |
| [HAMUR_E1023](/errors/HAMUR_E1023) | meta.path lacks the param of a matcher |  |
| [HAMUR_E1024](/errors/HAMUR_E1024) | meta.alias has other params than its page |  |
| [HAMUR_E1025](/errors/HAMUR_E1025) | searchKeys is not an array of string literals | retired |
| [HAMUR_E1026](/errors/HAMUR_E1026) | dynamicParams is not a literal boolean |  |
| [HAMUR_E1027](/errors/HAMUR_E1027) | blocking is not the literal false | retired |
| [HAMUR_E1028](/errors/HAMUR_E1028) | A page file exports a name that never runs in it |  |
| [HAMUR_E1029](/errors/HAMUR_E1029) | A load file has a .tsx or .jsx extension | retired |
| [HAMUR_E1030](/errors/HAMUR_E1030) | A file name looks like a misspelled special file |  |
| [HAMUR_E1031](/errors/HAMUR_E1031) | A file exports a load that nothing reads | retired |
| [HAMUR_E1032](/errors/HAMUR_E1032) | A file under app/pages exports a list of paths the build does not read there |  |
| [HAMUR_E1033](/errors/HAMUR_E1033) | A boundary file has no page |  |
| [HAMUR_E1034](/errors/HAMUR_E1034) | One page or folder has two boundary files of one kind |  |
| [HAMUR_E1035](/errors/HAMUR_E1035) | One folder has two route templates |  |
| [HAMUR_E1036](/errors/HAMUR_E1036) | A folder config has a wrong extension |  |
| [HAMUR_E1037](/errors/HAMUR_E1037) | One folder has two folder configs |  |
| [HAMUR_E1038](/errors/HAMUR_E1038) | A folder's pending component is named loading |  |
| [HAMUR_E1039](/errors/HAMUR_E1039) | A folder layout file stands in for its parent page |  |
| [HAMUR_E1040](/errors/HAMUR_E1040) | A route's path is an invalid pattern |  |
| [HAMUR_E1041](/errors/HAMUR_E1041) | A page names an unknown param matcher |  |
| [HAMUR_E1042](/errors/HAMUR_E1042) | A layout file has no folder |  |
| [HAMUR_E1043](/errors/HAMUR_E1043) | Two pages serve one route |  |
| [HAMUR_E1044](/errors/HAMUR_E1044) | An intercepting page intercepts a URL no page serves |  |
| [HAMUR_E1045](/errors/HAMUR_E1045) | A slot page serves a URL no page serves |  |
| [HAMUR_E1046](/errors/HAMUR_E1046) | Two routes have one name |  |
| [HAMUR_E1047](/errors/HAMUR_E1047) | An index page leaves its parent page with meta.parents |  |
| [HAMUR_E1048](/errors/HAMUR_E1048) | entries of a path that has nothing to list |  |
| [HAMUR_E1049](/errors/HAMUR_E1049) | meta.parents is not a literal |  |
| [HAMUR_E1050](/errors/HAMUR_E1050) | meta.rules is not a literal |  |
| [HAMUR_E1051](/errors/HAMUR_E1051) | A route rule is set as a page meta key |  |
| [HAMUR_E1052](/errors/HAMUR_E1052) | meta.path is not a literal string |  |
| [HAMUR_E1053](/errors/HAMUR_E1053) | meta.alias is not a literal string or string array |  |
| [HAMUR_E1054](/errors/HAMUR_E1054) | meta.redirect has a status that is not a redirect status |  |
| [HAMUR_E1055](/errors/HAMUR_E1055) | meta.redirect is not a literal |  |
| [HAMUR_E1056](/errors/HAMUR_E1056) | meta.rules sets layout or middleware |  |
| [HAMUR_E1057](/errors/HAMUR_E1057) | meta.serverOnly is not the literal true |  |
| [HAMUR_E1058](/errors/HAMUR_E1058) | meta.hydrate is neither full nor islands |  |
| [HAMUR_E1059](/errors/HAMUR_E1059) | An island page has ssr off |  |
| [HAMUR_E1060](/errors/HAMUR_E1060) | A page sets both meta.serverOnly and island hydration |  |
| [HAMUR_E1061](/errors/HAMUR_E1061) | A page sets meta.redirect and meta.rules.redirect |  |
| [HAMUR_E1062](/errors/HAMUR_E1062) | A page sets meta.scripts and meta.rules.scripts |  |
| [HAMUR_E1063](/errors/HAMUR_E1063) | A server-only page exports more than its component, meta, reads and entries |  |
| [HAMUR_E1064](/errors/HAMUR_E1064) | A server-only page's meta is not a literal |  |
| [HAMUR_E1065](/errors/HAMUR_E1065) | A server-only page has ssr off |  |
| [HAMUR_E1066](/errors/HAMUR_E1066) | A route rule path mixes text and a param in a segment |  |
| [HAMUR_E1067](/errors/HAMUR_E1067) | A page has a .server file |  |
| [HAMUR_E1068](/errors/HAMUR_E1068) | A page has a .client file |  |
| [HAMUR_E1069](/errors/HAMUR_E1069) | A page has a .shared file |  |
| [HAMUR_E1070](/errors/HAMUR_E1070) | A page has two load files | retired |
| [HAMUR_E1071](/errors/HAMUR_E1071) | A load file has no page | retired |
| [HAMUR_E1072](/errors/HAMUR_E1072) | A load file exports generateStaticParams | retired |
| [HAMUR_E1073](/errors/HAMUR_E1073) | dynamicParams is set without entries |  |
| [HAMUR_E1074](/errors/HAMUR_E1074) | A non-blocking load file exports headers | retired |
| [HAMUR_E1075](/errors/HAMUR_E1075) | A load file exports no load, head or entries | retired |
| [HAMUR_E1076](/errors/HAMUR_E1076) | A load file exports a form action | retired |
| [HAMUR_E1077](/errors/HAMUR_E1077) | A tool's exposedTo entry is not an origin |  |
| [HAMUR_E1078](/errors/HAMUR_E1078) | A tool's annotations hold an unknown key |  |
| [HAMUR_E1079](/errors/HAMUR_E1079) | A tool file does not parse |  |
| [HAMUR_E1080](/errors/HAMUR_E1080) | A tool file does not default-export defineTool |  |
| [HAMUR_E1081](/errors/HAMUR_E1081) | A tool's name is not a string literal |  |
| [HAMUR_E1082](/errors/HAMUR_E1082) | A tool file has a wrong extension |  |
| [HAMUR_E1083](/errors/HAMUR_E1083) | A tool file has a .server or .client suffix |  |
| [HAMUR_E1084](/errors/HAMUR_E1084) | A tool name is invalid |  |
| [HAMUR_E1085](/errors/HAMUR_E1085) | Two tools have one name |  |
| [HAMUR_E1086](/errors/HAMUR_E1086) | Two layouts have one name |  |
| [HAMUR_E1087](/errors/HAMUR_E1087) | A layout load file has no layout | retired |
| [HAMUR_E1088](/errors/HAMUR_E1088) | A layout has two load files | retired |
| [HAMUR_E1089](/errors/HAMUR_E1089) | A layout load file exports no load or head | retired |
| [HAMUR_E1090](/errors/HAMUR_E1090) | A task file does not default-export defineTask |  |
| [HAMUR_E1091](/errors/HAMUR_E1091) | defineTask has no object literal |  |
| [HAMUR_E1092](/errors/HAMUR_E1092) | The options of defineTask are spread |  |
| [HAMUR_E1093](/errors/HAMUR_E1093) | A task description is not a string literal |  |
| [HAMUR_E1094](/errors/HAMUR_E1094) | A task name segment holds invalid characters |  |
| [HAMUR_E1095](/errors/HAMUR_E1095) | Two tasks have one name |  |
| [HAMUR_E1096](/errors/HAMUR_E1096) | addTask names a file that does not exist |  |
| [HAMUR_E1097](/errors/HAMUR_E1097) | scheduledTasks is not an object |  |
| [HAMUR_E1098](/errors/HAMUR_E1098) | scheduledTasks or tasks.runOnStart is invalid |  |
| [HAMUR_E1099](/errors/HAMUR_E1099) | A route middleware has a .server suffix | retired |
| [HAMUR_E1100](/errors/HAMUR_E1100) | Two route middleware have one name | retired |
| [HAMUR_E1101](/errors/HAMUR_E1101) | A middleware alias is the name of another middleware | retired |
| [HAMUR_E1102](/errors/HAMUR_E1102) | Two server-only components have one name |  |
| [HAMUR_E1103](/errors/HAMUR_E1103) | Two components have one name |  |
| [HAMUR_E1104](/errors/HAMUR_E1104) | A server island is used without islands |  |
| [HAMUR_E1105](/errors/HAMUR_E1105) | A server island name is too long |  |
| [HAMUR_E1106](/errors/HAMUR_E1106) | Two server islands have one name |  |
| [HAMUR_E1107](/errors/HAMUR_E1107) | An island path holds invalid characters |  |
| [HAMUR_E1108](/errors/HAMUR_E1108) | Two islands have one name |  |
| [HAMUR_E1109](/errors/HAMUR_E1109) | A param matcher name is invalid |  |
| [HAMUR_E1110](/errors/HAMUR_E1110) | Two param matchers have one name |  |
| [HAMUR_E1111](/errors/HAMUR_E1111) | A param matcher file exports no match |  |
| [HAMUR_E1112](/errors/HAMUR_E1112) | A document name is invalid |  |
| [HAMUR_E1113](/errors/HAMUR_E1113) | A document template lacks its head or body marker |  |
| [HAMUR_E1114](/errors/HAMUR_E1114) | A Markdown page's frontmatter meta is not a mapping |  |
| [HAMUR_E1115](/errors/HAMUR_E1115) | A Markdown page sets its title or description twice |  |
| [HAMUR_E1116](/errors/HAMUR_E1116) | Markdown pages need an adapter with markdownComponent |  |
| [HAMUR_E1117](/errors/HAMUR_E1117) | A folder config has a default export |  |
| [HAMUR_E1118](/errors/HAMUR_E1118) | A folder config exports no meta |  |
| [HAMUR_E1119](/errors/HAMUR_E1119) | A folder config sets a per-page meta key |  |
| [HAMUR_E1120](/errors/HAMUR_E1120) | A page tool has the name of an app tool |  |
| [HAMUR_E1121](/errors/HAMUR_E1121) | Two page tools have one name |  |
| [HAMUR_E1122](/errors/HAMUR_E1122) | Two forms on one route have one tool name |  |
| [HAMUR_E1123](/errors/HAMUR_E1123) | A server route pattern is invalid |  |
| [HAMUR_E1124](/errors/HAMUR_E1124) | Two server routes differ only in param names |  |
| [HAMUR_E1125](/errors/HAMUR_E1125) | Two server routes have one path and method |  |
| [HAMUR_E1126](/errors/HAMUR_E1126) | A server-only page needs an adapter that renders server-only components |  |
| [HAMUR_E1127](/errors/HAMUR_E1127) | An island page is set without islands |  |
| [HAMUR_E1128](/errors/HAMUR_E1128) | An island page needs an adapter that renders islands |  |
| [HAMUR_E1129](/errors/HAMUR_E1129) | app/routes.ts returns a malformed route record |  |
| [HAMUR_E1130](/errors/HAMUR_E1130) | app/routes.ts fails to load |  |
| [HAMUR_E1131](/errors/HAMUR_E1131) | app/routes.ts default-exports no function |  |
| [HAMUR_E1132](/errors/HAMUR_E1132) | app/routes.ts returns no array |  |
| [HAMUR_E1133](/errors/HAMUR_E1133) | A route record renders a file that does not exist |  |
| [HAMUR_E1134](/errors/HAMUR_E1134) | A Markdown element is not a component name |  |
| [HAMUR_E1135](/errors/HAMUR_E1135) | An app/env.ts flag is not true or false |  |
| [HAMUR_E1136](/errors/HAMUR_E1136) | app/env.ts does not default-export defineEnv with an object literal |  |
| [HAMUR_E1137](/errors/HAMUR_E1137) | An app/env.ts entry is not an object literal |  |
| [HAMUR_E1138](/errors/HAMUR_E1138) | An app/env.ts variable name is invalid |  |
| [HAMUR_E1139](/errors/HAMUR_E1139) | An app/env.ts variable name starts with HAMUR_ |  |
| [HAMUR_E1140](/errors/HAMUR_E1140) | app/env.ts declares NODE_ENV |  |
| [HAMUR_E1141](/errors/HAMUR_E1141) | app/env.ts declares a variable twice |  |
| [HAMUR_E1142](/errors/HAMUR_E1142) | A static app/env.ts variable is not public |  |
| [HAMUR_E1143](/errors/HAMUR_E1143) | A static app/env.ts variable has a name the build sets |  |
| [HAMUR_E1144](/errors/HAMUR_E1144) | app/env.ts fails to load |  |
| [HAMUR_E1145](/errors/HAMUR_E1145) | Public runtime config expands a private variable | retired |
| [HAMUR_E1146](/errors/HAMUR_E1146) | A static app/env.ts value is not JSON-serializable |  |
| [HAMUR_E1147](/errors/HAMUR_E1147) | A door export is not defined with its define call |  |
| [HAMUR_E1148](/errors/HAMUR_E1148) | A door re-exports from a package |  |
| [HAMUR_E1149](/errors/HAMUR_E1149) | A door imports a file that does not exist |  |
| [HAMUR_E1150](/errors/HAMUR_E1150) | A door re-exports from an unknown layer or module |  |
| [HAMUR_E1151](/errors/HAMUR_E1151) | A door re-exports a name the other door lacks |  |
| [HAMUR_E1152](/errors/HAMUR_E1152) | A door re-exports a default export |  |
| [HAMUR_E1153](/errors/HAMUR_E1153) | A door re-exports a name the file lacks |  |
| [HAMUR_E1154](/errors/HAMUR_E1154) | A door re-exports a namespace |  |
| [HAMUR_E1155](/errors/HAMUR_E1155) | A door re-exports one name from two places |  |
| [HAMUR_E1156](/errors/HAMUR_E1156) | A server entry default-exports no defineServer |  |
| [HAMUR_E1157](/errors/HAMUR_E1157) | A server entry holds code besides imports and defineServer |  |
| [HAMUR_E1158](/errors/HAMUR_E1158) | defineServer exports is not an object literal of imported names |  |
| [HAMUR_E1159](/errors/HAMUR_E1159) | A defineServer export collides with an entry export |  |
| [HAMUR_E1160](/errors/HAMUR_E1160) | A server function's route is not a string literal |  |
| [HAMUR_E1161](/errors/HAMUR_E1161) | A server function's route is invalid |  |
| [HAMUR_E1162](/errors/HAMUR_E1162) | defineServer has no object literal |  |
| [HAMUR_E1163](/errors/HAMUR_E1163) | The options of defineServer are spread |  |
| [HAMUR_E1164](/errors/HAMUR_E1164) | defineServer has an unknown option |  |
| [HAMUR_E1165](/errors/HAMUR_E1165) | A defineServer list is not an array literal |  |
| [HAMUR_E1166](/errors/HAMUR_E1166) | A handler middleware is not an imported name |  |
| [HAMUR_E1167](/errors/HAMUR_E1167) | A door defines a function in place |  |
| [HAMUR_E1168](/errors/HAMUR_E1168) | Two layers have one name |  |
| [HAMUR_E1169](/errors/HAMUR_E1169) | A layer and a module have one name |  |
| [HAMUR_E1170](/errors/HAMUR_E1170) | A server function file is not written as the build reads it |  |
| [HAMUR_E1171](/errors/HAMUR_E1171) | A server function's mcp key is used without experimental.mcp |  |
| [HAMUR_E1172](/errors/HAMUR_E1172) | A server function's mcp literal is not written as the build reads it |  |
| [HAMUR_E1173](/errors/HAMUR_E1173) | A middleware is declared in a handler file |  |
| [HAMUR_E1174](/errors/HAMUR_E1174) | Two server functions have one id |  |
| [HAMUR_E1175](/errors/HAMUR_E1175) | Two doors export one name in defineServer exports |  |
| [HAMUR_E1176](/errors/HAMUR_E1176) | A dev server handler default-exports no function |  |
| [HAMUR_E1177](/errors/HAMUR_E1177) | A file imports a name its door does not export |  |
| [HAMUR_E1178](/errors/HAMUR_E1178) | A bundle fails to build |  |
| [HAMUR_E1179](/errors/HAMUR_E1179) | Client code reads process.env |  |
| [HAMUR_E1180](/errors/HAMUR_E1180) | The app's wrangler config does not parse |  |
| [HAMUR_E1181](/errors/HAMUR_E1181) | The app's wrangler config is not an object or table |  |
| [HAMUR_E1182](/errors/HAMUR_E1182) | cloudflare.env names no env of the app's wrangler config |  |
| [HAMUR_W1183](/errors/HAMUR_W1183) | An installed package's peer range is not met |  |
| [HAMUR_W1184](/errors/HAMUR_W1184) | An @hamur package is out of step with hamur |  |
| [HAMUR_W1185](/errors/HAMUR_W1185) | A dotfile in public/ is not published |  |
| [HAMUR_W1186](/errors/HAMUR_W1186) | A server function export has no endpoint |  |
| [HAMUR_W1187](/errors/HAMUR_W1187) | Server assets come close to the Workers size limit |  |
| [HAMUR_W1188](/errors/HAMUR_W1188) | build.extractAsyncDataHandlers is set on a preset other than static |  |
| [HAMUR_W1189](/errors/HAMUR_W1189) | The app has no pages |  |
| [HAMUR_W1190](/errors/HAMUR_W1190) | A page names a layout that is not in app/layouts |  |
| [HAMUR_W1191](/errors/HAMUR_W1191) | A page names a document that is not in app/documents |  |
| [HAMUR_W1192](/errors/HAMUR_W1192) | server/graphql has .graphql files while server.graphql is off |  |
| [HAMUR_W1193](/errors/HAMUR_W1193) | A client plugin never runs because the app ships no client |  |
| [HAMUR_W1194](/errors/HAMUR_W1194) | A server route and a page share a path |  |
| [HAMUR_W1195](/errors/HAMUR_W1195) | A definition's route is not exported by its door |  |
| [HAMUR_W1196](/errors/HAMUR_W1196) | A server function has meta but no route |  |
| [HAMUR_W1197](/errors/HAMUR_W1197) | A HAMUR_PUBLIC_ variable is both inlined and read at run time | retired |
| [HAMUR_W1198](/errors/HAMUR_W1198) | build.serverBundles names no page |  |
| [HAMUR_W1199](/errors/HAMUR_W1199) | Prerendered paths render on demand for a tenant host |  |
| [HAMUR_W1200](/errors/HAMUR_W1200) | The output of --routes is not for deployment |  |
| [HAMUR_W1201](/errors/HAMUR_W1201) | The link checker finds broken links |  |
| [HAMUR_W1202](/errors/HAMUR_W1202) | A client chunk is larger than build.chunkSizeWarningLimit |  |
| [HAMUR_W1203](/errors/HAMUR_W1203) | A form toolname has the name of a WebMCP tool |  |
| [HAMUR_W1204](/errors/HAMUR_W1204) | prerender.errorPages is set on a preset other than static |  |
| [HAMUR_W1205](/errors/HAMUR_W1205) | A route rule's ensureStatic has no effect |  |
| [HAMUR_W1206](/errors/HAMUR_W1206) | A route marked for prerender gets no path |  |
| [HAMUR_W1207](/errors/HAMUR_W1207) | Two routes produce one prerendered path |  |
| [HAMUR_W1208](/errors/HAMUR_W1208) | A server function that is not GET runs while prerendering |  |
| [HAMUR_W1209](/errors/HAMUR_W1209) | The prerender skips a server function call that answers an error |  |
| [HAMUR_W1210](/errors/HAMUR_W1210) | The prerender skips a path that route middleware redirects |  |
| [HAMUR_W1211](/errors/HAMUR_W1211) | A page sets a cookie while prerendering |  |
| [HAMUR_W1212](/errors/HAMUR_W1212) | server.csp.reportOnly does not reach prerendered pages |  |
| [HAMUR_W1213](/errors/HAMUR_W1213) | The prerender fails for some routes |  |
| [HAMUR_W1214](/errors/HAMUR_W1214) | prerender.errorPages lists a status that is not an error |  |
| [HAMUR_W1215](/errors/HAMUR_W1215) | A prerendered link names an id the target page lacks |  |
| [HAMUR_W1216](/errors/HAMUR_W1216) | A useAsyncData handler is not extracted |  |
| [HAMUR_W1217](/errors/HAMUR_W1217) | A new URL(…, import.meta.url) is left as written |  |
| [HAMUR_W1218](/errors/HAMUR_W1218) | An import() with a computed specifier is not bundled |  |
| [HAMUR_W1219](/errors/HAMUR_W1219) | An OpenAPI document of typescript.openapi is not fetched yet |  |
| [HAMUR_W1220](/errors/HAMUR_W1220) | An OpenAPI schema keyword is typed as unknown |  |
| [HAMUR_W1221](/errors/HAMUR_W1221) | og:image needs site.url for an absolute URL |  |
| [HAMUR_W1222](/errors/HAMUR_W1222) | A metadata image is over the size limit of its kind |  |
| [HAMUR_W1223](/errors/HAMUR_W1223) | A Markdown page names a component that app/components/content does not have |  |
| [HAMUR_W1224](/errors/HAMUR_W1224) | A bundled package has no license file |  |
| [HAMUR_W1225](/errors/HAMUR_W1225) | A traced external is not found in node_modules |  |
| [HAMUR_W1226](/errors/HAMUR_W1226) | A traced external exists in two versions |  |
| [HAMUR_W1227](/errors/HAMUR_W1227) | A layout is never used |  |
| [HAMUR_W1228](/errors/HAMUR_W1228) | The dev server refuses a host that devServer.allowedHosts does not list |  |
| [HAMUR_W1229](/errors/HAMUR_W1229) | Cloudflare bindings are not available in dev |  |
| [HAMUR_W1230](/errors/HAMUR_W1230) | A binding of the wrangler config is not in event.runtime.env in dev |  |
| [HAMUR_W1231](/errors/HAMUR_W1231) | The dev certificate leaves out a host that is not a valid host name |  |
| [HAMUR_W1232](/errors/HAMUR_W1232) | A module's WebMCP tool is shadowed by another tool of the same name |  |
| [HAMUR_W1233](/errors/HAMUR_W1233) | A routeRules entry overrides a page's meta.rules |  |
| [HAMUR_W1234](/errors/HAMUR_W1234) | A module needs a version of another module that is not installed | retired |
| [HAMUR_W1235](/errors/HAMUR_W1235) | A module needs a version of hamur that is not installed |  |
| [HAMUR_W1236](/errors/HAMUR_W1236) | A module's setup is slow |  |
| [HAMUR_W1237](/errors/HAMUR_W1237) | The wrangler config binds a kind Hamur does not type |  |
| [HAMUR_W1238](/errors/HAMUR_W1238) | A parent route renders no Outlet |  |
| [HAMUR_W1239](/errors/HAMUR_W1239) | A read, middleware, plugin or async data call is still running |  |
| [HAMUR_W1240](/errors/HAMUR_W1240) | A navigation to an instant page blocks |  |
| [HAMUR_W1241](/errors/HAMUR_W1241) | A page has a hydration mismatch |  |
| [HAMUR_W1242](/errors/HAMUR_W1242) | A load file has an export Hamur does not read | retired |
| [HAMUR_W1243](/errors/HAMUR_W1243) | The mode makes every page noindex |  |
| [HAMUR_E1244](/errors/HAMUR_E1244) | An env reference names an entry it may not read |  |
| [HAMUR_E1245](/errors/HAMUR_E1245) | An app/app.config file is in the app |  |
| [HAMUR_E1246](/errors/HAMUR_E1246) | A route middleware file name says global, a side or an order |  |
| [HAMUR_E1247](/errors/HAMUR_E1247) | An app plugin file name starts with a number |  |
| [HAMUR_E1248](/errors/HAMUR_E1248) | server/events.ts does not default-export defineAppEvents |  |
| [HAMUR_E1249](/errors/HAMUR_E1249) | App event names are not written out |  |
| [HAMUR_E1250](/errors/HAMUR_E1250) | An app event name is invalid |  |
| [HAMUR_E1251](/errors/HAMUR_E1251) | A listener names an event that does not exist |  |
| [HAMUR_E1252](/errors/HAMUR_E1252) | A listener's on or queue is not a literal |  |
| [HAMUR_E1253](/errors/HAMUR_E1253) | A listener file does not default-export defineListener |  |
| [HAMUR_E1254](/errors/HAMUR_E1254) | A task name starts with hamur: |  |
| [HAMUR_E1255](/errors/HAMUR_E1255) | A Cedar policy or schema file does not parse |  |
| [HAMUR_E1256](/errors/HAMUR_E1256) | The authorization schema is invalid |  |
| [HAMUR_E1257](/errors/HAMUR_E1257) | A Cedar policy does not validate against the authorization schema |  |
| [HAMUR_E1258](/errors/HAMUR_E1258) | Cedar policies without an authorization schema |  |
| [HAMUR_E1259](/errors/HAMUR_E1259) | A Cedar policy id is used twice |  |
| [HAMUR_E1260](/errors/HAMUR_E1260) | server/policies/entities.ts does not default-export defineEntities |  |
| [HAMUR_E1261](/errors/HAMUR_E1261) | An entity source names an entity type that does not exist |  |
| [HAMUR_E1262](/errors/HAMUR_E1262) | An entity type has no source |  |
| [HAMUR_E1263](/errors/HAMUR_E1263) | Cedar policies without entities.ts |  |
| [HAMUR_E1264](/errors/HAMUR_E1264) | A policy of an authorizedWhere call has no SQL form |  |
| [HAMUR_E1265](/errors/HAMUR_E1265) | An MDX page with an adapter that cannot render it |  |
| [HAMUR_E1266](/errors/HAMUR_E1266) | An MDX page exports meta |  |
| [HAMUR_E1267](/errors/HAMUR_E1267) | A kit function is called outside a module |  |
| [HAMUR_E1268](/errors/HAMUR_E1268) | A kit function is called after the server routes were read |  |
| [HAMUR_E1269](/errors/HAMUR_E1269) | A kit function is called after the public files were written |  |
| [HAMUR_E1270](/errors/HAMUR_E1270) | A kit function is called after the config is frozen |  |
| [HAMUR_E1271](/errors/HAMUR_E1271) | A dev-only kit function is called outside hamur dev |  |
| [HAMUR_E1272](/errors/HAMUR_E1272) | A kit function is given a name of the wrong form |  |
| [HAMUR_E1273](/errors/HAMUR_E1273) | A kit function is given a name the core reserves |  |
| [HAMUR_E1274](/errors/HAMUR_E1274) | A kit name is registered twice |  |
| [HAMUR_E1275](/errors/HAMUR_E1275) | A kit function is given a path of the wrong kind |  |
| [HAMUR_E1276](/errors/HAMUR_E1276) | A kit function is given an entry that is neither an absolute path nor a package specifier |  |
| [HAMUR_E1277](/errors/HAMUR_E1277) | A kit entry cannot be resolved |  |
| [HAMUR_E1278](/errors/HAMUR_E1278) | A directory a kit function names does not exist |  |
| [HAMUR_E1279](/errors/HAMUR_E1279) | A kit function is given an option of the wrong type or value |  |
| [HAMUR_E1280](/errors/HAMUR_E1280) | addAdapter names a first-party adapter |  |
| [HAMUR_E1281](/errors/HAMUR_E1281) | addRouteMiddleware is given an entry it does not take |  |
| [HAMUR_E1282](/errors/HAMUR_E1282) | A setting that holds one value is set twice |  |
| [HAMUR_E1283](/errors/HAMUR_E1283) | A public file is emitted twice with different bytes |  |
| [HAMUR_E1284](/errors/HAMUR_E1284) | A public file comes from two sources |  |
| [HAMUR_E1285](/errors/HAMUR_E1285) | setGlobalHead is given a titleTemplate function |  |
| [HAMUR_E1286](/errors/HAMUR_E1286) | A route rule a module or a page sets is not valid |  |
| [HAMUR_E1287](/errors/HAMUR_E1287) | A route key holds an entry list that replaces another rule |  |
| [HAMUR_E1288](/errors/HAMUR_E1288) | A dev event has a bad name or data that is not JSON |  |
| [HAMUR_E1289](/errors/HAMUR_E1289) | A dev runtime config edit holds an unsafe key |  |
| [HAMUR_E1290](/errors/HAMUR_E1290) | A use entry is not a module |  |
| [HAMUR_E1291](/errors/HAMUR_E1291) | A module is exported by no file |  |
| [HAMUR_E1292](/errors/HAMUR_E1292) | A module needs a module that is not listed | retired |
| [HAMUR_E1293](/errors/HAMUR_E1293) | Uses form a cycle |  |
| [HAMUR_E1294](/errors/HAMUR_E1294) | A module does not support the app's framework or preset |  |
| [HAMUR_E1295](/errors/HAMUR_E1295) | A module's onInstall or onUpgrade fails |  |
| [HAMUR_E1296](/errors/HAMUR_E1296) | A module's options do not pass its schema |  |
| [HAMUR_E1297](/errors/HAMUR_E1297) | A log sink file does not default-export defineLogSink |  |
| [HAMUR_E1298](/errors/HAMUR_E1298) | A highlight language's tokens do not join to the code |  |
| [HAMUR_E1299](/errors/HAMUR_E1299) | addServer is called by a module without a name |  |
| [HAMUR_E1300](/errors/HAMUR_E1300) | Markdown nests too deep |  |
| [HAMUR_E1301](/errors/HAMUR_E1301) | A Markdown frontmatter is not valid YAML |  |
| [HAMUR_E1302](/errors/HAMUR_E1302) | An adapter cannot be found |  |
| [HAMUR_E1303](/errors/HAMUR_E1303) | An adapter has another contract than this Hamur |  |
| [HAMUR_E1304](/errors/HAMUR_E1304) | An adapter does not export what defineAdapter returns |  |
| [HAMUR_E1305](/errors/HAMUR_E1305) | An adapter is not the one the config selects |  |
| [HAMUR_E1306](/errors/HAMUR_E1306) | The packages an adapter needs are not installed |  |
| [HAMUR_E1307](/errors/HAMUR_E1307) | experimental.islandLibraries lists a library that cannot render islands |  |
| [HAMUR_E1308](/errors/HAMUR_E1308) | Two island libraries compile the same file extension | retired |
| [HAMUR_E1309](/errors/HAMUR_E1309) | The wrangler binding proxy cannot start |  |
| [HAMUR_E1310](/errors/HAMUR_E1310) | The dev certificate is being written by another process |  |
| [HAMUR_E1311](/errors/HAMUR_E1311) | A dev handler returned something that is not a response |  |
| [HAMUR_E1312](/errors/HAMUR_E1312) | The --qr code cannot be made |  |
| [HAMUR_E1313](/errors/HAMUR_E1313) | The inspector port is in use |  |
| [HAMUR_E1314](/errors/HAMUR_E1314) | createDevMiddleware did not start under the generated config |  |
| [HAMUR_E1315](/errors/HAMUR_E1315) | devServer.https is not a certificate setting |  |
| [HAMUR_E1316](/errors/HAMUR_E1316) | A dev event cannot be sent to the page |  |
| [HAMUR_E1317](/errors/HAMUR_E1317) | A page's frontmatter cannot be read |  |
| [HAMUR_E1318](/errors/HAMUR_E1318) | The markdown:highlight hook returned a value Hamur cannot place |  |
| [HAMUR_E1319](/errors/HAMUR_E1319) | markdown.highlight.theme is not a theme |  |
| [HAMUR_E1320](/errors/HAMUR_E1320) | parseMarkdown runs where Bun's Markdown parser is missing |  |
| [HAMUR_E1321](/errors/HAMUR_E1321) | A Markdown plugin left a node the Markdown AST has no form for |  |
| [HAMUR_E1322](/errors/HAMUR_E1322) | A component in a Markdown page is written wrongly |  |
| [HAMUR_E1323](/errors/HAMUR_E1323) | The props of a component in a Markdown page are not a mapping |  |
| [HAMUR_E1324](/errors/HAMUR_E1324) | A code fence's line list is not numbers and ranges |  |
| [HAMUR_E1325](/errors/HAMUR_E1325) | A server file's method is not an HTTP method |  |
| [HAMUR_E1326](/errors/HAMUR_E1326) | A server file's route is not a route |  |
| [HAMUR_E1327](/errors/HAMUR_E1327) | A hamur/test function runs before the test app is ready |  |
| [HAMUR_E1328](/errors/HAMUR_E1328) | setup is called twice in one test file |  |
| [HAMUR_E1329](/errors/HAMUR_E1329) | A test app function does not fit the server mode |  |
| [HAMUR_E1330](/errors/HAMUR_E1330) | A hamur/test function needs bun test |  |
| [HAMUR_E1331](/errors/HAMUR_E1331) | vitest runs hamur/test without globals |  |
| [HAMUR_E1332](/errors/HAMUR_E1332) | A browser backend cannot be used |  |
| [HAMUR_E1333](/errors/HAMUR_E1333) | No browser is installed for the browser tests |  |
| [HAMUR_E1334](/errors/HAMUR_E1334) | The browser did not start |  |
| [HAMUR_E1335](/errors/HAMUR_E1335) | A step in the browser failed or timed out |  |
| [HAMUR_E1336](/errors/HAMUR_E1336) | A page is used after it was closed |  |
| [HAMUR_E1337](/errors/HAMUR_E1337) | A setup option of hamur/test is not valid |  |
| [HAMUR_E1338](/errors/HAMUR_E1338) | The preset cannot serve the test app |  |
| [HAMUR_E1339](/errors/HAMUR_E1339) | The test app's process failed |  |
| [HAMUR_E1340](/errors/HAMUR_E1340) | An argument of registerEndpoint, mockEvent or callHandler is not valid |  |
| [HAMUR_E1341](/errors/HAMUR_E1341) | A component or route path does not resolve |  |
| [HAMUR_E1342](/errors/HAMUR_E1342) | A test route does not start with a slash |  |
| [HAMUR_E1343](/errors/HAMUR_E1343) | A route stub is not valid |  |
| [HAMUR_E1344](/errors/HAMUR_E1344) | A render helper is called with something it cannot render |  |
| [HAMUR_E1345](/errors/HAMUR_E1345) | The test preload serves another app |  |
| [HAMUR_E1346](/errors/HAMUR_E1346) | A module fixture cannot be built |  |
| [HAMUR_E1347](/errors/HAMUR_E1347) | The fake clock cannot be used here |  |
| [HAMUR_E1348](/errors/HAMUR_E1348) | A Markdown page holds a character Hamur reserves |  |
| [HAMUR_E1349](/errors/HAMUR_E1349) | A CSS url() names no file of public/ |  |
| [HAMUR_E1350](/errors/HAMUR_E1350) | An adapter's renderImports() returned the wrong shape |  |
| [HAMUR_E1351](/errors/HAMUR_E1351) | An adapter's renderImports() names a module the client build does not have |  |
| [HAMUR_E1352](/errors/HAMUR_E1352) | A folder of app/islands/ is named after a library the app does not list |  |
| [HAMUR_E1353](/errors/HAMUR_E1353) | A library folder holds a file its library does not compile |  |
| [HAMUR_E1354](/errors/HAMUR_E1354) | A file imports a module of a library folder that is not an island |  |
| [HAMUR_E1355](/errors/HAMUR_E1355) | An island of another library is imported by a relative path or with an extension |  |
| [HAMUR_E1356](/errors/HAMUR_E1356) | A file of a library folder imports an app file of another library |  |
| [HAMUR_E1357](/errors/HAMUR_E1357) | A package's JSX file could belong to two libraries |  |
| [HAMUR_W1358](/errors/HAMUR_W1358) | The root tsconfig.json does not reference an island library's project |  |
| [HAMUR_W1359](/errors/HAMUR_W1359) | A stream rule matches a page that holds a foreign island |  |
| [HAMUR_W1360](/errors/HAMUR_W1360) | A query returns a row other than the one it names |  |
| [HAMUR_E1361](/errors/HAMUR_E1361) | A query key entries may list is also a param of the page |  |
| [HAMUR_E1362](/errors/HAMUR_E1362) | A module declares a route rule key Hamur owns |  |
| [HAMUR_E1363](/errors/HAMUR_E1363) | Two modules declare the same route rule key |  |
| [HAMUR_E1364](/errors/HAMUR_E1364) | A module's route rule key is not a camelCase name |  |
| [HAMUR_E1365](/errors/HAMUR_E1365) | A row of a module's routeRuleKeys is not an object |  |
| [HAMUR_E1366](/errors/HAMUR_E1366) | A service worker is built but no page registers it |  |
| [HAMUR_E1367](/errors/HAMUR_E1367) | addAppPlugin is given islands for a plugin that runs only on the server |  |
| [HAMUR_E1368](/errors/HAMUR_E1368) | An import names a file the build replaces without its full path |  |
| [HAMUR_E1369](/errors/HAMUR_E1369) | Code outside Hamur imports an internal entry |  |
| [HAMUR_E1370](/errors/HAMUR_E1370) | An import is refused by an importProtection list |  |
| [HAMUR_E1371](/errors/HAMUR_E1371) | Server code is imported from client code, or the reverse |  |
| [HAMUR_E1372](/errors/HAMUR_E1372) | Client code imports the private env module |  |
| [HAMUR_E1373](/errors/HAMUR_E1373) | A client-only component exports more than its default |  |
| [HAMUR_E1374](/errors/HAMUR_E1374) | The service worker module is imported outside the service worker |  |
| [HAMUR_E1375](/errors/HAMUR_E1375) | Client code imports a server template |  |
| [HAMUR_E1376](/errors/HAMUR_E1376) | #server is imported and the door file is missing |  |
| [HAMUR_E1377](/errors/HAMUR_E1377) | A #server/ specifier names no door |  |
| [HAMUR_E1378](/errors/HAMUR_E1378) | A middleware file client code imports holds server code |  |
| [HAMUR_E1379](/errors/HAMUR_E1379) | public and app both hold a favicon |  |
| [HAMUR_E1380](/errors/HAMUR_E1380) | public and app both define the web manifest |  |
| [HAMUR_E1381](/errors/HAMUR_E1381) | The app holds the version file Hamur writes |  |
| [HAMUR_E1382](/errors/HAMUR_E1382) | serviceWorker.generate and app/sw.ts both define the service worker |  |
| [HAMUR_E1383](/errors/HAMUR_E1383) | public/sw.js and another service worker both define the service worker |  |
| [HAMUR_E1384](/errors/HAMUR_E1384) | The service worker imports a module it may not |  |
| [HAMUR_E1385](/errors/HAMUR_E1385) | The service worker loads code with import() |  |
| [HAMUR_E1386](/errors/HAMUR_E1386) | SOURCE_DATE_EPOCH is not a valid time |  |
| [HAMUR_E1387](/errors/HAMUR_E1387) | feature() is called with something other than a string literal |  |
| [HAMUR_E1388](/errors/HAMUR_E1388) | A CSS import starts with ~ |  |
| [HAMUR_E1389](/errors/HAMUR_E1389) | Two files define one transport |  |
| [HAMUR_E1390](/errors/HAMUR_E1390) | A storage driver cannot be found |  |
| [HAMUR_E1391](/errors/HAMUR_E1391) | A storage driver names both a built-in driver and a package |  |
| [HAMUR_E1392](/errors/HAMUR_E1392) | A chain check returned a result |  |
| [HAMUR_E1393](/errors/HAMUR_E1393) | A transform returned no code |  |
| [HAMUR_E1394](/errors/HAMUR_E1394) | A transform returned a loader Bun does not have |  |
| [HAMUR_E1395](/errors/HAMUR_E1395) | A transform failed on a module |  |
| [HAMUR_E1396](/errors/HAMUR_E1396) | The version of a transform is not a function |  |
| [HAMUR_E1397](/errors/HAMUR_E1397) | A prerender entries function throws |  |
| [HAMUR_E1398](/errors/HAMUR_E1398) | A prerender entries function does not return an array of params |  |
| [HAMUR_E1399](/errors/HAMUR_E1399) | A prerender entry holds a key next to params |  |
| [HAMUR_E1400](/errors/HAMUR_E1400) | A prerender entry has a cacheKey that is not a string |  |
| [HAMUR_E1401](/errors/HAMUR_E1401) | A prerender entry lacks a param of the page |  |
| [HAMUR_E1402](/errors/HAMUR_E1402) | A prerender entry names a param the page does not have | retired |
| [HAMUR_E1403](/errors/HAMUR_E1403) | A prerender entry holds a param of the wrong type |  |
| [HAMUR_E1404](/errors/HAMUR_E1404) | A prerender entry holds a param its matcher refuses |  |
| [HAMUR_E1405](/errors/HAMUR_E1405) | A prerender entry holds a key that is neither a param nor a search key |  |
| [HAMUR_E1406](/errors/HAMUR_E1406) | A prerender entry holds a query value of the wrong type |  |
| [HAMUR_E1407](/errors/HAMUR_E1407) | A prerender entry lists a query whose file the browser would not look for |  |
| [HAMUR_E1408](/errors/HAMUR_E1408) | A prerender path holds the segment _search |  |
| [HAMUR_E1409](/errors/HAMUR_E1409) | A prerender query is too long for a file name |  |
| [HAMUR_E1410](/errors/HAMUR_E1410) | prerender.routes() throws |  |
| [HAMUR_E1411](/errors/HAMUR_E1411) | prerender.routes() does not return an array |  |
| [HAMUR_E1412](/errors/HAMUR_E1412) | prerender.routes() returns a path that does not start with / |  |
| [HAMUR_E1413](/errors/HAMUR_E1413) | A prerendered file would sit below a file |  |
| [HAMUR_E1414](/errors/HAMUR_E1414) | A prerendered file would sit above other files |  |
| [HAMUR_E1415](/errors/HAMUR_E1415) | A prerendered page has no payload script |  |
| [HAMUR_E1416](/errors/HAMUR_E1416) | prerender.cacheKey returns something other than a string |  |
| [HAMUR_E1417](/errors/HAMUR_E1417) | defineMiddleware is used without being called in client code |  |
| [HAMUR_E1418](/errors/HAMUR_E1418) | A module re-exports a helper of hamur/app |  |
| [HAMUR_E1419](/errors/HAMUR_E1419) | defineMiddleware in client code holds server code |  |
| [HAMUR_E1420](/errors/HAMUR_E1420) | A package module that defines function middleware holds other code |  |
| [HAMUR_E1421](/errors/HAMUR_E1421) | An import has a query and a type attribute |  |
| [HAMUR_E1422](/errors/HAMUR_E1422) | The adapter has no svgComponent |  |
| [HAMUR_E1423](/errors/HAMUR_E1423) | An import has a query Hamur does not know |  |
| [HAMUR_E1424](/errors/HAMUR_E1424) | A file is imported with two types in hamur dev |  |
| [HAMUR_E1425](/errors/HAMUR_E1425) | Bun.Image could not decode a file |  |
| [HAMUR_E1426](/errors/HAMUR_E1426) | A stylesheet needs the css module |  |
| [HAMUR_E1427](/errors/HAMUR_E1427) | A file has no loader |  |
| [HAMUR_E1428](/errors/HAMUR_E1428) | The client bundle imports a sqlite database |  |
| [HAMUR_E1429](/errors/HAMUR_E1429) | composes is used outside a single-class rule |  |
| [HAMUR_E1430](/errors/HAMUR_E1430) | composes from names a package or absolute path |  |
| [HAMUR_E1431](/errors/HAMUR_E1431) | MDX is imported and the compiler is missing |  |
| [HAMUR_E1432](/errors/HAMUR_E1432) | A highlight language is not a tokenizer language |  |
| [HAMUR_E1433](/errors/HAMUR_E1433) | A Markdown page names an image that does not exist |  |
| [HAMUR_E1434](/errors/HAMUR_E1434) | The reroute file exports load |  |
| [HAMUR_E1435](/errors/HAMUR_E1435) | The reroute file exports neither input nor output |  |
| [HAMUR_E1436](/errors/HAMUR_E1436) | The link checker found broken links |  |
| [HAMUR_E1437](/errors/HAMUR_E1437) | An insights file is not JSON |  |
| [HAMUR_E1438](/errors/HAMUR_E1438) | An insights file holds no list of reports |  |
| [HAMUR_E1439](/errors/HAMUR_E1439) | build.clientBundle cannot bundle a worker URL |  |
| [HAMUR_E1440](/errors/HAMUR_E1440) | build.clientBundle cannot build islands |  |
| [HAMUR_E1441](/errors/HAMUR_E1441) | The client entry imports CSS |  |
| [HAMUR_E1442](/errors/HAMUR_E1442) | A build:client:config hook sets modulePreload |  |
| [HAMUR_E1443](/errors/HAMUR_E1443) | A virtual module id lacks the prefix |  |
| [HAMUR_E1444](/errors/HAMUR_E1444) | A virtual module id has an empty or dot segment |  |
| [HAMUR_E1445](/errors/HAMUR_E1445) | hamur package finds no valid package.json |  |
| [HAMUR_E1446](/errors/HAMUR_E1446) | The typescript package has no tsc binary |  |
| [HAMUR_E1447](/errors/HAMUR_E1447) | hamur package finds no src/lib folder |  |
| [HAMUR_E1448](/errors/HAMUR_E1448) | hamur package finds no files in src/lib |  |
| [HAMUR_E1449](/errors/HAMUR_E1449) | A library the package ships is not a peer dependency |  |
| [HAMUR_E1450](/errors/HAMUR_E1450) | A WebAssembly module imports something that does not resolve |  |
| [HAMUR_E1451](/errors/HAMUR_E1451) | A WebAssembly file is imported as a default |  |
| [HAMUR_E1452](/errors/HAMUR_E1452) | A worker is created as a classic worker |  |
| [HAMUR_E1453](/errors/HAMUR_E1453) | A worker imports CSS |  |
| [HAMUR_E1454](/errors/HAMUR_E1454) | Workers create each other in a cycle |  |
| [HAMUR_E1455](/errors/HAMUR_E1455) | A file is not a PNG |  |
| [HAMUR_E1456](/errors/HAMUR_E1456) | A file is not a JPEG |  |
| [HAMUR_E1457](/errors/HAMUR_E1457) | A file is not an ICO |  |
| [HAMUR_E1458](/errors/HAMUR_E1458) | A file is not an SVG |  |
| [HAMUR_E1459](/errors/HAMUR_E1459) | A file is not a GIF |  |
| [HAMUR_E1460](/errors/HAMUR_E1460) | A file is not a WebP |  |
| [HAMUR_E1461](/errors/HAMUR_E1461) | A file is not an AVIF |  |
| [HAMUR_E1462](/errors/HAMUR_E1462) | An SVG has no size |  |
| [HAMUR_E1463](/errors/HAMUR_E1463) | No size reader exists for an image type |  |
| [HAMUR_E1464](/errors/HAMUR_E1464) | --openapi is not name=source@baseURL |  |
| [HAMUR_E1465](/errors/HAMUR_E1465) | A typescript.openapi name is not a lower-case name |  |
| [HAMUR_E1466](/errors/HAMUR_E1466) | An OpenAPI document is not valid JSON or YAML |  |
| [HAMUR_E1467](/errors/HAMUR_E1467) | An OpenAPI document cannot be fetched |  |
| [HAMUR_E1468](/errors/HAMUR_E1468) | An OpenAPI document answers with an error |  |
| [HAMUR_E1469](/errors/HAMUR_E1469) | An OpenAPI file does not exist |  |
| [HAMUR_E1470](/errors/HAMUR_E1470) | An OpenAPI document has an unsupported version |  |
| [HAMUR_E1471](/errors/HAMUR_E1471) | An OpenAPI document has a remote $ref |  |
| [HAMUR_E1472](/errors/HAMUR_E1472) | An OpenAPI document is not an object |  |
| [HAMUR_E1473](/errors/HAMUR_E1473) | The listing of a function's inputs fails during the prerender |  |
| [HAMUR_E1474](/errors/HAMUR_E1474) | build.clientBundle "inline" leaves files no document inlines |  |
| [HAMUR_E1475](/errors/HAMUR_E1475) | An SVG file has an unterminated construct |  |
| [HAMUR_E1476](/errors/HAMUR_E1476) | An SVG file is nested too deep |  |
| [HAMUR_E1477](/errors/HAMUR_E1477) | An island page or a server-only page loads a stylesheet the client build cannot import |  |
| [HAMUR_W1478](/errors/HAMUR_W1478) | A plugin answers an import of an island page or a server-only page with an empty module |  |
| [HAMUR_E1479](/errors/HAMUR_E1479) | A ?script import names no JavaScript or TypeScript module |  |
| [HAMUR_E1480](/errors/HAMUR_E1480) | A page script imports a module it cannot hold |  |
| [HAMUR_E1481](/errors/HAMUR_E1481) | app.hydrate needs an adapter that renders islands |  |
| [HAMUR_E1482](/errors/HAMUR_E1482) | A page that inherits island hydration has ssr off |  |
| [HAMUR_E1483](/errors/HAMUR_E1483) | A slot page sets meta.hydrate |  |
| [HAMUR_W1484](/errors/HAMUR_W1484) | An island page exports tools |  |
| [HAMUR_E1485](/errors/HAMUR_E1485) | installModule is given a module, not a use of one |  |
| [HAMUR_E1486](/errors/HAMUR_E1486) | Two optional params stand before other segments |  |
| [HAMUR_E1487](/errors/HAMUR_E1487) | meta.parents names no parent of the page |  |
| [HAMUR_E1488](/errors/HAMUR_E1488) | A second tenant source is added |  |
| [HAMUR_E1489](/errors/HAMUR_E1489) | addAppEvents names a file that does not exist |  |
| [HAMUR_E1490](/errors/HAMUR_E1490) | A module's app event is declared again |  |
| [HAMUR_E1491](/errors/HAMUR_E1491) | A policy file holds what belongs to another owner |  |
| [HAMUR_W1492](/errors/HAMUR_W1492) | A directory of addWatchDir does not exist |  |
| [HAMUR_W1493](/errors/HAMUR_W1493) | A folder cannot be watched |  |
| [HAMUR_W1494](/errors/HAMUR_W1494) | A shell goes out without a meta key that is not a literal |  |
| [HAMUR_W1495](/errors/HAMUR_W1495) | meta.ssr does not turn server rendering on |  |
| [HAMUR_E1496](/errors/HAMUR_E1496) | The markdown:highlight hook returned a pre without one code child |  |
| [HAMUR_W1497](/errors/HAMUR_W1497) | A serviceWorker.exclude glob leaves nothing out |  |
| [HAMUR_E1498](/errors/HAMUR_E1498) | The build cannot read a page's reads |  |
| [HAMUR_E1499](/errors/HAMUR_E1499) | The input of a read is not a literal |  |
| [HAMUR_E1500](/errors/HAMUR_E1500) | A read takes a param the page's path does not have |  |
| [HAMUR_E1501](/errors/HAMUR_E1501) | A read of a layout takes a param a page does not have |  |
| [HAMUR_E1502](/errors/HAMUR_E1502) | A read calls a handler that is not a GET |  |
| [HAMUR_E1503](/errors/HAMUR_E1503) | A read calls a live handler |  |
| [HAMUR_E1504](/errors/HAMUR_E1504) | A read calls a handler on a site without a server |  |
| [HAMUR_E1505](/errors/HAMUR_E1505) | readsWait of a route middleware is not a literal |  |
| [HAMUR_E1506](/errors/HAMUR_E1506) | The build cannot use the entries of a page |  |
| [HAMUR_E1507](/errors/HAMUR_E1507) | A page or a layout has a load file |  |
| [HAMUR_W1508](/errors/HAMUR_W1508) | A stylesheet holds a Tailwind directive nothing compiled |  |
| [HAMUR_W1509](/errors/HAMUR_W1509) | A file of public/ hides a page |  |
| [HAMUR_E1510](/errors/HAMUR_E1510) | Two package sources share an output |  |

## Server (2001 – 2999)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E2001](/errors/HAMUR_E2001) | A preset breaks the preset contract |  |
| [HAMUR_E2002](/errors/HAMUR_E2002) | A preset module fails to load |  |
| [HAMUR_E2003](/errors/HAMUR_E2003) | A custom preset has the name of a built-in preset |  |
| [HAMUR_E2004](/errors/HAMUR_E2004) | Environment variables fail app/env.ts validation |  |
| [HAMUR_W2005](/errors/HAMUR_W2005) | A CORS origin pattern with credentials also matches http origins |  |
| [HAMUR_W2006](/errors/HAMUR_W2006) | A runtimeConfig value names an environment variable that is not set | retired |
| [HAMUR_W2007](/errors/HAMUR_W2007) | HAMUR_LOG_LEVEL or HAMUR_LOG_FORMAT has an invalid value |  |
| [HAMUR_W2008](/errors/HAMUR_W2008) | The server makes an app key for this process |  |
| [HAMUR_W2009](/errors/HAMUR_W2009) | A set-cookie arrives after the response was sent |  |
| [HAMUR_W2010](/errors/HAMUR_W2010) | Several loaders prime one key | retired |
| [HAMUR_W2011](/errors/HAMUR_W2011) | The payload holds a private runtime config value |  |
| [HAMUR_W2012](/errors/HAMUR_W2012) | A signed cookie is read after the response started streaming |  |
| [HAMUR_W2013](/errors/HAMUR_W2013) | A status or header is set after the response headers are final |  |
| [HAMUR_W2014](/errors/HAMUR_W2014) | A parallel route slot has no page for the path and no default |  |
| [HAMUR_W2015](/errors/HAMUR_W2015) | A page's meta.ssr is looser than a parent's |  |
| [HAMUR_W2016](/errors/HAMUR_W2016) | A data-only page sits on a page without scripts |  |
| [HAMUR_W2017](/errors/HAMUR_W2017) | A partial name is used twice on one page |  |
| [HAMUR_W2018](/errors/HAMUR_W2018) | useAsyncData redirects after the response started streaming |  |
| [HAMUR_W2019](/errors/HAMUR_W2019) | Island pages do not hydrate under hamur dev | retired |
| [HAMUR_W2020](/errors/HAMUR_W2020) | A load with blocking = false redirects or sets the status | retired |
| [HAMUR_W2021](/errors/HAMUR_W2021) | A static page reads the request |  |
| [HAMUR_W2022](/errors/HAMUR_W2022) | A page has an inline script that the hash policy does not allow |  |
| [HAMUR_W2023](/errors/HAMUR_W2023) | defineServer fetch never calls a stage the app configures |  |
| [HAMUR_W2024](/errors/HAMUR_W2024) | Cache tags pass the platform's limit |  |
| [HAMUR_W2025](/errors/HAMUR_W2025) | A route rule's cache-control is ignored on a page with a CSP nonce |  |
| [HAMUR_W2026](/errors/HAMUR_W2026) | rateLimit sees a request without a client address |  |
| [HAMUR_W2027](/errors/HAMUR_W2027) | ipRestriction cannot read a request's client address |  |
| [HAMUR_W2028](/errors/HAMUR_W2028) | cacheTag() or cacheLife() runs outside a cached answer |  |
| [HAMUR_W2029](/errors/HAMUR_W2029) | A schema gives the OpenAPI document no JSON Schema |  |
| [HAMUR_W2030](/errors/HAMUR_W2030) | An operationId is used more than once |  |
| [HAMUR_W2031](/errors/HAMUR_W2031) | A route documented in OpenAPI answers every method |  |
| [HAMUR_W2032](/errors/HAMUR_W2032) | A storage driver's increment is not atomic across instances |  |
| [HAMUR_W2033](/errors/HAMUR_W2033) | A storage mount is in memory on a preset that does not keep it |  |
| [HAMUR_W2034](/errors/HAMUR_W2034) | event.context.nonce is not a valid nonce |  |
| [HAMUR_W2035](/errors/HAMUR_W2035) | CSRF protection runs on plain http |  |
| [HAMUR_W2036](/errors/HAMUR_W2036) | server.syncedState has no syncedState:access hook |  |
| [HAMUR_W2037](/errors/HAMUR_W2037) | server.logOtlp has no endpoint |  |
| [HAMUR_W2038](/errors/HAMUR_W2038) | An OTLP protocol other than http/json is set |  |
| [HAMUR_W2039](/errors/HAMUR_W2039) | An OTLP header is not valid |  |
| [HAMUR_W2040](/errors/HAMUR_W2040) | The Prometheus metrics endpoint has no token |  |
| [HAMUR_W2041](/errors/HAMUR_W2041) | A WebSocket peer context is above Cloudflare's attachment size |  |
| [HAMUR_W2042](/errors/HAMUR_W2042) | Vercel Deployment Protection blocks the ISR revalidation |  |
| [HAMUR_W2043](/errors/HAMUR_W2043) | revalidatePath needs server.cdnPurge.vercel to reach Vercel's ISR cache |  |
| [HAMUR_W2044](/errors/HAMUR_W2044) | A route rule's basicAuth password is a literal in the config |  |
| [HAMUR_W2045](/errors/HAMUR_W2045) | A route rule does not protect files the platform serves itself | retired |
| [HAMUR_W2046](/errors/HAMUR_W2046) | A route rule's rateLimit is ignored on the static preset |  |
| [HAMUR_W2047](/errors/HAMUR_W2047) | A route rule's function is ignored on the preset |  |
| [HAMUR_W2048](/errors/HAMUR_W2048) | rateLimit counts in memory on a platform with many instances |  |
| [HAMUR_W2049](/errors/HAMUR_W2049) | A route rule's bodyLimit is above Vercel's request body limit |  |
| [HAMUR_W2050](/errors/HAMUR_W2050) | A route rule's timeout is at or above the platform's function duration |  |
| [HAMUR_W2051](/errors/HAMUR_W2051) | A websocket option is not an object literal the build can read |  |
| [HAMUR_W2052](/errors/HAMUR_W2052) | websocket options are ignored on the cloudflare preset |  |
| [HAMUR_W2053](/errors/HAMUR_W2053) | HAMUR_ISR_BYPASS_TOKEN is not set |  |
| [HAMUR_W2054](/errors/HAMUR_W2054) | The static preset drops ISR paths |  |
| [HAMUR_W2055](/errors/HAMUR_W2055) | The static preset drops useDraftMode |  |
| [HAMUR_W2056](/errors/HAMUR_W2056) | The static preset drops site.tenants |  |
| [HAMUR_W2057](/errors/HAMUR_W2057) | The static preset drops what only a server answers |  |
| [HAMUR_W2058](/errors/HAMUR_W2058) | compatibility_date is older than Hamur's minimum |  |
| [HAMUR_W2059](/errors/HAMUR_W2059) | A storage mount's Cloudflare binding has no id |  |
| [HAMUR_W2060](/errors/HAMUR_W2060) | The cloudflare preset replaces assets keys of the app's wrangler config |  |
| [HAMUR_W2061](/errors/HAMUR_W2061) | run_worker_first cannot hold what the route rules need |  |
| [HAMUR_W2062](/errors/HAMUR_W2062) | _routes.json cannot hold every rule |  |
| [HAMUR_W2063](/errors/HAMUR_W2063) | A route rule's rewrite is not written on vercel-static |  |
| [HAMUR_W2064](/errors/HAMUR_W2064) | A route rule's redirect cannot be written as a Vercel route |  |
| [HAMUR_W2065](/errors/HAMUR_W2065) | The redirects file is not written on vercel-static |  |
| [HAMUR_W2066](/errors/HAMUR_W2066) | Vercel Queues is a beta feature |  |
| [HAMUR_W2067](/errors/HAMUR_W2067) | The platform's files cannot change a security header as a route rule says |  |
| [HAMUR_W2068](/errors/HAMUR_W2068) | A route rule's headers are applied by the function alone |  |
| [HAMUR_W2069](/errors/HAMUR_W2069) | _redirects leaves out redirects that access rules may cover |  |
| [HAMUR_W2070](/errors/HAMUR_W2070) | _headers or _redirects passes Cloudflare's limits |  |
| [HAMUR_W2071](/errors/HAMUR_W2071) | function.runtime "edge" is set on the netlify preset |  |
| [HAMUR_W2072](/errors/HAMUR_W2072) | function.maxDuration is set on the netlify preset |  |
| [HAMUR_W2073](/errors/HAMUR_W2073) | The Netlify Edge Function's excluded paths are collapsed |  |
| [HAMUR_W2074](/errors/HAMUR_W2074) | The app's web.config keeps an entry Hamur would write |  |
| [HAMUR_W2075](/errors/HAMUR_W2075) | Azure Static Web Apps runs the API on Node 22 | retired |
| [HAMUR_W2076](/errors/HAMUR_W2076) | tasks.queue is set on a preset that does not read it |  |
| [HAMUR_W2077](/errors/HAMUR_W2077) | server.cdnPurge names a host other than the preset's |  |
| [HAMUR_W2078](/errors/HAMUR_W2078) | A server.cdnPurge token is a literal string |  |
| [HAMUR_W2079](/errors/HAMUR_W2079) | A feature the app uses is experimental or not supported on the preset |  |
| [HAMUR_W2080](/errors/HAMUR_W2080) | A server or node option is set on a preset that does not read it |  |
| [HAMUR_W2081](/errors/HAMUR_W2081) | A route rule cannot be written to staticwebapp.config.json |  |
| [HAMUR_W2082](/errors/HAMUR_W2082) | A Trusted Types violation in dev |  |
| [HAMUR_W2083](/errors/HAMUR_W2083) | server.http3 is on and the build finds no TLS |  |
| [HAMUR_E2084](/errors/HAMUR_E2084) | HTTP/3 is on and the server has no TLS |  |
| [HAMUR_E2085](/errors/HAMUR_E2085) | HTTP/3 is on and the server listens on a Unix socket |  |
| [HAMUR_E2086](/errors/HAMUR_E2086) | Node is older than the server supports |  |
| [HAMUR_W2087](/errors/HAMUR_W2087) | The server output is larger than the preset's platform takes |  |
| [HAMUR_W2088](/errors/HAMUR_W2088) | A cached render reads what the cache fork drops |  |
| [HAMUR_E2089](/errors/HAMUR_E2089) | A middleware list holds something defineMiddleware did not make |  |
| [HAMUR_E2090](/errors/HAMUR_E2090) | An option that takes a schema is given something that is not a Standard Schema |  |
| [HAMUR_E2091](/errors/HAMUR_E2091) | A handler option needs a method the handler does not have |  |
| [HAMUR_E2092](/errors/HAMUR_E2092) | Two options of a handler cannot be used together |  |
| [HAMUR_E2093](/errors/HAMUR_E2093) | A handler option needs a route |  |
| [HAMUR_E2094](/errors/HAMUR_E2094) | A handler's timeout is not a number of seconds |  |
| [HAMUR_E2095](/errors/HAMUR_E2095) | A handler's status is not a success status |  |
| [HAMUR_E2096](/errors/HAMUR_E2096) | A handler's errors option is not an object of statuses to schemas |  |
| [HAMUR_E2097](/errors/HAMUR_E2097) | A handler is called outside a request |  |
| [HAMUR_E2098](/errors/HAMUR_E2098) | The methods of jsonRpc are not handlers |  |
| [HAMUR_E2099](/errors/HAMUR_E2099) | The maxBatchSize of jsonRpc is not a positive integer |  |
| [HAMUR_E2100](/errors/HAMUR_E2100) | A live handler is not an async generator function |  |
| [HAMUR_E2101](/errors/HAMUR_E2101) | A handler has no endpoint to give |  |
| [HAMUR_E2102](/errors/HAMUR_E2102) | A handler returned a value its output schema refuses |  |
| [HAMUR_E2103](/errors/HAMUR_E2103) | A middleware calls next() more than once |  |
| [HAMUR_E2104](/errors/HAMUR_E2104) | A batch handler returned the wrong number of results |  |
| [HAMUR_E2105](/errors/HAMUR_E2105) | A server handler file does not export a defineHandler value |  |
| [HAMUR_E2106](/errors/HAMUR_E2106) | The adapter cannot render an island |  |
| [HAMUR_E2107](/errors/HAMUR_E2107) | A headers function sets a cookie | retired |
| [HAMUR_E2108](/errors/HAMUR_E2108) | A static page reads the request and the prerender fails |  |
| [HAMUR_E2109](/errors/HAMUR_E2109) | A rewrite points outside the app's base URL |  |
| [HAMUR_E2110](/errors/HAMUR_E2110) | A stage of the pipeline ran twice for one request |  |
| [HAMUR_E2111](/errors/HAMUR_E2111) | The fetch of defineServer did not answer a Response |  |
| [HAMUR_E2112](/errors/HAMUR_E2112) | A plugins entry of defineServer is not a plugin |  |
| [HAMUR_E2113](/errors/HAMUR_E2113) | A middleware with a client part is listed in middleware of defineServer |  |
| [HAMUR_E2114](/errors/HAMUR_E2114) | The error, render or fetch of defineServer is not a function |  |
| [HAMUR_E2115](/errors/HAMUR_E2115) | A new URL() asset has no file for its name |  |
| [HAMUR_E2116](/errors/HAMUR_E2116) | The page has no root element for the app |  |
| [HAMUR_E2117](/errors/HAMUR_E2117) | refresh() is called with a handler that is not a GET |  |
| [HAMUR_E2118](/errors/HAMUR_E2118) | A page's meta.ssr is not a rendering mode |  |
| [HAMUR_E2119](/errors/HAMUR_E2119) | HAMUR_APP_BASE_URL is not a path |  |
| [HAMUR_E2120](/errors/HAMUR_E2120) | HAMUR_ORIGIN is not an origin |  |
| [HAMUR_E2121](/errors/HAMUR_E2121) | HAMUR_APP_CDN_URL is not an absolute URL |  |
| [HAMUR_E2122](/errors/HAMUR_E2122) | A prerendered page's file is missing beside a server bundle that left the page out |  |
| [HAMUR_W2123](/errors/HAMUR_W2123) | The server's source maps are larger than Cloudflare takes |  |
| [HAMUR_W2124](/errors/HAMUR_W2124) | Server source maps are asked for on a preset that deploys none |  |
| [HAMUR_E2125](/errors/HAMUR_E2125) | A length or limit of a std schema is not a number it takes |  |
| [HAMUR_E2126](/errors/HAMUR_E2126) | The pattern of std.string cannot be used |  |
| [HAMUR_E2127](/errors/HAMUR_E2127) | std.literal or std.enum is given a value it does not take |  |
| [HAMUR_E2128](/errors/HAMUR_E2128) | std.object, std.array, std.optional or std.nullable is given something that is not a Standard Schema |  |
| [HAMUR_E2129](/errors/HAMUR_E2129) | A std schema is asked for a JSON Schema target it does not write |  |
| [HAMUR_E2130](/errors/HAMUR_E2130) | The app's staticwebapp.config.json is not an object |  |
| [HAMUR_E2131](/errors/HAMUR_E2131) | A preset name is not known |  |
| [HAMUR_E2132](/errors/HAMUR_E2132) | wrangler.json has a compatibility_date that is not a date |  |
| [HAMUR_E2133](/errors/HAMUR_E2133) | tasks.queue.name is not the queue the app's producer sends to |  |
| [HAMUR_E2134](/errors/HAMUR_E2134) | tasks.queue.binding is a binding of the app's wrangler config already |  |
| [HAMUR_E2135](/errors/HAMUR_E2135) | A Durable Object class needs a binding name the app's wrangler config uses |  |
| [HAMUR_E2136](/errors/HAMUR_E2136) | A Durable Object class has no migration |  |
| [HAMUR_E2137](/errors/HAMUR_E2137) | The binding of the WebSocket object is taken by the app's wrangler config |  |
| [HAMUR_E2138](/errors/HAMUR_E2138) | The WebSocket object has no migration |  |
| [HAMUR_E2139](/errors/HAMUR_E2139) | A Cloudflare path pattern excludes paths a route rule protects | retired |
| [HAMUR_E2140](/errors/HAMUR_E2140) | The app's staticwebapp.config.json is not valid JSON |  |
| [HAMUR_E2141](/errors/HAMUR_E2141) | staticwebapp.config.json is larger than Azure Static Web Apps takes |  |
| [HAMUR_E2142](/errors/HAMUR_E2142) | The app's web.config has no configuration root |  |
| [HAMUR_E2143](/errors/HAMUR_E2143) | The Netlify config file is not a JSON object |  |
| [HAMUR_E2144](/errors/HAMUR_E2144) | gitlabPages.publicDir would overwrite a folder |  |
| [HAMUR_E2145](/errors/HAMUR_E2145) | A cloudflarePages route entry is too long |  |
| [HAMUR_E2146](/errors/HAMUR_E2146) | cloudflarePages.routes has more rules than Cloudflare takes |  |
| [HAMUR_E2147](/errors/HAMUR_E2147) | cloudflarePages.routes would serve paths without the worker |  |
| [HAMUR_E2148](/errors/HAMUR_E2148) | A route rule has a line break in a header or a target |  |
| [HAMUR_E2149](/errors/HAMUR_E2149) | A route rule has white space where _headers or _redirects cannot |  |
| [HAMUR_E2150](/errors/HAMUR_E2150) | A route rule target starts with a wildcard |  |
| [HAMUR_E2151](/errors/HAMUR_E2151) | HAMUR_ISR_BYPASS_TOKEN is too short |  |
| [HAMUR_E2152](/errors/HAMUR_E2152) | A Lambda handler is called with an event it does not take |  |
| [HAMUR_E2153](/errors/HAMUR_E2153) | awsLambda.streaming runs where Lambda has no awslambda global |  |
| [HAMUR_E2154](/errors/HAMUR_E2154) | WebSocketPair is not defined where cloudflare WebSockets run |  |
| [HAMUR_E2155](/errors/HAMUR_E2155) | A stateless Worker socket takes no topics |  |
| [HAMUR_E2156](/errors/HAMUR_E2156) | A WebSocket peer's topics are too large for a Cloudflare socket attachment |  |
| [HAMUR_E2157](/errors/HAMUR_E2157) | A queue message arrives for a queue no hook takes |  |
| [HAMUR_E2158](/errors/HAMUR_E2158) | HAMUR_CLUSTER_WORKERS is not a worker count |  |
| [HAMUR_E2159](/errors/HAMUR_E2159) | A file named by server.https cannot be read |  |
| [HAMUR_E2160](/errors/HAMUR_E2160) | server.https has a key without a cert, or the cert without a key |  |
| [HAMUR_E2161](/errors/HAMUR_E2161) | A boolean environment variable is not 1, true, 0 or false |  |
| [HAMUR_E2162](/errors/HAMUR_E2162) | A WebSocket close reason is too long |  |
| [HAMUR_E2163](/errors/HAMUR_E2163) | A Vercel Queues region is not a region code |  |
| [HAMUR_E2164](/errors/HAMUR_E2164) | Vercel Queues has no OIDC token |  |
| [HAMUR_E2165](/errors/HAMUR_E2165) | ISR revalidation has no VERCEL_URL |  |
| [HAMUR_E2166](/errors/HAMUR_E2166) | A host resolves to no address or to a private one |  |
| [HAMUR_E2167](/errors/HAMUR_E2167) | A key of the app's staticwebapp.config.json has the wrong type |  |
| [HAMUR_E2168](/errors/HAMUR_E2168) | The app's web.config has more than one system.webServer element |  |
| [HAMUR_E2169](/errors/HAMUR_E2169) | A route rule target has ** right after its host |  |
| [HAMUR_E2170](/errors/HAMUR_E2170) | A stage of hamur/pipeline is called outside the server's fetch |  |
| [HAMUR_E2171](/errors/HAMUR_E2171) | pipeline() is given something that is not a stage |  |
| [HAMUR_E2172](/errors/HAMUR_E2172) | A storage driver is missing a required option |  |
| [HAMUR_E2173](/errors/HAMUR_E2173) | A storage driver option has the wrong value |  |
| [HAMUR_E2174](/errors/HAMUR_E2174) | A storage driver runs only on Cloudflare Workers |  |
| [HAMUR_E2175](/errors/HAMUR_E2175) | vercel-runtime-cache runs only on Vercel Functions |  |
| [HAMUR_E2176](/errors/HAMUR_E2176) | The redis driver has no sockets on Cloudflare |  |
| [HAMUR_E2177](/errors/HAMUR_E2177) | A Cloudflare binding of a storage driver is not in the environment |  |
| [HAMUR_E2178](/errors/HAMUR_E2178) | A storage driver is used after dispose |  |
| [HAMUR_E2179](/errors/HAMUR_E2179) | A SQL storage table name is not a plain identifier |  |
| [HAMUR_E2180](/errors/HAMUR_E2180) | The azure-blob driver has both accountKey and sasToken |  |
| [HAMUR_E2181](/errors/HAMUR_E2181) | The azure-blob accountKey is not base64 |  |
| [HAMUR_E2182](/errors/HAMUR_E2182) | A storage key has a dot segment a URL cannot carry |  |
| [HAMUR_E2183](/errors/HAMUR_E2183) | A GitHub path is not found |  |
| [HAMUR_E2184](/errors/HAMUR_E2184) | A GitHub tree is too large |  |
| [HAMUR_E2185](/errors/HAMUR_E2185) | The planetscale url is not a URL |  |
| [HAMUR_E2186](/errors/HAMUR_E2186) | The planetscale url has an unsupported scheme |  |
| [HAMUR_E2187](/errors/HAMUR_E2187) | The planetscale url has no credentials |  |
| [HAMUR_E2188](/errors/HAMUR_E2188) | A planetscale storage value is not a safe integer |  |
| [HAMUR_E2189](/errors/HAMUR_E2189) | A planetscale storage key is too long |  |
| [HAMUR_E2190](/errors/HAMUR_E2190) | A planetscale storage value is too large |  |
| [HAMUR_E2191](/errors/HAMUR_E2191) | A planetscale row was removed during an increment |  |
| [HAMUR_E2192](/errors/HAMUR_E2192) | BLOB_READ_WRITE_TOKEN is not a Vercel Blob token |  |
| [HAMUR_E2193](/errors/HAMUR_E2193) | The vercel-blob driver has no access option |  |
| [HAMUR_E2194](/errors/HAMUR_E2194) | A file of the fs driver is not in its format |  |
| [HAMUR_E2195](/errors/HAMUR_E2195) | A stored item is not in the storage format |  |
| [HAMUR_E2196](/errors/HAMUR_E2196) | NETLIFY_BLOBS_CONTEXT is not set |  |
| [HAMUR_E2197](/errors/HAMUR_E2197) | NETLIFY_BLOBS_CONTEXT cannot be read |  |
| [HAMUR_E2198](/errors/HAMUR_E2198) | A netlify-blobs store name has a slash |  |
| [HAMUR_E2199](/errors/HAMUR_E2199) | A netlify-blobs store name is too long |  |
| [HAMUR_E2200](/errors/HAMUR_E2200) | A netlify-blobs key starts with a slash |  |
| [HAMUR_E2201](/errors/HAMUR_E2201) | A netlify-blobs key is too long |  |
| [HAMUR_E2202](/errors/HAMUR_E2202) | netlify-blobs deployScoped needs a field of the context |  |
| [HAMUR_E2203](/errors/HAMUR_E2203) | The Netlify deploy ID is not valid |  |
| [HAMUR_E2204](/errors/HAMUR_E2204) | An overlay mount has no layers |  |
| [HAMUR_E2205](/errors/HAMUR_E2205) | An overlay layer has no driver |  |
| [HAMUR_E2206](/errors/HAMUR_E2206) | An overlay layer names a driver this build lacks |  |
| [HAMUR_E2207](/errors/HAMUR_E2207) | A storage key is not a string |  |
| [HAMUR_E2208](/errors/HAMUR_E2208) | A storage key has a dot segment |  |
| [HAMUR_E2209](/errors/HAMUR_E2209) | A storage key is empty |  |
| [HAMUR_E2210](/errors/HAMUR_E2210) | A storage key ends in the metadata mark |  |
| [HAMUR_E2211](/errors/HAMUR_E2211) | A storage prefix ends in the metadata mark |  |
| [HAMUR_E2212](/errors/HAMUR_E2212) | A prefixStorage prefix is empty |  |
| [HAMUR_E2213](/errors/HAMUR_E2213) | A prefixStorage prefix ends in the metadata mark |  |
| [HAMUR_E2214](/errors/HAMUR_E2214) | A storage ttl is not a positive number |  |
| [HAMUR_E2215](/errors/HAMUR_E2215) | watch got no function |  |
| [HAMUR_E2216](/errors/HAMUR_E2216) | A getKeys maxDepth is not a count |  |
| [HAMUR_E2217](/errors/HAMUR_E2217) | setItemRaw got no bytes |  |
| [HAMUR_E2218](/errors/HAMUR_E2218) | setMeta got no object |  |
| [HAMUR_E2219](/errors/HAMUR_E2219) | setMeta of a key without an item |  |
| [HAMUR_E2220](/errors/HAMUR_E2220) | increment got no integer |  |
| [HAMUR_E2221](/errors/HAMUR_E2221) | increment got no safe integer |  |
| [HAMUR_E2222](/errors/HAMUR_E2222) | A secret reads an env value that is not set |  |
| [HAMUR_E2223](/errors/HAMUR_E2223) | A secret reads an env value that is not a string |  |
| [HAMUR_E2224](/errors/HAMUR_E2224) | A secret is neither a string nor env |  |
| [HAMUR_E2225](/errors/HAMUR_E2225) | A storage encrypt is not env |  |
| [HAMUR_E2226](/errors/HAMUR_E2226) | A storage encrypt has too many keys |  |
| [HAMUR_E2227](/errors/HAMUR_E2227) | A storage encrypt key is missing or short |  |
| [HAMUR_E2228](/errors/HAMUR_E2228) | A storage encrypt is on an overlay layer |  |
| [HAMUR_E2229](/errors/HAMUR_E2229) | A storage encrypt is on a driver that reads files it did not write |  |
| [HAMUR_E2230](/errors/HAMUR_E2230) | implementStorageDriver got no function |  |
| [HAMUR_E2231](/errors/HAMUR_E2231) | createStorageHandler names a mount without a driver |  |
| [HAMUR_E2232](/errors/HAMUR_E2232) | createStorageHandler has no authorize |  |
| [HAMUR_E2233](/errors/HAMUR_E2233) | restoreSnapshot got no object |  |
| [HAMUR_E2234](/errors/HAMUR_E2234) | A signed S3 stream body has no content-length |  |
| [HAMUR_E2235](/errors/HAMUR_E2235) | A presigned S3 expiry is out of range |  |
| [HAMUR_E2236](/errors/HAMUR_E2236) | A presigned S3 content length is not a size |  |
| [HAMUR_E2237](/errors/HAMUR_E2237) | A presigned S3 query has a reserved name |  |
| [HAMUR_E2238](/errors/HAMUR_E2238) | The redis url has a bad percent escape |  |
| [HAMUR_E2239](/errors/HAMUR_E2239) | The redis url is not a redis url |  |
| [HAMUR_E2240](/errors/HAMUR_E2240) | The redis url has no host |  |
| [HAMUR_E2241](/errors/HAMUR_E2241) | The redis url path is not a database number |  |
| [HAMUR_E2242](/errors/HAMUR_E2242) | HAMUR_KEY is not 32 bytes of base64 |  |
| [HAMUR_E2243](/errors/HAMUR_E2243) | HAMUR_KEY holds more keys than the limit |  |
| [HAMUR_E2244](/errors/HAMUR_E2244) | A call needs the app key and HAMUR_KEY is not set |  |
| [HAMUR_E2245](/errors/HAMUR_E2245) | A basic auth realm is not a valid quoted string |  |
| [HAMUR_E2246](/errors/HAMUR_E2246) | The verify option of an auth check is not a function |  |
| [HAMUR_E2247](/errors/HAMUR_E2247) | An auth check is given credentials and verify |  |
| [HAMUR_E2248](/errors/HAMUR_E2248) | An auth check is given neither credentials nor verify |  |
| [HAMUR_E2249](/errors/HAMUR_E2249) | A basic auth username contains a colon |  |
| [HAMUR_E2250](/errors/HAMUR_E2250) | A bearer token is empty |  |
| [HAMUR_E2251](/errors/HAMUR_E2251) | jwksUri is not an https URL |  |
| [HAMUR_E2252](/errors/HAMUR_E2252) | cacheTtl is not a positive number |  |
| [HAMUR_E2253](/errors/HAMUR_E2253) | A JWT algorithm is not supported |  |
| [HAMUR_E2254](/errors/HAMUR_E2254) | A JWK lacks a member the algorithm needs |  |
| [HAMUR_E2255](/errors/HAMUR_E2255) | A JWT key lacks the usage of the call |  |
| [HAMUR_E2256](/errors/HAMUR_E2256) | A JWT key is a PEM string |  |
| [HAMUR_E2257](/errors/HAMUR_E2257) | A JWT key is of a type the calls do not take |  |
| [HAMUR_E2258](/errors/HAMUR_E2258) | A JWK given to signJWT has no private part |  |
| [HAMUR_E2259](/errors/HAMUR_E2259) | A JWK cannot be imported |  |
| [HAMUR_E2260](/errors/HAMUR_E2260) | A JWT option is not a finite number of seconds |  |
| [HAMUR_E2261](/errors/HAMUR_E2261) | signJWT is not given a payload object |  |
| [HAMUR_E2262](/errors/HAMUR_E2262) | A JWT claim is set in the payload and as an option |  |
| [HAMUR_E2263](/errors/HAMUR_E2263) | A JWT key does not fit the algorithm |  |
| [HAMUR_E2264](/errors/HAMUR_E2264) | verifyJWT is not given algorithms |  |
| [HAMUR_E2265](/errors/HAMUR_E2265) | A verifyJWT time option is not a number of seconds |  |
| [HAMUR_E2266](/errors/HAMUR_E2266) | A seal purpose is not visible ASCII |  |
| [HAMUR_E2267](/errors/HAMUR_E2267) | A seal purpose is reserved for Hamur |  |
| [HAMUR_E2268](/errors/HAMUR_E2268) | sealFor is not given a hamur purpose |  |
| [HAMUR_E2269](/errors/HAMUR_E2269) | sealFor is given a purpose that is not Hamur's |  |
| [HAMUR_E2270](/errors/HAMUR_E2270) | A ttl is not a positive integer of seconds |  |
| [HAMUR_E2271](/errors/HAMUR_E2271) | A password is shorter than the limit |  |
| [HAMUR_E2272](/errors/HAMUR_E2272) | A session password is shorter than the limit |  |
| [HAMUR_E2273](/errors/HAMUR_E2273) | More passwords than the limit |  |
| [HAMUR_E2274](/errors/HAMUR_E2274) | A sealed value is too large |  |
| [HAMUR_E2275](/errors/HAMUR_E2275) | More cookie secrets than the limit |  |
| [HAMUR_E2276](/errors/HAMUR_E2276) | A cookie secret is shorter than the limit |  |
| [HAMUR_E2277](/errors/HAMUR_E2277) | A session flash key is not a string |  |
| [HAMUR_E2278](/errors/HAMUR_E2278) | A session flash value is undefined |  |
| [HAMUR_E2279](/errors/HAMUR_E2279) | A session maxAge is below one second |  |
| [HAMUR_E2280](/errors/HAMUR_E2280) | A session idleTimeout is below one second |  |
| [HAMUR_E2281](/errors/HAMUR_E2281) | A session header is not a header name |  |
| [HAMUR_E2282](/errors/HAMUR_E2282) | A session header name is reserved |  |
| [HAMUR_E2283](/errors/HAMUR_E2283) | A stored session has no expiry |  |
| [HAMUR_E2284](/errors/HAMUR_E2284) | A session storage is not mounted |  |
| [HAMUR_E2285](/errors/HAMUR_E2285) | useSession is called twice with other options |  |
| [HAMUR_E2286](/errors/HAMUR_E2286) | session.update is not given an object |  |
| [HAMUR_E2287](/errors/HAMUR_E2287) | session.regenerate is not given an object |  |
| [HAMUR_E2288](/errors/HAMUR_E2288) | A chunked cookie is signed |  |
| [HAMUR_E2289](/errors/HAMUR_E2289) | An access token needs the request context |  |
| [HAMUR_E2290](/errors/HAMUR_E2290) | Password hashing needs a server |  |
| [HAMUR_E2291](/errors/HAMUR_E2291) | An argon2id hash is used off the bun preset |  |
| [HAMUR_E2292](/errors/HAMUR_E2292) | signURL is not given an app path |  |
| [HAMUR_E2293](/errors/HAMUR_E2293) | taint is given a short string |  |
| [HAMUR_E2294](/errors/HAMUR_E2294) | A handler's authorize key is not valid |  |
| [HAMUR_E2295](/errors/HAMUR_E2295) | defineEntities is given a key or a function it does not take |  |
| [HAMUR_E2296](/errors/HAMUR_E2296) | Authorization is used in an app without policies |  |
| [HAMUR_E2297](/errors/HAMUR_E2297) | The principal of defineEntities is not { type, id } or null |  |
| [HAMUR_E2298](/errors/HAMUR_E2298) | An authorization check runs inside the code it waits for |  |
| [HAMUR_E2299](/errors/HAMUR_E2299) | A check names an action the schema does not declare |  |
| [HAMUR_E2300](/errors/HAMUR_E2300) | A check's resource or context does not fit the schema |  |
| [HAMUR_E2301](/errors/HAMUR_E2301) | An entity type of the schema has no source |  |
| [HAMUR_E2302](/errors/HAMUR_E2302) | An authorization check loaded too many entities |  |
| [HAMUR_E2303](/errors/HAMUR_E2303) | An entity source returned something that is not a list of entities |  |
| [HAMUR_E2304](/errors/HAMUR_E2304) | An entity source returned an entity the schema does not accept |  |
| [HAMUR_E2305](/errors/HAMUR_E2305) | An entity's parent chain is too deep |  |
| [HAMUR_E2306](/errors/HAMUR_E2306) | links of defineEntities did not return a list of template links |  |
| [HAMUR_E2307](/errors/HAMUR_E2307) | A template link does not fit its template |  |
| [HAMUR_E2308](/errors/HAMUR_E2308) | A name given to a table source is not an identifier |  |
| [HAMUR_E2309](/errors/HAMUR_E2309) | A table source does not read an attribute as the schema declares it |  |
| [HAMUR_E2310](/errors/HAMUR_E2310) | authorizedWhere has no table source for a resource type |  |
| [HAMUR_E2311](/errors/HAMUR_E2311) | CORS credentials are allowed for every origin |  |
| [HAMUR_E2312](/errors/HAMUR_E2312) | A CORS origin option is not valid |  |
| [HAMUR_E2313](/errors/HAMUR_E2313) | A CORS method or header is not a token |  |
| [HAMUR_E2314](/errors/HAMUR_E2314) | CORS maxAge is not a whole number of seconds |  |
| [HAMUR_E2315](/errors/HAMUR_E2315) | A CORS preflight status is not 200 or 204 |  |
| [HAMUR_E2316](/errors/HAMUR_E2316) | The csrf secret is too short |  |
| [HAMUR_E2317](/errors/HAMUR_E2317) | The csrf session is not a useSession result |  |
| [HAMUR_E2318](/errors/HAMUR_E2318) | An IP range does not parse |  |
| [HAMUR_E2319](/errors/HAMUR_E2319) | ipRestriction has neither allow nor deny |  |
| [HAMUR_E2320](/errors/HAMUR_E2320) | An ipRestriction list is not an array |  |
| [HAMUR_E2321](/errors/HAMUR_E2321) | The ipRestriction allow list is empty |  |
| [HAMUR_E2322](/errors/HAMUR_E2322) | rateLimit has no limit and window |  |
| [HAMUR_E2323](/errors/HAMUR_E2323) | A rateLimit limit or window is out of range |  |
| [HAMUR_E2324](/errors/HAMUR_E2324) | The rateLimit key is not ip, fingerprint or a function |  |
| [HAMUR_E2325](/errors/HAMUR_E2325) | The rateLimit storage is not a mount name |  |
| [HAMUR_E2326](/errors/HAMUR_E2326) | A rateLimit key function returned something that is not a string |  |
| [HAMUR_E2327](/errors/HAMUR_E2327) | verifyTurnstile has no secret |  |
| [HAMUR_E2328](/errors/HAMUR_E2328) | The Turnstile secret in runtimeConfig is not a string |  |
| [HAMUR_E2329](/errors/HAMUR_E2329) | The Turnstile secret is empty |  |
| [HAMUR_E2330](/errors/HAMUR_E2330) | An mcp tool, resource or prompt is not a handler |  |
| [HAMUR_E2331](/errors/HAMUR_E2331) | An mcp tool, resource or prompt has a key of an endpoint |  |
| [HAMUR_E2332](/errors/HAMUR_E2332) | An mcp option has the wrong type |  |
| [HAMUR_E2333](/errors/HAMUR_E2333) | mcp.resourceMetadata is wrong |  |
| [HAMUR_E2334](/errors/HAMUR_E2334) | An mcp resource has both or neither of uri and uriTemplate |  |
| [HAMUR_E2335](/errors/HAMUR_E2335) | A field of an mcp resource is not a string |  |
| [HAMUR_E2336](/errors/HAMUR_E2336) | The uriTemplate of an mcp resource is not supported |  |
| [HAMUR_E2337](/errors/HAMUR_E2337) | Two mcp resources have the same uri |  |
| [HAMUR_E2338](/errors/HAMUR_E2338) | The input schema of an mcp tool or prompt cannot be turned into JSON Schema |  |
| [HAMUR_E2339](/errors/HAMUR_E2339) | The input of an mcp tool or prompt is not an object schema |  |
| [HAMUR_E2340](/errors/HAMUR_E2340) | An argument of an mcp prompt is not a string schema |  |
| [HAMUR_E2341](/errors/HAMUR_E2341) | An mcp tool has no description |  |
| [HAMUR_E2342](/errors/HAMUR_E2342) | A schema of an mcp tool converts to something other than an object |  |
| [HAMUR_E2343](/errors/HAMUR_E2343) | The annotations of an mcp tool are not an object |  |
| [HAMUR_E2344](/errors/HAMUR_E2344) | The annotations of an mcp tool have an unknown key |  |
| [HAMUR_E2345](/errors/HAMUR_E2345) | An x-mcp-header of an mcp tool is not valid |  |
| [HAMUR_E2346](/errors/HAMUR_E2346) | An mcp resource handler returned a stream |  |
| [HAMUR_E2347](/errors/HAMUR_E2347) | A feed date is not a date |  |
| [HAMUR_E2348](/errors/HAMUR_E2348) | A feed URL is relative and site.url is not set |  |
| [HAMUR_E2349](/errors/HAMUR_E2349) | A feed URL is not a URL |  |
| [HAMUR_E2350](/errors/HAMUR_E2350) | An Atom item has no date |  |
| [HAMUR_E2351](/errors/HAMUR_E2351) | An Atom feed lacks a field |  |
| [HAMUR_E2352](/errors/HAMUR_E2352) | A feed format is not known |  |
| [HAMUR_E2353](/errors/HAMUR_E2353) | An event stream field has a line break |  |
| [HAMUR_E2354](/errors/HAMUR_E2354) | An event stream retry is not a number of milliseconds |  |
| [HAMUR_E2355](/errors/HAMUR_E2355) | An event stream heartbeat is not a delay |  |
| [HAMUR_E2356](/errors/HAMUR_E2356) | An event stream source yields something without data |  |
| [HAMUR_E2357](/errors/HAMUR_E2357) | A stream type is not a string |  |
| [HAMUR_E2358](/errors/HAMUR_E2358) | A stream was written something other than text or bytes |  |
| [HAMUR_E2359](/errors/HAMUR_E2359) | A server.openapi path is not a path |  |
| [HAMUR_E2360](/errors/HAMUR_E2360) | server.openapi.ui is not a UI option |  |
| [HAMUR_E2361](/errors/HAMUR_E2361) | The OpenAPI UI and the document share a path |  |
| [HAMUR_E2362](/errors/HAMUR_E2362) | server.openapi is not a config |  |
| [HAMUR_E2363](/errors/HAMUR_E2363) | A server.openapi key is written by Hamur |  |
| [HAMUR_E2364](/errors/HAMUR_E2364) | server.openapi.prerender is not a boolean |  |
| [HAMUR_E2365](/errors/HAMUR_E2365) | A WebSocket topic is not a name |  |
| [HAMUR_E2366](/errors/HAMUR_E2366) | A WebSocket topic uses Hamur's prefix |  |
| [HAMUR_E2367](/errors/HAMUR_E2367) | The WebSocket origin option is not a rule |  |
| [HAMUR_E2368](/errors/HAMUR_E2368) | A WebSocket origin entry is not an origin |  |
| [HAMUR_E2369](/errors/HAMUR_E2369) | The websocket option is not an object of hooks |  |
| [HAMUR_E2370](/errors/HAMUR_E2370) | A websocket option has an unknown key |  |
| [HAMUR_E2371](/errors/HAMUR_E2371) | The WebSocket ping is not below the idle timeout |  |
| [HAMUR_E2372](/errors/HAMUR_E2372) | The WebSocket maxBackpressure is not a size |  |
| [HAMUR_E2373](/errors/HAMUR_E2373) | The WebSocket compress option is not a boolean |  |
| [HAMUR_E2374](/errors/HAMUR_E2374) | The WebSocket durableName is not a function |  |
| [HAMUR_E2375](/errors/HAMUR_E2375) | The WebSocket schema option is not an object |  |
| [HAMUR_E2376](/errors/HAMUR_E2376) | A WebSocket peer sent a value it cannot send |  |
| [HAMUR_E2377](/errors/HAMUR_E2377) | A WebSocket time is not a number of seconds |  |
| [HAMUR_E2378](/errors/HAMUR_E2378) | A WebSocket hook is not a function |  |
| [HAMUR_E2379](/errors/HAMUR_E2379) | A GraphQL resolver returned a value its enum does not have |  |
| [HAMUR_E2380](/errors/HAMUR_E2380) | A GraphQL abstract type resolved to a type that is not a member |  |
| [HAMUR_E2381](/errors/HAMUR_E2381) | A GraphQL abstract type cannot be resolved |  |
| [HAMUR_E2382](/errors/HAMUR_E2382) | The GraphQL resolvers are not valid |  |
| [HAMUR_E2383](/errors/HAMUR_E2383) | A GraphQL subscription field has no subscribe resolver |  |
| [HAMUR_E2384](/errors/HAMUR_E2384) | A GraphQL list field returned something that is not a list |  |
| [HAMUR_E2385](/errors/HAMUR_E2385) | A cache profile is not defined |  |
| [HAMUR_E2386](/errors/HAMUR_E2386) | A cache option is not a number of seconds |  |
| [HAMUR_E2387](/errors/HAMUR_E2387) | maxEntrySize of a cache is not a positive integer |  |
| [HAMUR_E2388](/errors/HAMUR_E2388) | maxResolveTime of a cache is not a number of seconds |  |
| [HAMUR_E2389](/errors/HAMUR_E2389) | cacheLife is given something that is not a profile |  |
| [HAMUR_E2390](/errors/HAMUR_E2390) | revalidateTag is given a mode it does not have |  |
| [HAMUR_E2391](/errors/HAMUR_E2391) | revalidatePath is given a path or a type it cannot use |  |
| [HAMUR_E2392](/errors/HAMUR_E2392) | revalidatePath names a pattern no page has |  |
| [HAMUR_E2393](/errors/HAMUR_E2393) | revalidatePath is given a pattern where it takes a path |  |
| [HAMUR_E2394](/errors/HAMUR_E2394) | A function argument is not a function |  |
| [HAMUR_E2395](/errors/HAMUR_E2395) | integrity of a cache is not a non-empty string |  |
| [HAMUR_E2396](/errors/HAMUR_E2396) | A cache with integrity has an anonymous function |  |
| [HAMUR_E2397](/errors/HAMUR_E2397) | A cache has no maxAge |  |
| [HAMUR_E2398](/errors/HAMUR_E2398) | The tags option of a cache is not a list of tags |  |
| [HAMUR_E2399](/errors/HAMUR_E2399) | A cache hook returns something that is not a boolean |  |
| [HAMUR_E2400](/errors/HAMUR_E2400) | A cache hook is not a function |  |
| [HAMUR_E2401](/errors/HAMUR_E2401) | A cache option is not a boolean |  |
| [HAMUR_E2402](/errors/HAMUR_E2402) | The base of a cache is not a mount name |  |
| [HAMUR_E2403](/errors/HAMUR_E2403) | An allow list of a cache has the wrong type |  |
| [HAMUR_E2404](/errors/HAMUR_E2404) | allowCookies and varies cookie are set together |  |
| [HAMUR_E2405](/errors/HAMUR_E2405) | A list of a $fetch serverCache option is not an array of strings |  |
| [HAMUR_E2406](/errors/HAMUR_E2406) | The serverCache option of $fetch is not an object |  |
| [HAMUR_E2407](/errors/HAMUR_E2407) | A cache tag has characters it cannot have |  |
| [HAMUR_E2408](/errors/HAMUR_E2408) | A define call has a key it does not take |  |
| [HAMUR_E2409](/errors/HAMUR_E2409) | A schema is not a Standard Schema |  |
| [HAMUR_E2410](/errors/HAMUR_E2410) | An enqueued payload is too large for Cloudflare Queues |  |
| [HAMUR_E2411](/errors/HAMUR_E2411) | The queue binding of enqueue is not in the worker's env |  |
| [HAMUR_E2412](/errors/HAMUR_E2412) | The delay of enqueue is not a whole number of seconds |  |
| [HAMUR_E2413](/errors/HAMUR_E2413) | enqueue is given a delay the preset cannot keep |  |
| [HAMUR_E2414](/errors/HAMUR_E2414) | enqueue is called while the server shuts down |  |
| [HAMUR_E2415](/errors/HAMUR_E2415) | A key of defineListener is not valid |  |
| [HAMUR_E2416](/errors/HAMUR_E2416) | An app event is emitted that is not declared |  |
| [HAMUR_E2417](/errors/HAMUR_E2417) | The payload of an app event is refused by its schema |  |
| [HAMUR_E2418](/errors/HAMUR_E2418) | The buckets of a metric are not in increasing order |  |
| [HAMUR_E2419](/errors/HAMUR_E2419) | A metric name is not valid |  |
| [HAMUR_E2420](/errors/HAMUR_E2420) | A metric name is used for two kinds of metric |  |
| [HAMUR_E2421](/errors/HAMUR_E2421) | An OTLP export is dropped |  |
| [HAMUR_E2422](/errors/HAMUR_E2422) | A Server-Timing name is not valid |  |
| [HAMUR_E2423](/errors/HAMUR_E2423) | A Server-Timing duration is not a number |  |
| [HAMUR_E2424](/errors/HAMUR_E2424) | readAsset is given something that is not an asset URL |  |
| [HAMUR_E2425](/errors/HAMUR_E2425) | readAsset needs a variable the platform did not set |  |
| [HAMUR_E2426](/errors/HAMUR_E2426) | The limit given to assertBodySize is not valid |  |
| [HAMUR_E2427](/errors/HAMUR_E2427) | useEvent() is called outside a request |  |
| [HAMUR_E2428](/errors/HAMUR_E2428) | A server call needs the request context, which is off |  |
| [HAMUR_E2429](/errors/HAMUR_E2429) | The runtime has no AsyncLocalStorage |  |
| [HAMUR_E2430](/errors/HAMUR_E2430) | A service binding of createFetch is used off Cloudflare |  |
| [HAMUR_E2431](/errors/HAMUR_E2431) | A service binding of createFetch is not in the env |  |
| [HAMUR_E2432](/errors/HAMUR_E2432) | A call needs a running app handler |  |
| [HAMUR_E2433](/errors/HAMUR_E2433) | A handler is not a function or an object with a handler |  |
| [HAMUR_E2434](/errors/HAMUR_E2434) | A file's default export is not a handler |  |
| [HAMUR_E2435](/errors/HAMUR_E2435) | The key of withLock is empty |  |
| [HAMUR_E2436](/errors/HAMUR_E2436) | The ttl of withLock is not a positive integer |  |
| [HAMUR_E2437](/errors/HAMUR_E2437) | The storage of withLock cannot hold a lock |  |
| [HAMUR_E2438](/errors/HAMUR_E2438) | onFile returns something that is not a file |  |
| [HAMUR_E2439](/errors/HAMUR_E2439) | fromNodeHandler is given something that is not a function |  |
| [HAMUR_E2440](/errors/HAMUR_E2440) | fromNodeHandler runs where there is no node:http |  |
| [HAMUR_E2441](/errors/HAMUR_E2441) | server.pubsub has no URL |  |
| [HAMUR_E2442](/errors/HAMUR_E2442) | The pubsub URL is not a redis URL |  |
| [HAMUR_E2443](/errors/HAMUR_E2443) | server.revalidate has no token |  |
| [HAMUR_E2444](/errors/HAMUR_E2444) | The token of server.revalidate is too short |  |
| [HAMUR_E2445](/errors/HAMUR_E2445) | rewriteHTML runs where there is no HTMLRewriter |  |
| [HAMUR_E2446](/errors/HAMUR_E2446) | A route has a parameter its input does not declare |  |
| [HAMUR_E2447](/errors/HAMUR_E2447) | A SqlFragment is made outside Hamur |  |
| [HAMUR_E2448](/errors/HAMUR_E2448) | A redirect status is not a redirect |  |
| [HAMUR_E2449](/errors/HAMUR_E2449) | trustedHops is not an integer from 1 to 10 |  |
| [HAMUR_E2450](/errors/HAMUR_E2450) | The etag of handleCacheHeaders is not quoted |  |
| [HAMUR_E2451](/errors/HAMUR_E2451) | The modifiedTime of handleCacheHeaders is not a date |  |
| [HAMUR_E2452](/errors/HAMUR_E2452) | fromWebHandler has no base for a route without a catch-all |  |
| [HAMUR_E2453](/errors/HAMUR_E2453) | fromWebHandler is not given a fetch function |  |
| [HAMUR_E2454](/errors/HAMUR_E2454) | The base of fromWebHandler is not a path |  |
| [HAMUR_E2455](/errors/HAMUR_E2455) | A call needs an event in a task |  |
| [HAMUR_E2456](/errors/HAMUR_E2456) | noStore or bypassCache is called with no event |  |
| [HAMUR_E2457](/errors/HAMUR_E2457) | useRuntimeConfig is read before the first request without an event |  |
| [HAMUR_E2458](/errors/HAMUR_E2458) | A cache tag uses a prefix Hamur keeps |  |
| [HAMUR_E2459](/errors/HAMUR_E2459) | An entity is given twice to the authorizer |  |
| [HAMUR_E2460](/errors/HAMUR_E2460) | A policy template has no value for a slot |  |
| [HAMUR_E2461](/errors/HAMUR_E2461) | A value of a policy is not a Cedar value |  |
| [HAMUR_E2462](/errors/HAMUR_E2462) | The logger is given a level it does not know |  |
| [HAMUR_E2463](/errors/HAMUR_E2463) | A cookie with a __Host- or __Secure- prefix breaks the prefix rules |  |
| [HAMUR_E2464](/errors/HAMUR_E2464) | A cookie name is not valid |  |
| [HAMUR_E2465](/errors/HAMUR_E2465) | A cookie option is not valid |  |
| [HAMUR_E2466](/errors/HAMUR_E2466) | The expires date of a cookie is not valid |  |
| [HAMUR_E2467](/errors/HAMUR_E2467) | A function inlined into a page script has no source |  |
| [HAMUR_E2468](/errors/HAMUR_E2468) | A function inlined into a page script reads its closure |  |
| [HAMUR_E2469](/errors/HAMUR_E2469) | app/reroute.ts returns a URL outside the app |  |
| [HAMUR_E2470](/errors/HAMUR_E2470) | A routeRules key starts with a method written wrongly |  |
| [HAMUR_E2471](/errors/HAMUR_E2471) | A route rule pattern is not valid |  |
| [HAMUR_E2472](/errors/HAMUR_E2472) | HAMUR_SITE_URL is not an origin |  |
| [HAMUR_E2473](/errors/HAMUR_E2473) | A response status code is not valid |  |
| [HAMUR_E2474](/errors/HAMUR_E2474) | A response status text holds a control character |  |
| [HAMUR_E2475](/errors/HAMUR_E2475) | A redirect target has a scheme that is not http or https |  |
| [HAMUR_E2476](/errors/HAMUR_E2476) | A rewrite target is not a path of the app |  |
| [HAMUR_E2477](/errors/HAMUR_E2477) | defineStorageDriver is given no driver |  |
| [HAMUR_E2478](/errors/HAMUR_E2478) | defineStorageDriver is given no presets |  |
| [HAMUR_E2479](/errors/HAMUR_E2479) | A payload type name is not valid |  |
| [HAMUR_E2480](/errors/HAMUR_E2480) | A transport entry has no encode and decode |  |
| [HAMUR_E2481](/errors/HAMUR_E2481) | A value cannot be serialized |  |
| [HAMUR_E2482](/errors/HAMUR_E2482) | A route rule target reads an env value that is not a URL |  |
| [HAMUR_E2483](/errors/HAMUR_E2483) | A draft mode cookie lifetime is not usable |  |
| [HAMUR_E2484](/errors/HAMUR_E2484) | Draft mode has no app key |  |
| [HAMUR_E2485](/errors/HAMUR_E2485) | Draft mode is used outside a request |  |
| [HAMUR_E2486](/errors/HAMUR_E2486) | bypassCache runs after the cache was looked up |  |
| [HAMUR_W2487](/errors/HAMUR_W2487) | Bun's ahead-of-time compiler warns about the server |  |
| [HAMUR_E2488](/errors/HAMUR_E2488) | A handler's call goes on after it was answered |  |
| [HAMUR_E2489](/errors/HAMUR_E2489) | The platform of the preset offers no stable Node that Hamur runs on |  |
| [HAMUR_E2490](/errors/HAMUR_E2490) | A handler answers rewrite() |  |
| [HAMUR_E2491](/errors/HAMUR_E2491) | A handler comes from another copy of Hamur |  |
| [HAMUR_W2492](/errors/HAMUR_W2492) | Two metrics have the same Prometheus name |  |

## Client and shared app code (3001 – 3999)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_W3001](/errors/HAMUR_W3001) | A page's transition meta is not a value Hamur reads |  |
| [HAMUR_W3002](/errors/HAMUR_W3002) | A page or layout transition finds no element to animate |  |
| [HAMUR_W3003](/errors/HAMUR_W3003) | A link target's scheme is not in app.linkProtocols |  |
| [HAMUR_W3004](/errors/HAMUR_W3004) | RouteAnnouncer is rendered more than once |  |
| [HAMUR_W3005](/errors/HAMUR_W3005) | A structured head entry lacks its root |  |
| [HAMUR_W3006](/errors/HAMUR_W3006) | useHeadSafe drops part of an entry |  |
| [HAMUR_W3007](/errors/HAMUR_W3007) | Async data is used inside and outside a never-hydrated component |  |
| [HAMUR_W3008](/errors/HAMUR_W3008) | A payload type has no reviver |  |
| [HAMUR_W3009](/errors/HAMUR_W3009) | A middleware name resolves through an alias | retired |
| [HAMUR_W3010](/errors/HAMUR_W3010) | A Link receives a prop that was removed |  |
| [HAMUR_W3011](/errors/HAMUR_W3011) | setPageLayout() runs during the server render |  |
| [HAMUR_W3012](/errors/HAMUR_W3012) | disableScrollHandling() is called outside a navigation |  |
| [HAMUR_W3013](/errors/HAMUR_W3013) | navigateTo() open is used on the server |  |
| [HAMUR_W3014](/errors/HAMUR_W3014) | A link matches no page or server route |  |
| [HAMUR_E3015](/errors/HAMUR_E3015) | A navigation target's scheme is not in app.linkProtocols |  |
| [HAMUR_W3016](/errors/HAMUR_W3016) | setPageLayout() runs after its route middleware ended |  |
| [HAMUR_W3017](/errors/HAMUR_W3017) | createError() receives an option that was removed |  |
| [HAMUR_E3018](/errors/HAMUR_E3018) | fail() is given a status outside 400–499 |  |
| [HAMUR_E3019](/errors/HAMUR_E3019) | A function needs the app context on the server |  |
| [HAMUR_E3020](/errors/HAMUR_E3020) | A readonly cookie is set |  |
| [HAMUR_E3021](/errors/HAMUR_E3021) | A signed cookie is set in the browser |  |
| [HAMUR_E3022](/errors/HAMUR_E3022) | A dev event has a name or data Hamur cannot send |  |
| [HAMUR_E3023](/errors/HAMUR_E3023) | createError() is given a statusText with a line break |  |
| [HAMUR_E3024](/errors/HAMUR_E3024) | form.for() is given an empty key |  |
| [HAMUR_E3025](/errors/HAMUR_E3025) | A GraphQL mutation or subscription is sent with GET |  |
| [HAMUR_E3026](/errors/HAMUR_E3026) | A head attribute has an invalid name |  |
| [HAMUR_E3027](/errors/HAMUR_E3027) | head.apply() has no document |  |
| [HAMUR_E3028](/errors/HAMUR_E3028) | A time option is not a number of milliseconds |  |
| [HAMUR_E3029](/errors/HAMUR_E3029) | A useHydration key is used twice |  |
| [HAMUR_E3030](/errors/HAMUR_E3030) | An island's props or options cannot be serialized |  |
| [HAMUR_E3031](/errors/HAMUR_E3031) | An island's on is not a directive Hamur has |  |
| [HAMUR_E3032](/errors/HAMUR_E3032) | An island's media is not a media query string |  |
| [HAMUR_E3033](/errors/HAMUR_E3033) | An island's persist options are not valid |  |
| [HAMUR_E3034](/errors/HAMUR_E3034) | An island is rendered on a fully hydrated page |  |
| [HAMUR_E3035](/errors/HAMUR_E3035) | An island component is outside app/islands/ |  |
| [HAMUR_E3036](/errors/HAMUR_E3036) | An island with children has on="only" |  |
| [HAMUR_E3037](/errors/HAMUR_E3037) | Two islands of a page share a persist id |  |
| [HAMUR_E3038](/errors/HAMUR_E3038) | An island's library is not in experimental.islandLibraries |  |
| [HAMUR_E3039](/errors/HAMUR_E3039) | A page's serialization export is not a mode | retired |
| [HAMUR_E3040](/errors/HAMUR_E3040) | A navigation names a route that does not exist |  |
| [HAMUR_E3041](/errors/HAMUR_E3041) | A route middleware is not a function |  |
| [HAMUR_E3042](/errors/HAMUR_E3042) | The history state cannot be kept |  |
| [HAMUR_E3043](/errors/HAMUR_E3043) | A viewTransition option is not a boolean or { types } |  |
| [HAMUR_E3044](/errors/HAMUR_E3044) | usePoll() is given an interval it cannot run |  |
| [HAMUR_E3045](/errors/HAMUR_E3045) | A param matcher does not return a boolean |  |
| [HAMUR_E3046](/errors/HAMUR_E3046) | A param names a matcher that is not registered |  |
| [HAMUR_E3047](/errors/HAMUR_E3047) | A payload type name is already registered |  |
| [HAMUR_E3048](/errors/HAMUR_E3048) | A payload type is registered without a function |  |
| [HAMUR_E3049](/errors/HAMUR_E3049) | An app plugin does not export a plugin |  |
| [HAMUR_E3050](/errors/HAMUR_E3050) | Two app plugins have one name |  |
| [HAMUR_E3051](/errors/HAMUR_E3051) | An app plugin depends on a plugin that is not registered |  |
| [HAMUR_E3052](/errors/HAMUR_E3052) | App plugins depend on each other |  |
| [HAMUR_E3053](/errors/HAMUR_E3053) | An app plugin provides a key the app context already has |  |
| [HAMUR_E3054](/errors/HAMUR_E3054) | A function that runs in the browser only is called on the server |  |
| [HAMUR_E3055](/errors/HAMUR_E3055) | A serverOnly or clientOnly function is called on the other side |  |
| [HAMUR_E3056](/errors/HAMUR_E3056) | A set-cookie response header is removed |  |
| [HAMUR_E3057](/errors/HAMUR_E3057) | A route context is created twice |  |
| [HAMUR_E3058](/errors/HAMUR_E3058) | A route context has no value |  |
| [HAMUR_E3059](/errors/HAMUR_E3059) | navigate({ query }) is called with no page on screen |  |
| [HAMUR_E3060](/errors/HAMUR_E3060) | A page, layout, template or not-found module has no default export |  |
| [HAMUR_E3061](/errors/HAMUR_E3061) | A page's params or search export is not a Standard Schema |  |
| [HAMUR_E3062](/errors/HAMUR_E3062) | A page's search schema does not output an object |  |
| [HAMUR_E3063](/errors/HAMUR_E3063) | A page's meta.validate is not a function or returns the wrong type |  |
| [HAMUR_E3064](/errors/HAMUR_E3064) | defineSearchCodec is given something that is not a codec |  |
| [HAMUR_E3065](/errors/HAMUR_E3065) | A server component is given children |  |
| [HAMUR_E3066](/errors/HAMUR_E3066) | A function that takes a handler or a key is given neither |  |
| [HAMUR_E3067](/errors/HAMUR_E3067) | A Form action is not a POST handler |  |
| [HAMUR_E3068](/errors/HAMUR_E3068) | A sendContext is larger than the limit |  |
| [HAMUR_E3069](/errors/HAMUR_E3069) | A server island is rendered that the page does not list |  |
| [HAMUR_E3070](/errors/HAMUR_E3070) | useState() is called without a key |  |
| [HAMUR_E3071](/errors/HAMUR_E3071) | Time is given a date it cannot read |  |
| [HAMUR_E3072](/errors/HAMUR_E3072) | Time is given a relativeInterval it cannot use |  |
| [HAMUR_E3073](/errors/HAMUR_E3073) | transitionName() is given something that is not a CSS identifier |  |
| [HAMUR_E3074](/errors/HAMUR_E3074) | A WebMCP tool's inputSchema has no JSON Schema |  |
| [HAMUR_E3075](/errors/HAMUR_E3075) | An island the server bundle holds only for on="only" is rendered otherwise |  |
| [HAMUR_E3076](/errors/HAMUR_E3076) | A $fetch response is over maxBytes |  |
| [HAMUR_E3077](/errors/HAMUR_E3077) | An island entry reads IslandContext.app although its adapter sets islandApp: false |  |
| [HAMUR_E3078](/errors/HAMUR_E3078) | The default export of a page script is not a function |  |
| [HAMUR_E3079](/errors/HAMUR_E3079) | A location is none of the three forms |  |
| [HAMUR_E3080](/errors/HAMUR_E3080) | A Markdown component has no default export |  |
| [HAMUR_E3081](/errors/HAMUR_E3081) | useData(reads) is called where it gives no data yet | retired |
| [HAMUR_E3082](/errors/HAMUR_E3082) | No level on screen has the reads given to useData |  |
| [HAMUR_E3083](/errors/HAMUR_E3083) | A pending, error or not-found component asks for the data of its page |  |
| [HAMUR_E3084](/errors/HAMUR_E3084) | A layout picked at run time reads a param the page does not have |  |
| [HAMUR_E3085](/errors/HAMUR_E3085) | Code calls the handler that lists the paths of a page |  |
| [HAMUR_W3086](/errors/HAMUR_W3086) | useSeoMeta ignores an unknown key |  |
| [HAMUR_E3087](/errors/HAMUR_E3087) | A fetch key cannot be made from the request body |  |

## @hamur/adapter-react (4001 – 4100)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E4001](/errors/HAMUR_E4001) | A React hook or component of Hamur is used outside a Hamur app |  |
| [HAMUR_E4002](/errors/HAMUR_E4002) | A React Link to a named route is rendered in an island |  |

## @hamur/adapter-vue (4101 – 4200)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E4101](/errors/HAMUR_E4101) | A Vue `<style>` block has a lang the adapter does not support |  |
| [HAMUR_E4102](/errors/HAMUR_E4102) | A Vue `<style>` block needs the @hamur/css module |  |
| [HAMUR_E4103](/errors/HAMUR_E4103) | A Vue `<style src>` file is not found |  |
| [HAMUR_E4104](/errors/HAMUR_E4104) | A Vue hook or component of Hamur is used outside a Hamur app |  |
| [HAMUR_E4105](/errors/HAMUR_E4105) | A Vue Link to a named route is rendered in an island |  |
| [HAMUR_E4106](/errors/HAMUR_E4106) | useCookie of the Vue adapter runs outside a component on the server |  |

## @hamur/adapter-svelte (4201 – 4300)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E4201](/errors/HAMUR_E4201) | A Svelte `<style>` block needs the @hamur/css module |  |
| [HAMUR_E4202](/errors/HAMUR_E4202) | A Svelte hook or component of Hamur is used outside a Hamur app |  |
| [HAMUR_E4203](/errors/HAMUR_E4203) | A Svelte Link to a named route is rendered in an island |  |

## @hamur/adapter-solid (4301 – 4400)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E4301](/errors/HAMUR_E4301) | The installed Solid is not Solid 2 |  |
| [HAMUR_E4302](/errors/HAMUR_E4302) | A Solid hook or component of Hamur is used outside a Hamur app |  |
| [HAMUR_E4303](/errors/HAMUR_E4303) | A Solid Link to a named route is rendered in an island |  |
| [HAMUR_E4304](/errors/HAMUR_E4304) | A Solid Portal's children wait for data on the server |  |

## @hamur/adapter-preact (4401 – 4500)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E4401](/errors/HAMUR_E4401) | A Preact hook or component of Hamur is used outside a Hamur app |  |
| [HAMUR_E4402](/errors/HAMUR_E4402) | A Preact Link to a named route is rendered in an island |  |

## @hamur/adapter-html (4501 – 4600)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E4501](/errors/HAMUR_E4501) | An html function of Hamur is called outside a Hamur app |  |
| [HAMUR_E4502](/errors/HAMUR_E4502) | An html component does not return a string |  |
| [HAMUR_E4503](/errors/HAMUR_E4503) | The html adapter is asked to render a value that is not a component |  |

## @hamur/adapter-angular (4601 – 4700)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E4601](/errors/HAMUR_E4601) | An Angular other than major 22 is installed |  |
| [HAMUR_E4602](/errors/HAMUR_E4602) | The @angular packages are at different versions |  |
| [HAMUR_E4603](/errors/HAMUR_E4603) | The installed typescript is outside the Angular compiler's range |  |
| [HAMUR_E4604](/errors/HAMUR_E4604) | An Angular styleUrl needs the @hamur/css module |  |
| [HAMUR_E4605](/errors/HAMUR_E4605) | The Angular compiler reports problems in the app's components |  |
| [HAMUR_E4606](/errors/HAMUR_E4606) | A tsconfig file cannot be read |  |
| [HAMUR_E4607](/errors/HAMUR_E4607) | A client or server component has no file |  |
| [HAMUR_E4608](/errors/HAMUR_E4608) | A client or server component does not export a @Component class |  |
| [HAMUR_E4609](/errors/HAMUR_E4609) | A component with a :not() selector cannot be a client or server wrapper |  |
| [HAMUR_E4610](/errors/HAMUR_E4610) | An Angular inject function or component of Hamur is used outside a Hamur app |  |
| [HAMUR_E4611](/errors/HAMUR_E4611) | A Angular Link to a named route is rendered in an island |  |
| [HAMUR_E4612](/errors/HAMUR_E4612) | An Angular package in the workspace is not compiled ahead of time |  |
| [HAMUR_E4613](/errors/HAMUR_E4613) | The Angular sources are on two drives |  |

## @hamur/adapter-qwik (4701 – 4800)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E4701](/errors/HAMUR_E4701) | The installed Qwik is outside the supported range |  |
| [HAMUR_E4702](/errors/HAMUR_E4702) | The app lists @builder.io/qwik, which is Qwik 1 |  |
| [HAMUR_E4703](/errors/HAMUR_E4703) | The Qwik optimizer reports errors in a file |  |
| [HAMUR_E4704](/errors/HAMUR_E4704) | A Qwik client file uses server$ |  |
| [HAMUR_E4705](/errors/HAMUR_E4705) | The default export of a Qwik page, layout or error page is not a component$ |  |
| [HAMUR_E4706](/errors/HAMUR_E4706) | A Qwik app builds with a single or inline client bundle |  |
| [HAMUR_E4707](/errors/HAMUR_E4707) | A Qwik hook of Hamur is used outside a Hamur app |  |
| [HAMUR_E4708](/errors/HAMUR_E4708) | A Qwik Link to a named route is rendered where the app has no route table |  |
| [HAMUR_E4709](/errors/HAMUR_E4709) | A Qwik useHead() receives a titleTemplate that is a function |  |
| [HAMUR_E4710](/errors/HAMUR_E4710) | @hamur/adapter-qwik/manifest is imported outside a Hamur build |  |
| [HAMUR_E4711](/errors/HAMUR_E4711) | Qwik's Catch or Pending is used in a render that sends no script |  |
| [HAMUR_E4712](/errors/HAMUR_E4712) | A Qwik page's data holds a value Qwik cannot serialize |  |

## @hamur/alpine (5001 – 5100)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E5001](/errors/HAMUR_E5001) | alpine.entrypoint is not a string |  |
| [HAMUR_E5002](/errors/HAMUR_E5002) | alpine.entrypoint names a file that does not exist |  |

## @hamur/auth (5101 – 5200)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E5101](/errors/HAMUR_E5101) | An auth option has an invalid value |  |
| [HAMUR_E5102](/errors/HAMUR_E5102) | auth.session.storage names a storage that is not mounted |  |
| [HAMUR_E5103](/errors/HAMUR_E5103) | A single-use token store cannot run in this build |  |
| [HAMUR_W5104](/errors/HAMUR_W5104) | auth.session.password is a literal in the config |  |
| [HAMUR_W5105](/errors/HAMUR_W5105) | .env holds HAMUR_KEY and is not ignored by git |  |
| [HAMUR_W5106](/errors/HAMUR_W5106) | The single-use token store keeps tokens in one process |  |
| [HAMUR_E5107](/errors/HAMUR_E5107) | sendAuthLink is used without @hamur/mail |  |
| [HAMUR_E5108](/errors/HAMUR_E5108) | auth.accessTokens is set without @hamur/db |  |
| [HAMUR_E5109](/errors/HAMUR_E5109) | The access_tokens table is missing or lacks a column | retired |
| [HAMUR_E5110](/errors/HAMUR_E5110) | A function of @hamur/auth got an invalid argument |  |
| [HAMUR_E5111](/errors/HAMUR_E5111) | A function of @hamur/auth needs an option that is not set |  |
| [HAMUR_E5112](/errors/HAMUR_E5112) | A callback of a @hamur/auth handler returned the wrong shape |  |
| [HAMUR_E5113](/errors/HAMUR_E5113) | oauthHandler with form_post runs under hamur dev without https |  |
| [HAMUR_E5114](/errors/HAMUR_E5114) | oauthHandler with form_post has no origin check that allows the provider |  |
| [HAMUR_E5115](/errors/HAMUR_E5115) | requireAccessToken is used without auth.accessTokens.user |  |
| [HAMUR_E5116](/errors/HAMUR_E5116) | The session user has no id an access token can use |  |
| [HAMUR_E5117](/errors/HAMUR_E5117) | requireAccessToken is used on a cached or prerendered route |  |
| [HAMUR_E5118](/errors/HAMUR_E5118) | The user session is written in a request with an access token |  |
| [HAMUR_E5119](/errors/HAMUR_E5119) | The user session is written in a WebSocket hook |  |
| [HAMUR_E5120](/errors/HAMUR_E5120) | WebAuthn has no rpID in production |  |
| [HAMUR_E5121](/errors/HAMUR_E5121) | HAMUR_KEY is not set |  |
| [HAMUR_E5122](/errors/HAMUR_E5122) | A single-use feature has no session storage mount |  |
| [HAMUR_E5123](/errors/HAMUR_E5123) | An auth option has an invalid value (wrong value without the value) |  |
| [HAMUR_E5124](/errors/HAMUR_E5124) | An auth option has an invalid value (missing requirement) |  |
| [HAMUR_E5125](/errors/HAMUR_E5125) | An auth option has an invalid value (Cannot find auth.accessTokens.user …) |  |
| [HAMUR_E5126](/errors/HAMUR_E5126) | An auth option has an invalid value (unknown key) |  |
| [HAMUR_E5127](/errors/HAMUR_E5127) | An auth option has an invalid value (value breaks a rule) |  |
| [HAMUR_E5128](/errors/HAMUR_E5128) | An auth option has an invalid value (value not accepted) |  |
| [HAMUR_E5129](/errors/HAMUR_E5129) | An auth option has an invalid value (auth.session.cookie cannot set …; use auth.session.maxAge) |  |
| [HAMUR_E5130](/errors/HAMUR_E5130) | A function of @hamur/auth got an invalid argument (wrong value without the value) |  |
| [HAMUR_E5131](/errors/HAMUR_E5131) | A function of @hamur/auth got an invalid argument (missing requirement) |  |
| [HAMUR_E5132](/errors/HAMUR_E5132) | A function of @hamur/auth got an invalid argument (unknown key) |  |
| [HAMUR_E5133](/errors/HAMUR_E5133) | A function of @hamur/auth got an invalid argument (… takes an object) |  |
| [HAMUR_E5134](/errors/HAMUR_E5134) | A callback of a @hamur/auth handler returned the wrong shape (… must return an array of { id, transports? } with a base64url id) |  |
| [HAMUR_E5135](/errors/HAMUR_E5135) | A callback of a @hamur/auth handler returned the wrong shape (webAuthnRegister getUserHandle must return a base64url user handle of 1 to … bytes, or undefined) |  |
| [HAMUR_E5136](/errors/HAMUR_E5136) | The access_tokens table has no tenant_id column in an app with tenants |  |

## @hamur/blob (5201 – 5300)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E5201](/errors/HAMUR_E5201) | A blob option has an invalid value |  |
| [HAMUR_E5202](/errors/HAMUR_E5202) | blob.binding is already a binding of the wrangler config |  |
| [HAMUR_E5203](/errors/HAMUR_E5203) | The preset has a file system that does not keep files, and blob.driver is not set |  |
| [HAMUR_E5204](/errors/HAMUR_E5204) | The cloudflare-r2 blob driver is used under hamur dev |  |
| [HAMUR_E5205](/errors/HAMUR_E5205) | A blob driver cannot run on the preset |  |
| [HAMUR_E5206](/errors/HAMUR_E5206) | The wrangler config does not declare the R2 binding of the blob driver |  |
| [HAMUR_E5207](/errors/HAMUR_E5207) | A blob function got an invalid argument |  |
| [HAMUR_E5208](/errors/HAMUR_E5208) | The s3 blob driver has no setting |  |
| [HAMUR_E5209](/errors/HAMUR_E5209) | The R2 binding of the blob driver is not in env |  |
| [HAMUR_E5210](/errors/HAMUR_E5210) | handleMultipartUpload needs direct: true on this preset |  |
| [HAMUR_E5211](/errors/HAMUR_E5211) | handleMultipartUpload with direct: true needs the s3 driver |  |
| [HAMUR_E5212](/errors/HAMUR_E5212) | The preset has no blob driver and blob.driver is not set |  |
| [HAMUR_E5213](/errors/HAMUR_E5213) | The cloudflare-r2 blob driver is used in the prerender |  |
| [HAMUR_E5214](/errors/HAMUR_E5214) | A blob function got an invalid argument (Invalid blob list cursor …) |  |
| [HAMUR_E5215](/errors/HAMUR_E5215) | A blob function got an invalid argument (wrong value without the value) |  |
| [HAMUR_E5216](/errors/HAMUR_E5216) | A blob function got an invalid argument (Invalid customMetadata key …: use a-z, 0-9 and "-") |  |
| [HAMUR_E5217](/errors/HAMUR_E5217) | A blob function got an invalid argument (Invalid customMetadata value for …: use printable ASCII with no leading or trailing space) |  |
| [HAMUR_E5218](/errors/HAMUR_E5218) | A blob function got an invalid argument (customMetadata is … bytes; keys and values together may hold at most … (S3's limit)) |  |
| [HAMUR_E5219](/errors/HAMUR_E5219) | A blob function got an invalid argument (Invalid blob content type …: use one type/subtype with optional ; parameters) |  |
| [HAMUR_E5220](/errors/HAMUR_E5220) | A blob function got an invalid argument (blob put takes a string, ArrayBuffer, Uint8Array, Blob or ReadableStream body) |  |
| [HAMUR_E5221](/errors/HAMUR_E5221) | A blob function got an invalid argument (presign contentType is signed on a PUT only: a GET sends no body) |  |
| [HAMUR_E5222](/errors/HAMUR_E5222) | A blob function got an invalid argument (Invalid presign content type …: pass …, the form that is signed) |  |
| [HAMUR_E5223](/errors/HAMUR_E5223) | A blob function got an invalid argument (missing requirement) |  |
| [HAMUR_E5224](/errors/HAMUR_E5224) | A blob option has an invalid value (unknown key) |  |
| [HAMUR_E5225](/errors/HAMUR_E5225) | A blob option has an invalid value (wrong value without the value) |  |
| [HAMUR_E5226](/errors/HAMUR_E5226) | A blob option has an invalid value (blob.dev cannot hold a dev of its own) |  |

## @hamur/content (5301 – 5400)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E5301](/errors/HAMUR_E5301) | content.config.ts is missing |  |
| [HAMUR_E5302](/errors/HAMUR_E5302) | content.config.ts has no default export of defineContentConfig |  |
| [HAMUR_E5303](/errors/HAMUR_E5303) | A collection name is not a valid name |  |
| [HAMUR_E5304](/errors/HAMUR_E5304) | A collection sets both source and loader |  |
| [HAMUR_E5305](/errors/HAMUR_E5305) | A collection sets neither source nor loader |  |
| [HAMUR_E5306](/errors/HAMUR_E5306) | A collection loader has the wrong shape |  |
| [HAMUR_E5307](/errors/HAMUR_E5307) | A collection type is neither page nor data |  |
| [HAMUR_E5308](/errors/HAMUR_E5308) | A live collection loader has the wrong shape |  |
| [HAMUR_E5309](/errors/HAMUR_E5309) | A live collection uses fromComponent |  |
| [HAMUR_E5310](/errors/HAMUR_E5310) | A live collection schema is not a Standard Schema |  |
| [HAMUR_E5311](/errors/HAMUR_E5311) | content transformers is not an array |  |
| [HAMUR_E5312](/errors/HAMUR_E5312) | A transformer name is not a non-empty string |  |
| [HAMUR_E5313](/errors/HAMUR_E5313) | Two transformers have one name |  |
| [HAMUR_E5314](/errors/HAMUR_E5314) | A transformer extensions is not an array of dotted extensions |  |
| [HAMUR_E5315](/errors/HAMUR_E5315) | A transformer hook is not a function |  |
| [HAMUR_E5316](/errors/HAMUR_E5316) | A transformer claims a built-in content format |  |
| [HAMUR_E5317](/errors/HAMUR_E5317) | Two transformers parse one extension |  |
| [HAMUR_E5318](/errors/HAMUR_E5318) | fromComponent gets an empty path |  |
| [HAMUR_E5319](/errors/HAMUR_E5319) | fromComponent is read outside content.config.ts |  |
| [HAMUR_E5320](/errors/HAMUR_E5320) | A fromComponent component cannot be imported at build |  |
| [HAMUR_E5321](/errors/HAMUR_E5321) | A fromComponent component is not found |  |
| [HAMUR_E5322](/errors/HAMUR_E5322) | A fromComponent component exports no propsSchema |  |
| [HAMUR_E5323](/errors/HAMUR_E5323) | content.search is not false or { collections } |  |
| [HAMUR_E5324](/errors/HAMUR_E5324) | content.search names a collection that does not exist |  |
| [HAMUR_E5325](/errors/HAMUR_E5325) | content.search names a collection that is not exposed |  |
| [HAMUR_E5326](/errors/HAMUR_E5326) | content.search names a data collection |  |
| [HAMUR_E5327](/errors/HAMUR_E5327) | content.raw is not a boolean or "body" |  |
| [HAMUR_E5328](/errors/HAMUR_E5328) | content.llms has the wrong shape |  |
| [HAMUR_E5329](/errors/HAMUR_E5329) | content.llms is set without site.url |  |
| [HAMUR_E5330](/errors/HAMUR_E5330) | A content.llms section names a collection that does not exist |  |
| [HAMUR_E5331](/errors/HAMUR_E5331) | A content.llms section names a data collection |  |
| [HAMUR_E5332](/errors/HAMUR_E5332) | content.clientQuery is neither api nor local |  |
| [HAMUR_E5333](/errors/HAMUR_E5333) | content.clientQuery api is set with a static preset |  |
| [HAMUR_E5334](/errors/HAMUR_E5334) | content.prerender is not a boolean |  |
| [HAMUR_E5335](/errors/HAMUR_E5335) | A content.api option has an invalid value |  |
| [HAMUR_E5336](/errors/HAMUR_E5336) | content.api.rest is on with a static preset |  |
| [HAMUR_E5337](/errors/HAMUR_E5337) | content.api.graphql is on without server.graphql |  |
| [HAMUR_E5338](/errors/HAMUR_E5338) | content.chunkSize is not a positive integer |  |
| [HAMUR_E5339](/errors/HAMUR_E5339) | Two generated GraphQL types have one name |  |
| [HAMUR_E5340](/errors/HAMUR_E5340) | Two collections have one GraphQL Query field |  |
| [HAMUR_E5341](/errors/HAMUR_E5341) | A generated GraphQL type has the name of a collection's type |  |
| [HAMUR_E5342](/errors/HAMUR_E5342) | A content.csv option has an invalid value |  |
| [HAMUR_E5343](/errors/HAMUR_E5343) | A schema output is not JSON |  |
| [HAMUR_E5344](/errors/HAMUR_E5344) | A content entry fails its collection schema |  |
| [HAMUR_E5345](/errors/HAMUR_E5345) | A schema output is not an object |  |
| [HAMUR_E5346](/errors/HAMUR_E5346) | A content field name is reserved |  |
| [HAMUR_E5347](/errors/HAMUR_E5347) | A content transformer fails |  |
| [HAMUR_E5348](/errors/HAMUR_E5348) | A content transformer returns no object |  |
| [HAMUR_E5349](/errors/HAMUR_E5349) | A content:file:afterParse hook fails |  |
| [HAMUR_E5350](/errors/HAMUR_E5350) | A data entry is not an object |  |
| [HAMUR_E5351](/errors/HAMUR_E5351) | A content:file:beforeParse hook fails |  |
| [HAMUR_E5352](/errors/HAMUR_E5352) | A content:file:beforeParse hook leaves a body that is not a string |  |
| [HAMUR_E5353](/errors/HAMUR_E5353) | A content loader fails |  |
| [HAMUR_E5354](/errors/HAMUR_E5354) | Two content files have one path |  |
| [HAMUR_E5355](/errors/HAMUR_E5355) | A content file has a format that is not supported |  |
| [HAMUR_E5356](/errors/HAMUR_E5356) | A page collection file holds several documents |  |
| [HAMUR_E5357](/errors/HAMUR_E5357) | A content file holds the wrong kind of value |  |
| [HAMUR_E5358](/errors/HAMUR_E5358) | A data file is not found |  |
| [HAMUR_E5359](/errors/HAMUR_E5359) | A content data file has a syntax error |  |
| [HAMUR_E5360](/errors/HAMUR_E5360) | A csv row has another field count than its header |  |
| [HAMUR_E5361](/errors/HAMUR_E5361) | A content source repository is not a GitHub or GitLab URL |  |
| [HAMUR_E5362](/errors/HAMUR_E5362) | A repository archive is larger than its limit once unpacked |  |
| [HAMUR_E5363](/errors/HAMUR_E5363) | A repository archive cannot be read |  |
| [HAMUR_E5364](/errors/HAMUR_E5364) | A repository archive entry leaves the repository |  |
| [HAMUR_E5365](/errors/HAMUR_E5365) | A git source sets both branch and tag |  |
| [HAMUR_E5366](/errors/HAMUR_E5366) | A repository cannot be fetched and has no cached copy |  |
| [HAMUR_E5367](/errors/HAMUR_E5367) | A repository archive cannot be fetched |  |
| [HAMUR_E5368](/errors/HAMUR_E5368) | The cached copy of a repository is missing |  |
| [HAMUR_W5369](/errors/HAMUR_W5369) | A collection schema has no JSON Schema for the editor |  |
| [HAMUR_E5370](/errors/HAMUR_E5370) | A collection matches an .mdx file |  |
| [HAMUR_E5371](/errors/HAMUR_E5371) | content.api has a key that is not an option |  |
| [HAMUR_E5372](/errors/HAMUR_E5372) | A data file holds neither an array nor an object |  |
| [HAMUR_E5373](/errors/HAMUR_E5373) | A repository archive is larger than its limit when downloaded |  |
| [HAMUR_E5374](/errors/HAMUR_E5374) | useContentPage is called for a data collection |  |
| [HAMUR_E5375](/errors/HAMUR_E5375) | ContentRenderer has no value |  |
| [HAMUR_E5376](/errors/HAMUR_E5376) | A search collection is not in content.search.collections |  |
| [HAMUR_E5377](/errors/HAMUR_E5377) | renderEntry is called with an entry of a data collection |  |
| [HAMUR_E5378](/errors/HAMUR_E5378) | A live collection filter is not plain JSON |  |
| [HAMUR_E5379](/errors/HAMUR_E5379) | A name is not a live collection |  |
| [HAMUR_E5380](/errors/HAMUR_E5380) | refreshContent collections is not a list of names |  |
| [HAMUR_E5381](/errors/HAMUR_E5381) | refreshContent names an unknown collection |  |
| [HAMUR_E5382](/errors/HAMUR_E5382) | useContentPage runs without @hamur/content |  |
| [HAMUR_E5383](/errors/HAMUR_E5383) | The refresh request body is not valid |  |
| [HAMUR_E5384](/errors/HAMUR_E5384) | A search query is not a string |  |
| [HAMUR_E5385](/errors/HAMUR_E5385) | A search limit is not a non-negative integer |  |
| [HAMUR_E5386](/errors/HAMUR_E5386) | A fromComponent schema is asked to validate at run time |  |
| [HAMUR_E5387](/errors/HAMUR_E5387) | A CSV file has an unterminated quoted field |  |
| [HAMUR_E5388](/errors/HAMUR_E5388) | A CSV file has a character after a closing quote |  |
| [HAMUR_E5389](/errors/HAMUR_E5389) | A CSV file has a quote in an unquoted field |  |
| [HAMUR_E5390](/errors/HAMUR_E5390) | useSearchCollection searches on the server |  |
| [HAMUR_E5391](/errors/HAMUR_E5391) | A collection's store is not db |  |
| [HAMUR_E5392](/errors/HAMUR_E5392) | A collection with store db without @hamur/cms |  |
| [HAMUR_E5393](/errors/HAMUR_E5393) | content.clientQuery local with a collection of store db |  |
| [HAMUR_E5394](/errors/HAMUR_E5394) | content.search lists a collection of store db |  |
| [HAMUR_E5395](/errors/HAMUR_E5395) | content.raw with a page collection of store db | retired |
| [HAMUR_E5396](/errors/HAMUR_E5396) | content.llms reads a collection of store db | retired |
| [HAMUR_E5397](/errors/HAMUR_E5397) | content.prerender with a page collection of store db |  |
| [HAMUR_E5398](/errors/HAMUR_E5398) | A collection sets both store db and loader |  |
| [HAMUR_E5399](/errors/HAMUR_E5399) | The read of a collection cannot be kept |  |
| [HAMUR_E5400](/errors/HAMUR_E5400) | A closed collection would be written for every visitor |  |

## @hamur/css (5401 – 5500)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E5401](/errors/HAMUR_E5401) | css names a compiler Hamur does not know |  |
| [HAMUR_E5402](/errors/HAMUR_E5402) | A css language entry is not an object |  |
| [HAMUR_E5403](/errors/HAMUR_E5403) | css additionalData is not a string or a function |  |
| [HAMUR_E5404](/errors/HAMUR_E5404) | css loadPaths is not an array of strings |  |
| [HAMUR_E5405](/errors/HAMUR_E5405) | css.postcss is not a boolean or an object |  |
| [HAMUR_E5406](/errors/HAMUR_E5406) | css.postcss.config is not a string |  |
| [HAMUR_E5407](/errors/HAMUR_E5407) | css.postcss.plugins is not an array |  |
| [HAMUR_E5408](/errors/HAMUR_E5408) | The PostCSS config file cannot be found |  |
| [HAMUR_E5409](/errors/HAMUR_E5409) | A style compiler is not installed in the app |  |
| [HAMUR_E5410](/errors/HAMUR_E5410) | A PostCSS config plugin is not installed in the app |  |
| [HAMUR_W5411](/errors/HAMUR_W5411) | css.postcss is on without plugins |  |
| [HAMUR_W5412](/errors/HAMUR_W5412) | A PostCSS plugin does what Bun's CSS bundler already does |  |
| [HAMUR_E5413](/errors/HAMUR_E5413) | A style block has a language the module does not compile |  |

## @hamur/db (5501 – 5600)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E5501](/errors/HAMUR_E5501) | hamur db runs in an app without db() in use |  |
| [HAMUR_E5502](/errors/HAMUR_E5502) | hamur db names a connection the config does not set |  |
| [HAMUR_E5503](/errors/HAMUR_E5503) | hamur db new has no migration name |  |
| [HAMUR_E5504](/errors/HAMUR_E5504) | A migration name holds characters other than a-z, 0-9 and _ |  |
| [HAMUR_E5505](/errors/HAMUR_E5505) | A db option has an invalid value |  |
| [HAMUR_E5506](/errors/HAMUR_E5506) | A migration file is not named `<number>_<name>.sql` |  |
| [HAMUR_E5507](/errors/HAMUR_E5507) | A migration is in two migration directories |  |
| [HAMUR_E5508](/errors/HAMUR_E5508) | Two migrations share a number |  |
| [HAMUR_E5509](/errors/HAMUR_E5509) | A db connection binding is already a binding of the wrangler config |  |
| [HAMUR_E5510](/errors/HAMUR_E5510) | A d1 connection is set with db.migrate build or start |  |
| [HAMUR_E5511](/errors/HAMUR_E5511) | db.migrate start is set on a preset without a server start |  |
| [HAMUR_E5512](/errors/HAMUR_E5512) | The wrangler config cannot be parsed |  |
| [HAMUR_E5513](/errors/HAMUR_E5513) | The wrangler config is not a JSON object |  |
| [HAMUR_E5514](/errors/HAMUR_E5514) | cloudflare.env is not an environment of wrangler.json |  |
| [HAMUR_E5515](/errors/HAMUR_E5515) | A db connection names a client file that cannot be found |  |
| [HAMUR_E5516](/errors/HAMUR_E5516) | A db storage mount names a connection that db.connections does not have |  |
| [HAMUR_E5517](/errors/HAMUR_E5517) | A db connection does not fit the preset |  |
| [HAMUR_E5518](/errors/HAMUR_E5518) | A database client cannot be built |  |
| [HAMUR_W5519](/errors/HAMUR_W5519) | A schema statement is not read for the Row types |  |
| [HAMUR_W5520](/errors/HAMUR_W5520) | A db connection URL holds a password |  |
| [HAMUR_E5521](/errors/HAMUR_E5521) | The db queue names a connection that db.connections does not have |  |
| [HAMUR_E5522](/errors/HAMUR_E5522) | The db queue is set without @hamur/db |  |
| [HAMUR_E5523](/errors/HAMUR_E5523) | hamur task retry names no failed run |  |
| [HAMUR_E5524](/errors/HAMUR_E5524) | hamur task retry names a run that still holds its lock |  |
| [HAMUR_E5525](/errors/HAMUR_E5525) | A db factory file does not fit the migrations |  |
| [HAMUR_E5526](/errors/HAMUR_E5526) | A db function got an invalid argument |  |
| [HAMUR_E5527](/errors/HAMUR_E5527) | A db connector needs an option that is not set |  |
| [HAMUR_E5528](/errors/HAMUR_E5528) | A db connection url reads an env variable that is not set |  |
| [HAMUR_E5529](/errors/HAMUR_E5529) | The app names a database that db.connections does not have |  |
| [HAMUR_E5530](/errors/HAMUR_E5530) | A database client file does not fit the connector |  |
| [HAMUR_E5531](/errors/HAMUR_E5531) | A db connection's dialect and url differ |  |
| [HAMUR_E5532](/errors/HAMUR_E5532) | A d1 connection is opened under hamur dev |  |
| [HAMUR_E5533](/errors/HAMUR_E5533) | The D1 binding of a connection is not in env |  |
| [HAMUR_E5534](/errors/HAMUR_E5534) | Migrations of a d1 connection are run by the app |  |
| [HAMUR_E5535](/errors/HAMUR_E5535) | db.transaction is used on d1 |  |
| [HAMUR_E5536](/errors/HAMUR_E5536) | A db call is made where its transaction does not allow it |  |
| [HAMUR_E5537](/errors/HAMUR_E5537) | A database is used after it was closed |  |
| [HAMUR_E5538](/errors/HAMUR_E5538) | An applied migration was renamed or a new one is numbered below it |  |
| [HAMUR_E5539](/errors/HAMUR_E5539) | A migration failed |  |
| [HAMUR_E5540](/errors/HAMUR_E5540) | A db table has no factory |  |
| [HAMUR_E5541](/errors/HAMUR_E5541) | A db factory file does not export defineFactory |  |
| [HAMUR_E5542](/errors/HAMUR_E5542) | A database client file does not fit the connector (The database client of … has no query(text, params); return { query, reserve?, end? } from defineDatabaseClient) |  |
| [HAMUR_E5543](/errors/HAMUR_E5543) | A database client file does not fit the connector (The database client of … returned no rows array from query(); return { rows, changes?, lastInsertId? }) |  |
| [HAMUR_E5544](/errors/HAMUR_E5544) | A database client file does not fit the connector (… a client with reserve(); the client of … has none) |  |
| [HAMUR_E5545](/errors/HAMUR_E5545) | A db option has an invalid value (wrong value without the value) |  |
| [HAMUR_E5546](/errors/HAMUR_E5546) | A db option has an invalid value (….dev is not allowed; a dev connection has no dev of its own) |  |
| [HAMUR_E5547](/errors/HAMUR_E5547) | A db option has an invalid value (….path is required for the … connector) |  |
| [HAMUR_E5548](/errors/HAMUR_E5548) | A db option has an invalid value (….dialect is required for the client connector) |  |
| [HAMUR_E5549](/errors/HAMUR_E5549) | A db option has an invalid value (db has no …; connections go under db.connections) |  |
| [HAMUR_E5550](/errors/HAMUR_E5550) | A db option has an invalid value (db.connections[…]: a connection name holds A-Z, a-z, 0-9 and _) |  |
| [HAMUR_E5551](/errors/HAMUR_E5551) | A db function got an invalid argument (value not accepted) |  |
| [HAMUR_E5552](/errors/HAMUR_E5552) | A db function got an invalid argument (missing requirement) |  |
| [HAMUR_E5553](/errors/HAMUR_E5553) | A db function got an invalid argument (outsideTransaction takes a Database of @hamur/db) |  |
| [HAMUR_E5554](/errors/HAMUR_E5554) | A db function got an invalid argument (reserveConnection takes a Database of @hamur/db) |  |
| [HAMUR_E5555](/errors/HAMUR_E5555) | A db function got an invalid argument (batch takes queries of this database ("…"), got a value that is not a query) |  |
| [HAMUR_E5556](/errors/HAMUR_E5556) | A db function got an invalid argument (batch takes queries of this database ("…"), got one of "…") |  |
| [HAMUR_E5557](/errors/HAMUR_E5557) | A db function got an invalid argument (db.… value … is a SqlFragment made for …; this connection "…" is …) |  |
| [HAMUR_E5558](/errors/HAMUR_E5558) | A db function got an invalid argument (Invalid queue table name …) |  |
| [HAMUR_E5559](/errors/HAMUR_E5559) | A db function got an invalid argument (defineFactory takes a function (n, fake) => row) |  |
| [HAMUR_E5560](/errors/HAMUR_E5560) | A db function got an invalid argument (factory("…"): "…" is not a column name) |  |
| [HAMUR_E5561](/errors/HAMUR_E5561) | A db function got an invalid argument (factory("…").create: row … has no id to select it by; give it an id) |  |
| [HAMUR_E5562](/errors/HAMUR_E5562) | A db function got an invalid argument (fake.int takes integers) |  |
| [HAMUR_E5563](/errors/HAMUR_E5563) | A db function got an invalid argument (fake.int min must not exceed max) |  |
| [HAMUR_E5564](/errors/HAMUR_E5564) | A db function got an invalid argument (fake.float takes finite numbers) |  |
| [HAMUR_E5565](/errors/HAMUR_E5565) | A db function got an invalid argument (fake.float min must not exceed max) |  |
| [HAMUR_E5566](/errors/HAMUR_E5566) | A db function got an invalid argument (fake.date from must not be after to) |  |
| [HAMUR_E5567](/errors/HAMUR_E5567) | A db function got an invalid argument (wrong value) |  |
| [HAMUR_E5568](/errors/HAMUR_E5568) | A db function got an invalid argument (cursorQuery: "…" is a Date, which keeps milliseconds only; end orderBy with a unique column and select the timestamp as text, or order by a column that is not a  |  |
| [HAMUR_E5569](/errors/HAMUR_E5569) | A db function got an invalid argument (cursorQuery: the value of "…" cannot be put in a cursor) |  |
| [HAMUR_E5570](/errors/HAMUR_E5570) | A db function got an invalid argument (cursorQuery: the row has no "…"; select every orderBy column) |  |
| [HAMUR_E5571](/errors/HAMUR_E5571) | A db function got an invalid argument (db:migrate takes { connection?: string } (got …)) |  |
| [HAMUR_E5572](/errors/HAMUR_E5572) | A db function got an invalid argument (Invalid db storage table name …) |  |
| [HAMUR_E5573](/errors/HAMUR_E5573) | A db function got an invalid argument (db storage key … is too long: … bytes with its mount and a trailing "$", the limit is …) |  |
| [HAMUR_E5574](/errors/HAMUR_E5574) | A db call is made where its transaction does not allow it (tx.… was called after its transaction ended; run it inside the transaction function) |  |
| [HAMUR_E5575](/errors/HAMUR_E5575) | A db call is made where its transaction does not allow it (Database "…" has one connection, which db.transaction holds; a storage call on it inside the transaction would wait for the transaction. Use  |  |
| [HAMUR_E5576](/errors/HAMUR_E5576) | A db call is made where its transaction does not allow it (transaction cannot be nested; use the tx argument) |  |
| [HAMUR_E5577](/errors/HAMUR_E5577) | A db call is made where its transaction does not allow it (transaction returned a query it did not await; await it inside the transaction function) |  |
| [HAMUR_E5578](/errors/HAMUR_E5578) | A db call is made where its transaction does not allow it (transaction was rolled back: a statement in it failed, which aborts a postgres transaction; let the error end the transaction function, or ru |  |
| [HAMUR_E5579](/errors/HAMUR_E5579) | An applied migration was renamed or a new one is numbered below it (Migration … is numbered below …, which is already applied; renumber it after …) |  |
| [HAMUR_E5580](/errors/HAMUR_E5580) | A db connection is missing on a preset that keeps no files |  |
| [HAMUR_E5581](/errors/HAMUR_E5581) | A d1 binding is not in the wrangler config |  |
| [HAMUR_E5582](/errors/HAMUR_E5582) | A module's table needs a db connection that db.connections does not have |  |
| [HAMUR_E5583](/errors/HAMUR_E5583) | A module's table is not created by the migrations |  |
| [HAMUR_E5584](/errors/HAMUR_E5584) | A module's table lacks a column |  |
| [HAMUR_E5585](/errors/HAMUR_E5585) | The db setup found several problems |  |
| [HAMUR_E5586](/errors/HAMUR_E5586) | openDatabase names a connection of db.connections |  |
| [HAMUR_E5587](/errors/HAMUR_E5587) | openDatabase names an opened database with another connection |  |
| [HAMUR_E5588](/errors/HAMUR_E5588) | An openDatabase url does not name its database by its scheme |  |
| [HAMUR_E5589](/errors/HAMUR_E5589) | A Postgres connection does not have its searchPath |  |

## @hamur/devtools (5601 – 5700)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E5601](/errors/HAMUR_E5601) | devtools.enabled is not a boolean |  |
| [HAMUR_E5602](/errors/HAMUR_E5602) | devtools.shortcut is not a key combination |  |
| [HAMUR_E5603](/errors/HAMUR_E5603) | devtools.placement is not a known placement |  |

## @hamur/fonts (5701 – 5800)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E5701](/errors/HAMUR_E5701) | A fonts option has an invalid value |  |
| [HAMUR_E5702](/errors/HAMUR_E5702) | A font provider cannot be reached and no cached copy exists |  |
| [HAMUR_E5703](/errors/HAMUR_E5703) | A font problem is an error under fonts.throwOnError | retired |
| [HAMUR_W5704](/errors/HAMUR_W5704) | A font problem is a warning | retired |
| [HAMUR_E5705](/errors/HAMUR_E5705) | A stylesheet has an unterminated string |  |
| [HAMUR_E5706](/errors/HAMUR_E5706) | getFontData names a family that is not resolved |  |
| [HAMUR_E5707](/errors/HAMUR_E5707) | A fonts option has an invalid value (value not accepted) |  |
| [HAMUR_E5708](/errors/HAMUR_E5708) | A fonts option has an invalid value (unknown option) |  |
| [HAMUR_E5709](/errors/HAMUR_E5709) | A fonts option has an invalid value (path that does not exist) |  |
| [HAMUR_E5710](/errors/HAMUR_E5710) | A fonts option has an invalid value (fonts.providers.adobe.options.id is required (the Adobe Fonts kit id)) |  |
| [HAMUR_E5711](/errors/HAMUR_E5711) | A fonts option has an invalid value (….subsets must list at least one subset) |  |
| [HAMUR_E5712](/errors/HAMUR_E5712) | A fonts option has an invalid value (… … could not be loaded: …) |  |
| [HAMUR_E5713](/errors/HAMUR_E5713) | A fonts option has an invalid value (… … must default-export { name, resolveFont } (got …)) |  |
| [HAMUR_E5714](/errors/HAMUR_E5714) | A fonts option has an invalid value (… … exports name …; the key and the name must match) |  |
| [HAMUR_E5715](/errors/HAMUR_E5715) | A fonts option has an invalid value (fonts.fallbacks.…[…] … has no metrics here (…)) |  |
| [HAMUR_E5716](/errors/HAMUR_E5716) | A fonts option has an invalid value (… … is listed twice; merge the entries) |  |
| [HAMUR_E5717](/errors/HAMUR_E5717) | A fonts option has an invalid value (… sets src and provider; src means no provider is asked) |  |
| [HAMUR_E5718](/errors/HAMUR_E5718) | A fonts option has an invalid value (….weights lists … weights for … src file…; list one weight per file) |  |
| [HAMUR_E5719](/errors/HAMUR_E5719) | A font file could not be downloaded |  |
| [HAMUR_W5720](/errors/HAMUR_W5720) | A font file could not be downloaded (warning) |  |
| [HAMUR_E5721](/errors/HAMUR_E5721) | A font provider failed |  |
| [HAMUR_W5722](/errors/HAMUR_W5722) | A font provider failed (warning) |  |
| [HAMUR_E5723](/errors/HAMUR_E5723) | No font provider has the family |  |
| [HAMUR_W5724](/errors/HAMUR_W5724) | No font provider has the family (warning) |  |
| [HAMUR_E5725](/errors/HAMUR_E5725) | A font is CFF and glyphs cannot subset it |  |
| [HAMUR_W5726](/errors/HAMUR_W5726) | A font is CFF and glyphs cannot subset it (warning) |  |
| [HAMUR_E5727](/errors/HAMUR_E5727) | A variable font cannot be subset by glyphs |  |
| [HAMUR_W5728](/errors/HAMUR_W5728) | A variable font cannot be subset by glyphs (warning) |  |
| [HAMUR_E5729](/errors/HAMUR_E5729) | A font file has no readable cmap |  |
| [HAMUR_W5730](/errors/HAMUR_W5730) | A font file has no readable cmap (warning) |  |

## @hamur/i18n (5801 – 5900)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E5801](/errors/HAMUR_E5801) | hamur i18n runs in an app without @hamur/i18n |  |
| [HAMUR_E5802](/errors/HAMUR_E5802) | A locale domain is set with a static preset |  |
| [HAMUR_E5803](/errors/HAMUR_E5803) | A locale domain is set with app.origin |  |
| [HAMUR_E5804](/errors/HAMUR_E5804) | A locale domain is set with an isr route rule |  |
| [HAMUR_E5805](/errors/HAMUR_E5805) | i18n.catalog is set with a static preset |  |
| [HAMUR_E5806](/errors/HAMUR_E5806) | An i18n option has an invalid value |  |
| [HAMUR_E5807](/errors/HAMUR_E5807) | A locale message has a syntax error |  |
| [HAMUR_E5808](/errors/HAMUR_E5808) | A message argument is used as two types |  |
| [HAMUR_E5809](/errors/HAMUR_E5809) | A locale file key is empty |  |
| [HAMUR_E5810](/errors/HAMUR_E5810) | A locale file value is neither a string nor an object |  |
| [HAMUR_E5811](/errors/HAMUR_E5811) | A locale file is not a JSON object |  |
| [HAMUR_E5812](/errors/HAMUR_E5812) | A locale file is not valid JSON |  |
| [HAMUR_E5813](/errors/HAMUR_E5813) | A locale file defines a key twice |  |
| [HAMUR_E5814](/errors/HAMUR_E5814) | The i18n.catalog file does not exist |  |
| [HAMUR_E5815](/errors/HAMUR_E5815) | The i18n.catalog file does not export defineCatalog |  |
| [HAMUR_E5816](/errors/HAMUR_E5816) | A route name contains the route-copy separator |  |
| [HAMUR_E5817](/errors/HAMUR_E5817) | i18n.pages names a route that does not exist |  |
| [HAMUR_E5818](/errors/HAMUR_E5818) | i18n.pages names a locale that is not in i18n.locales |  |
| [HAMUR_E5819](/errors/HAMUR_E5819) | An i18n.pages path is not a route path |  |
| [HAMUR_E5820](/errors/HAMUR_E5820) | An i18n.pages path does not keep the params of its route |  |
| [HAMUR_E5821](/errors/HAMUR_E5821) | Two localized route copies have one path |  |
| [HAMUR_E5822](/errors/HAMUR_E5822) | A message key has an empty segment |  |
| [HAMUR_E5823](/errors/HAMUR_E5823) | A message key is added under a message |  |
| [HAMUR_E5824](/errors/HAMUR_E5824) | A message key is added over a group of messages |  |
| [HAMUR_E5825](/errors/HAMUR_E5825) | hamur i18n extract gets --check and --prune together |  |
| [HAMUR_E5826](/errors/HAMUR_E5826) | hamur i18n extract --prune finds dynamic keys |  |
| [HAMUR_E5827](/errors/HAMUR_E5827) | A locale message has a tag the default locale's message lacks |  |
| [HAMUR_E5828](/errors/HAMUR_E5828) | A locale message has an argument the default locale's message lacks |  |
| [HAMUR_E5829](/errors/HAMUR_E5829) | A locale message argument has another type than the default locale's |  |
| [HAMUR_W5830](/errors/HAMUR_W5830) | A locale file's keys differ from the default locale's |  |
| [HAMUR_W5831](/errors/HAMUR_W5831) | The i18n build finds a locale file or message key it cannot use fully |  |
| [HAMUR_W5832](/errors/HAMUR_W5832) | The root path is prerendered, so detect.redirect "root" never runs |  |
| [HAMUR_W5833](/errors/HAMUR_W5833) | site.url is not set, so i18n writes no hreflang or canonical links |  |
| [HAMUR_W5834](/errors/HAMUR_W5834) | no_prefix prerenders only the default locale |  |
| [HAMUR_E5835](/errors/HAMUR_E5835) | A locale file key contains a dot |  |
| [HAMUR_E5836](/errors/HAMUR_E5836) | useI18n runs without @hamur/i18n |  |
| [HAMUR_E5837](/errors/HAMUR_E5837) | useTranslation runs before the i18n app plugin | retired |
| [HAMUR_E5838](/errors/HAMUR_E5838) | The file of i18n.catalog has no defineCatalog default export |  |
| [HAMUR_E5839](/errors/HAMUR_E5839) | defineCatalog has no load function |  |
| [HAMUR_E5840](/errors/HAMUR_E5840) | defineCatalog ttl is not a positive number |  |
| [HAMUR_E5841](/errors/HAMUR_E5841) | A catalog load returned something that is not an object |  |
| [HAMUR_E5842](/errors/HAMUR_E5842) | A locale code is not in i18n.locales |  |
| [HAMUR_E5843](/errors/HAMUR_E5843) | The value is not an i18n runtime |  |
| [HAMUR_E5844](/errors/HAMUR_E5844) | An i18n function needs the app's i18n |  |
| [HAMUR_E5845](/errors/HAMUR_E5845) | A route name is not a localized route |  |
| [HAMUR_E5846](/errors/HAMUR_E5846) | An absolute locale path has no origin |  |
| [HAMUR_E5847](/errors/HAMUR_E5847) | setLocale has no navigator |  |
| [HAMUR_E5848](/errors/HAMUR_E5848) | A route has no path in a locale |  |
| [HAMUR_E5849](/errors/HAMUR_E5849) | A localized route path is missing a param |  |
| [HAMUR_E5850](/errors/HAMUR_E5850) | A locale's messages are not loaded |  |
| [HAMUR_E5851](/errors/HAMUR_E5851) | An i18n option has an invalid value (wrong value) |  |
| [HAMUR_E5852](/errors/HAMUR_E5852) | An i18n option has an invalid value (value breaks a rule) |  |
| [HAMUR_E5853](/errors/HAMUR_E5853) | An i18n option has an invalid value (missing requirement) |  |
| [HAMUR_E5854](/errors/HAMUR_E5854) | An i18n option has an invalid value (wrong value without the value) |  |
| [HAMUR_E5855](/errors/HAMUR_E5855) | An i18n option has an invalid value (i18n.locales: … and … share the domain …) |  |
| [HAMUR_E5856](/errors/HAMUR_E5856) | An i18n option has an invalid value (i18n.locales[…] has no domain; set domain on every locale or none) |  |
| [HAMUR_E5857](/errors/HAMUR_E5857) | An i18n option has an invalid value (i18n.strategy cannot be set with locales[].domain; each domain serves one locale without a prefix) |  |
| [HAMUR_E5858](/errors/HAMUR_E5858) | An i18n option has an invalid value (i18n.locales must list at least one locale) |  |
| [HAMUR_E5859](/errors/HAMUR_E5859) | An i18n option has an invalid value (i18n.locales: … is listed twice) |  |
| [HAMUR_E5860](/errors/HAMUR_E5860) | An i18n option has an invalid value (i18n.fallback[…] lists … itself) |  |
| [HAMUR_E5861](/errors/HAMUR_E5861) | An i18n option has an invalid value (i18n.pages.….…: the default locale always has its page) |  |
| [HAMUR_E5862](/errors/HAMUR_E5862) | i18n.baseUrl was removed |  |

## @hamur/icon (5901 – 6000)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E5901](/errors/HAMUR_E5901) | An icon option has an invalid value |  |
| [HAMUR_E5902](/errors/HAMUR_E5902) | An icon:collections entry is not Iconify JSON |  |
| [HAMUR_E5903](/errors/HAMUR_E5903) | appConfig.icon.customize is a function | retired |
| [HAMUR_E5904](/errors/HAMUR_E5904) | The client icon bundle is over its size limit |  |
| [HAMUR_E5905](/errors/HAMUR_E5905) | A custom icon file is not an SVG |  |
| [HAMUR_E5906](/errors/HAMUR_E5906) | A custom icon name is not a valid name |  |
| [HAMUR_E5907](/errors/HAMUR_E5907) | Two custom icons have one name |  |
| [HAMUR_E5908](/errors/HAMUR_E5908) | loadIconCollections names a bad prefix |  |
| [HAMUR_E5909](/errors/HAMUR_E5909) | loadIconCollections finds no collection |  |
| [HAMUR_E5910](/errors/HAMUR_E5910) | An icon option has an invalid value (value not accepted) |  |
| [HAMUR_E5911](/errors/HAMUR_E5911) | An icon option has an invalid value (unknown option) |  |
| [HAMUR_E5912](/errors/HAMUR_E5912) | An icon option has an invalid value (….prefix … must match …) |  |
| [HAMUR_E5913](/errors/HAMUR_E5913) | An icon option has an invalid value (path that does not exist) |  |
| [HAMUR_E5914](/errors/HAMUR_E5914) | An icon option has an invalid value (….prefix … is already an installed collection) |  |
| [HAMUR_E5915](/errors/HAMUR_E5915) | An icon option has an invalid value (….prefix … is used twice) |  |
| [HAMUR_E5916](/errors/HAMUR_E5916) | An icon option has an invalid value (icon.cssSelectorPrefix … must match …) |  |

## @hamur/image (6001 – 6100)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E6001](/errors/HAMUR_E6001) | An image option has an invalid value |  |
| [HAMUR_E6002](/errors/HAMUR_E6002) | image.sources.blob is set without @hamur/blob |  |
| [HAMUR_E6003](/errors/HAMUR_E6003) | An image.prerender source is not found |  |
| [HAMUR_E6004](/errors/HAMUR_E6004) | A prerendered image variant fails to build |  |
| [HAMUR_W6005](/errors/HAMUR_W6005) | image.sources.blob is set on a preset that transforms at build |  |
| [HAMUR_W6006](/errors/HAMUR_W6006) | image.format "avif" is set with the hamur provider |  |
| [HAMUR_W6007](/errors/HAMUR_W6007) | A file in an image source directory is not an image source |  |
| [HAMUR_E6008](/errors/HAMUR_E6008) | An image under an access rule would be public once optimized |  |
| [HAMUR_E6009](/errors/HAMUR_E6009) | An image under an access rule is read by the platform's image service |  |
| [HAMUR_E6010](/errors/HAMUR_E6010) | An image modifier is not an integer in range |  |
| [HAMUR_E6011](/errors/HAMUR_E6011) | A local image source starts with a reserved segment |  |
| [HAMUR_E6012](/errors/HAMUR_E6012) | The hamur provider does not make a format |  |
| [HAMUR_E6013](/errors/HAMUR_E6013) | A height or fit has no width |  |
| [HAMUR_E6014](/errors/HAMUR_E6014) | An image rotation is not 90, 180 or 270 |  |
| [HAMUR_E6015](/errors/HAMUR_E6015) | An image provider option is missing |  |
| [HAMUR_E6016](/errors/HAMUR_E6016) | An image source leaves its alias target |  |
| [HAMUR_E6017](/errors/HAMUR_E6017) | An image preset is not configured |  |
| [HAMUR_E6018](/errors/HAMUR_E6018) | An image provider is not configured |  |
| [HAMUR_E6019](/errors/HAMUR_E6019) | An image provider has no getImage |  |
| [HAMUR_E6020](/errors/HAMUR_E6020) | An image provider does not support a modifier |  |
| [HAMUR_E6021](/errors/HAMUR_E6021) | Img has no src |  |
| [HAMUR_E6022](/errors/HAMUR_E6022) | An Img size is not a number of pixels |  |
| [HAMUR_E6023](/errors/HAMUR_E6023) | An image sizes list is not valid |  |
| [HAMUR_W6024](/errors/HAMUR_W6024) | An image quality is set from an expression on a Vercel build |  |
| [HAMUR_E6025](/errors/HAMUR_E6025) | An image option has an invalid value (value not accepted) |  |
| [HAMUR_E6026](/errors/HAMUR_E6026) | An image option has an invalid value (path that does not exist) |  |
| [HAMUR_E6027](/errors/HAMUR_E6027) | An image option has an invalid value (unknown key) |  |
| [HAMUR_E6028](/errors/HAMUR_E6028) | An image option has an invalid value (image.screens key … must match /^[a-z0-9]+$/i) |  |
| [HAMUR_E6029](/errors/HAMUR_E6029) | An image option has an invalid value (… must list at least one density) |  |
| [HAMUR_E6030](/errors/HAMUR_E6030) | An image option has an invalid value (image.format must list at least one format) |  |
| [HAMUR_E6031](/errors/HAMUR_E6031) | An image option has an invalid value (image.domains[…] … allows every host; name the hosts) |  |
| [HAMUR_E6032](/errors/HAMUR_E6032) | An image option has an invalid value (image.alias key … must start with "/") |  |
| [HAMUR_E6033](/errors/HAMUR_E6033) | An image option has an invalid value (value breaks a rule) |  |
| [HAMUR_E6034](/errors/HAMUR_E6034) | An image option has an invalid value (image.alias[…] … must not hold a query string, a fragment or credentials) |  |
| [HAMUR_E6035](/errors/HAMUR_E6035) | An image option has an invalid value (….options.… would be sent to every browser; signed URLs are not supported) |  |
| [HAMUR_E6036](/errors/HAMUR_E6036) | An image option has an invalid value (….…) |  |
| [HAMUR_E6037](/errors/HAMUR_E6037) | An image option has an invalid value (image.sources.blob.prefix … must start and end with "/") |  |
| [HAMUR_E6038](/errors/HAMUR_E6038) | An image option has an invalid value (image.sources.blob.prefix "/" would make every source a blob; name a directory such as "/blob/") |  |
| [HAMUR_E6039](/errors/HAMUR_E6039) | An image option has an invalid value (image.sources.blob.prefix … is below /_hamur/, where Hamur serves its own files) |  |
| [HAMUR_E6040](/errors/HAMUR_E6040) | An image option has an invalid value (image.endpoint.path … must start and end with "/" and hold only path segments) |  |
| [HAMUR_E6041](/errors/HAMUR_E6041) | An image option has an invalid value (image.endpoint.path … is below /_hamur/, where Hamur serves its own files) |  |
| [HAMUR_E6042](/errors/HAMUR_E6042) | An image option has an invalid value (image.prerender[…] … must start with "/") |  |
| [HAMUR_E6043](/errors/HAMUR_E6043) | An image option has an invalid value (provider is required) |  |
| [HAMUR_E6044](/errors/HAMUR_E6044) | A prerendered image URL has a query string |  |
| [HAMUR_E6045](/errors/HAMUR_E6045) | Two image blob stores have overlapping prefixes |  |
| [HAMUR_E6046](/errors/HAMUR_E6046) | addImageBlobStore takes a file path |  |
| [HAMUR_E6047](/errors/HAMUR_E6047) | addImageBlobStore takes a prefix |  |

## @hamur/og-image (6101 – 6200)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E6101](/errors/HAMUR_E6101) | An og-image option has an invalid value |  |
| [HAMUR_E6102](/errors/HAMUR_E6102) | An og-image template file name does not start with an upper-case letter |  |
| [HAMUR_E6103](/errors/HAMUR_E6103) | Two og-image templates have one name |  |
| [HAMUR_E6104](/errors/HAMUR_E6104) | An og-image template file exports no template |  |
| [HAMUR_E6105](/errors/HAMUR_E6105) | ogImage.template is not a template in app/og/ |  |
| [HAMUR_E6106](/errors/HAMUR_E6106) | A runtimeConfig key reads the og-image signing secret | retired |
| [HAMUR_E6107](/errors/HAMUR_E6107) | The built wrangler.json lacks the Browser Rendering binding of og-image |  |
| [HAMUR_E6108](/errors/HAMUR_E6108) | An og-image font cannot be downloaded |  |
| [HAMUR_E6109](/errors/HAMUR_E6109) | An og-image font is found in no provider |  |
| [HAMUR_W6110](/errors/HAMUR_W6110) | ogImage.runtime has no effect on the preset |  |
| [HAMUR_E6111](/errors/HAMUR_E6111) | defineOgImage is called outside an app |  |
| [HAMUR_E6112](/errors/HAMUR_E6112) | An og-image template does not exist |  |
| [HAMUR_E6113](/errors/HAMUR_E6113) | The props of an og-image are not an object |  |
| [HAMUR_E6114](/errors/HAMUR_E6114) | The props of an og-image are not JSON |  |
| [HAMUR_E6115](/errors/HAMUR_E6115) | An og-image width or height is not an integer in range |  |
| [HAMUR_E6116](/errors/HAMUR_E6116) | The alt of an og-image is not a string |  |
| [HAMUR_E6117](/errors/HAMUR_E6117) | The adapter cannot render a component template |  |
| [HAMUR_E6118](/errors/HAMUR_E6118) | Browser Rendering answered with an error |  |
| [HAMUR_E6119](/errors/HAMUR_E6119) | Browser Rendering did not answer a PNG |  |
| [HAMUR_E6120](/errors/HAMUR_E6120) | The og-image secret is not set |  |
| [HAMUR_E6121](/errors/HAMUR_E6121) | The og-image secret is too short |  |
| [HAMUR_E6122](/errors/HAMUR_E6122) | defineOgTemplate has no render function |  |
| [HAMUR_E6123](/errors/HAMUR_E6123) | An og-image option has an invalid value (unknown option without a list) |  |
| [HAMUR_E6124](/errors/HAMUR_E6124) | An og-image option has an invalid value (value breaks a rule) |  |
| [HAMUR_E6125](/errors/HAMUR_E6125) | The built wrangler.json has a compatibility_date too early for Browser Rendering |  |
| [HAMUR_W6126](/errors/HAMUR_W6126) | ogImage.runtime.cloudflare has no effect on the preset |  |
| [HAMUR_W6127](/errors/HAMUR_W6127) | ogImage.runtime.bun has no effect on the preset |  |
| [HAMUR_W6128](/errors/HAMUR_W6128) | The preset has no browser at run time |  |

## @hamur/pwa (6201 – 6300)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E6201](/errors/HAMUR_E6201) | A pwa option has an invalid value |  |
| [HAMUR_E6202](/errors/HAMUR_E6202) | A pwa icon source file does not exist |  |
| [HAMUR_E6203](/errors/HAMUR_E6203) | A pwa icon source is not a PNG, JPEG or WebP file |  |
| [HAMUR_E6204](/errors/HAMUR_E6204) | A pwa icon source is not square |  |
| [HAMUR_E6205](/errors/HAMUR_E6205) | A pwa icon source is smaller than its largest size |  |
| [HAMUR_E6206](/errors/HAMUR_E6206) | usePwa runs without @hamur/pwa |  |
| [HAMUR_E6207](/errors/HAMUR_E6207) | subscribePush has no service worker |  |
| [HAMUR_E6208](/errors/HAMUR_E6208) | A sendPush argument is not valid |  |
| [HAMUR_E6209](/errors/HAMUR_E6209) | A push payload is too large |  |
| [HAMUR_E6210](/errors/HAMUR_E6210) | The push service did not answer in time |  |
| [HAMUR_E6211](/errors/HAMUR_E6211) | A pwa option has an invalid value (unknown option) |  |
| [HAMUR_E6212](/errors/HAMUR_E6212) | A sendPush argument is not valid (wrong value) |  |
| [HAMUR_E6213](/errors/HAMUR_E6213) | A sendPush argument is not valid (sendPush: …) | retired |
| [HAMUR_E6214](/errors/HAMUR_E6214) | A sendPush argument is not valid (subscription.endpoint must not be a local or private address (got host …)) |  |

## @hamur/scripts (6301 – 6400)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E6301](/errors/HAMUR_E6301) | A scripts option has an invalid value |  |
| [HAMUR_E6302](/errors/HAMUR_E6302) | Two scripts entries load one script |  |
| [HAMUR_E6303](/errors/HAMUR_E6303) | A scripts.globals name is also a scripts.registry name |  |
| [HAMUR_E6304](/errors/HAMUR_E6304) | Two scripts.globals names are overridden by one environment variable | retired |
| [HAMUR_E6305](/errors/HAMUR_E6305) | A scripts.bundle URL cannot be downloaded |  |
| [HAMUR_E6306](/errors/HAMUR_E6306) | A bundled script does not match its integrity pin |  |
| [HAMUR_E6307](/errors/HAMUR_E6307) | A script proxy entry has an invalid vendor |  |
| [HAMUR_E6308](/errors/HAMUR_E6308) | Two script entries proxy one vendor |  |
| [HAMUR_E6309](/errors/HAMUR_E6309) | A scripts:registry entry has the wrong shape |  |
| [HAMUR_E6310](/errors/HAMUR_E6310) | A scripts:registry entry has no from |  |
| [HAMUR_E6311](/errors/HAMUR_E6311) | A scripts:registry entry has a relative from |  |
| [HAMUR_W6312](/errors/HAMUR_W6312) | The scripts collection proxy needs a server preset |  |
| [HAMUR_E6313](/errors/HAMUR_E6313) | A script proxy entry has an invalid upstream |  |
| [HAMUR_E6314](/errors/HAMUR_E6314) | A script facade prop is not valid |  |
| [HAMUR_E6315](/errors/HAMUR_E6315) | A script facade trigger is not valid |  |
| [HAMUR_E6316](/errors/HAMUR_E6316) | scripts.globals is not valid |  |
| [HAMUR_E6317](/errors/HAMUR_E6317) | A script src is empty or not a string |  |
| [HAMUR_E6318](/errors/HAMUR_E6318) | The schema of a registry entry is asynchronous |  |
| [HAMUR_E6319](/errors/HAMUR_E6319) | A script input does not match the schema of its registry entry |  |
| [HAMUR_E6320](/errors/HAMUR_E6320) | A script has integrity and crossorigin false |  |
| [HAMUR_E6321](/errors/HAMUR_E6321) | A script trigger is not valid |  |
| [HAMUR_E6322](/errors/HAMUR_E6322) | One script key names two scripts |  |
| [HAMUR_E6323](/errors/HAMUR_E6323) | A script warmupStrategy is not valid |  |
| [HAMUR_E6324](/errors/HAMUR_E6324) | postConsentTrigger is not valid |  |
| [HAMUR_E6325](/errors/HAMUR_E6325) | A consent object is not the one useScriptTriggerConsent returns |  |
| [HAMUR_E6326](/errors/HAMUR_E6326) | The npm source has no version or file for cdnjs |  |
| [HAMUR_E6327](/errors/HAMUR_E6327) | The YouTubePlayer host is not a URL |  |
| [HAMUR_E6328](/errors/HAMUR_E6328) | A script src is not an absolute URL or a path |  |
| [HAMUR_E6329](/errors/HAMUR_E6329) | A scripts option has an invalid value (value not accepted) |  |
| [HAMUR_E6330](/errors/HAMUR_E6330) | A scripts option has an invalid value (unknown option) |  |
| [HAMUR_E6331](/errors/HAMUR_E6331) | A scripts option has an invalid value (value breaks a rule) |  |
| [HAMUR_E6332](/errors/HAMUR_E6332) | A scripts option has an invalid value (wrong value without the value) |  |
| [HAMUR_E6333](/errors/HAMUR_E6333) | A scripts option has an invalid value (….… is not a flag; cookie and authorization are always removed) |  |
| [HAMUR_E6334](/errors/HAMUR_E6334) | A scripts option has an invalid value (….… is not a flag; use …) |  |
| [HAMUR_E6335](/errors/HAMUR_E6335) | A scripts option has an invalid value (….… is not a script attribute; use … or data-*) |  |
| [HAMUR_E6336](/errors/HAMUR_E6336) | A scripts option has an invalid value (… is not a URL or a registry name that can be bundled) |  |
| [HAMUR_E6337](/errors/HAMUR_E6337) | A scripts option has an invalid value (missing requirement) |  |
| [HAMUR_E6338](/errors/HAMUR_E6338) | A scripts option has an invalid value (… gives …, which is not an https URL) |  |

## @hamur/seo (6401 – 6500)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E6401](/errors/HAMUR_E6401) | A seo.linkChecker option has an invalid value |  |
| [HAMUR_E6402](/errors/HAMUR_E6402) | A seo.sitemap option has an invalid value |  |
| [HAMUR_E6403](/errors/HAMUR_E6403) | A seo.robots option has an invalid value |  |
| [HAMUR_E6404](/errors/HAMUR_E6404) | A seo.llms option has an invalid value |  |
| [HAMUR_E6405](/errors/HAMUR_E6405) | A seo.schemaOrg option has an invalid value |  |
| [HAMUR_E6406](/errors/HAMUR_E6406) | seo.schemaOrg.identity sets @id |  |
| [HAMUR_E6407](/errors/HAMUR_E6407) | The link checker found errors under failOnError |  |
| [HAMUR_E6408](/errors/HAMUR_E6408) | A seo.sitemap source is not the route of a GET handler |  |
| [HAMUR_W6409](/errors/HAMUR_W6409) | robots.txt is not at the origin's root |  |
| [HAMUR_W6410](/errors/HAMUR_W6410) | The SEO link checker finds problems |  |
| [HAMUR_W6411](/errors/HAMUR_W6411) | site.url is not set for the sitemap |  |
| [HAMUR_W6412](/errors/HAMUR_W6412) | /llms.txt renders many pages per refresh |  |
| [HAMUR_E6413](/errors/HAMUR_E6413) | A seo.schemaOrg key is not an option |  |
| [HAMUR_E6414](/errors/HAMUR_E6414) | useSchemaOrg runs without @hamur/seo |  |
| [HAMUR_E6415](/errors/HAMUR_E6415) | useSchemaOrg is called outside an app |  |
| [HAMUR_E6416](/errors/HAMUR_E6416) | A shareLinks url is not absolute |  |
| [HAMUR_E6417](/errors/HAMUR_E6417) | A shareLinks mastodon is not a host name |  |
| [HAMUR_E6418](/errors/HAMUR_E6418) | A sitemap source did not answer an array of entries |  |
| [HAMUR_E6419](/errors/HAMUR_E6419) | A seo.linkChecker option has an invalid value (unknown option without a list) |  |
| [HAMUR_E6420](/errors/HAMUR_E6420) | A seo.linkChecker option has an invalid value (wrong value without the value) |  |
| [HAMUR_E6421](/errors/HAMUR_E6421) | A seo.linkChecker option has an invalid value (seo.linkChecker.rules.… is not a link rule (have: …)) |  |
| [HAMUR_E6422](/errors/HAMUR_E6422) | A seo.llms option has an invalid value (unknown option without a list) |  |
| [HAMUR_E6423](/errors/HAMUR_E6423) | A seo.llms option has an invalid value (wrong value without the value) |  |
| [HAMUR_E6424](/errors/HAMUR_E6424) | A seo.llms option has an invalid value (seo.llms and content.llms both serve /llms.txt; set one) |  |
| [HAMUR_E6425](/errors/HAMUR_E6425) | A seo.robots option has an invalid value (unknown option without a list) |  |
| [HAMUR_E6426](/errors/HAMUR_E6426) | A seo.robots option has an invalid value (… cannot contain a line break) |  |
| [HAMUR_E6427](/errors/HAMUR_E6427) | A seo.robots option has an invalid value (value breaks a rule) |  |
| [HAMUR_E6428](/errors/HAMUR_E6428) | A seo.sitemap option has an invalid value (value breaks a rule) |  |
| [HAMUR_E6429](/errors/HAMUR_E6429) | A seo.sitemap option has an invalid value (unknown option without a list) |  |
| [HAMUR_E6430](/errors/HAMUR_E6430) | A seo.sitemap option has an invalid value (seo.sitemap.sources[…] … is a route of the sitemap itself) |  |
| [HAMUR_E6431](/errors/HAMUR_E6431) | A seo.sitemap option has an invalid value (wrong value without the value) |  |
| [HAMUR_E6432](/errors/HAMUR_E6432) | addSitemapSource takes a file path |  |

## @hamur/test-utils (6501 – 6600)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E6501](/errors/HAMUR_E6501) | mountSuspended props are not JSON |  |
| [HAMUR_E6502](/errors/HAMUR_E6502) | createRouteStub has a component value |  |
| [HAMUR_E6503](/errors/HAMUR_E6503) | mountSuspended has a component value |  |
| [HAMUR_E6504](/errors/HAMUR_E6504) | A component mock is a factory |  |

## @hamur/vite-compat (6601 – 6700)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E6601](/errors/HAMUR_E6601) | A Vite plugin uses an API that @hamur/vite-compat does not provide |  |
| [HAMUR_E6602](/errors/HAMUR_E6602) | A Vite plugin emits an asset with no file extension |  |
| [HAMUR_E6603](/errors/HAMUR_E6603) | A Vite plugin asks for the file name of an asset that was not emitted |  |
| [HAMUR_W6604](/errors/HAMUR_W6604) | A Vite plugin's config() returns a key Hamur does not read |  |
| [HAMUR_W6605](/errors/HAMUR_W6605) | A Vite plugin has a hook that @hamur/vite-compat does not run |  |
| [HAMUR_W6606](/errors/HAMUR_W6606) | A Vite plugin resolves every import | retired |

## @hamur/mail (6701 – 6800)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E6701](/errors/HAMUR_E6701) | A mail option has an invalid value |  |
| [HAMUR_E6702](/errors/HAMUR_E6702) | A build has no mail transport |  |
| [HAMUR_E6703](/errors/HAMUR_E6703) | @hamur/mail is used without site.url |  |
| [HAMUR_W6704](/errors/HAMUR_W6704) | A build writes mail to the outbox |  |
| [HAMUR_E6705](/errors/HAMUR_E6705) | An SMTP port Workers do not use |  |
| [HAMUR_E6706](/errors/HAMUR_E6706) | The mail outbox on a preset without files |  |
| [HAMUR_W6707](/errors/HAMUR_W6707) | A mail template has a style block |  |
| [HAMUR_E6708](/errors/HAMUR_E6708) | The Cloudflare mail transport on another preset |  |
| [HAMUR_E6709](/errors/HAMUR_E6709) | A mail binding the wrangler config does not declare |  |
| [HAMUR_W6710](/errors/HAMUR_W6710) | DKIM keys on a mail transport that does not read them |  |
| [HAMUR_E6711](/errors/HAMUR_E6711) | sendMail got an invalid message |  |
| [HAMUR_E6712](/errors/HAMUR_E6712) | sendMail names a template that does not exist |  |
| [HAMUR_E6713](/errors/HAMUR_E6713) | @hamur/mail has no transport in this run |  |
| [HAMUR_E6714](/errors/HAMUR_E6714) | The send_email binding of the Cloudflare mail transport is not in env |  |
| [HAMUR_E6715](/errors/HAMUR_E6715) | mail.dkim.privateKey is not a PKCS #8 RSA key |  |
| [HAMUR_E6716](/errors/HAMUR_E6716) | @hamur/mail/test has no outbox to read |  |
| [HAMUR_E6717](/errors/HAMUR_E6717) | A mail option has an invalid value (wrong value without the value) |  |
| [HAMUR_E6718](/errors/HAMUR_E6718) | A mail option has an invalid value (unknown key) |  |
| [HAMUR_E6719](/errors/HAMUR_E6719) | A mail option has an invalid value (mail.transport.… is required on the "…" transport) |  |
| [HAMUR_E6720](/errors/HAMUR_E6720) | A mail option has an invalid value (mail.transport.secure false is allowed for localhost only (got …)) |  |
| [HAMUR_E6721](/errors/HAMUR_E6721) | A mail option has an invalid value (mail.transport.… is required with mail.transport.…) |  |
| [HAMUR_E6722](/errors/HAMUR_E6722) | A mail option has an invalid value (mail.dkim.… is required) |  |
| [HAMUR_E6723](/errors/HAMUR_E6723) | sendMail got an invalid message (value not accepted) |  |
| [HAMUR_E6724](/errors/HAMUR_E6724) | sendMail got an invalid message (missing requirement) |  |
| [HAMUR_E6725](/errors/HAMUR_E6725) | sendMail got an invalid message (sendMail headers[…] is not a header name) |  |
| [HAMUR_E6726](/errors/HAMUR_E6726) | sendMail got an invalid message (header with its own option) |  |
| [HAMUR_E6727](/errors/HAMUR_E6727) | sendMail got an invalid message (sendMail headers[…] holds a line break) |  |
| [HAMUR_E6728](/errors/HAMUR_E6728) | sendMail got an invalid message (wrong value without the value) |  |
| [HAMUR_E6729](/errors/HAMUR_E6729) | sendMail got an invalid message (sendMail subject holds a line break) |  |
| [HAMUR_E6730](/errors/HAMUR_E6730) | sendMail got an invalid message (sendMail takes template or html, not both) |  |
| [HAMUR_E6731](/errors/HAMUR_E6731) | sendMail got an invalid message (header Hamur writes) |  |

## @hamur/notifications (6801 – 6900)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E6801](/errors/HAMUR_E6801) | A notifications option has an invalid value |  |
| [HAMUR_E6802](/errors/HAMUR_E6802) | A notification file without defineNotification |  |
| [HAMUR_E6803](/errors/HAMUR_E6803) | A notification without a channel |  |
| [HAMUR_E6804](/errors/HAMUR_E6804) | A mail channel without @hamur/mail |  |
| [HAMUR_E6805](/errors/HAMUR_E6805) | A database channel without its table |  |
| [HAMUR_E6806](/errors/HAMUR_E6806) | A broadcast channel on a preset that does not publish |  |
| [HAMUR_E6807](/errors/HAMUR_E6807) | A notification name with other characters |  |
| [HAMUR_E6808](/errors/HAMUR_E6808) | Notification options the build cannot read |  |
| [HAMUR_E6809](/errors/HAMUR_E6809) | The notifications table lacks a column | retired |
| [HAMUR_E6810](/errors/HAMUR_E6810) | A function of @hamur/notifications got an invalid argument |  |
| [HAMUR_E6811](/errors/HAMUR_E6811) | The input of a notification is refused by its schema |  |
| [HAMUR_E6812](/errors/HAMUR_E6812) | A notification channel gave nothing to send |  |
| [HAMUR_E6813](/errors/HAMUR_E6813) | A notification function needs the database channel |  |
| [HAMUR_E6814](/errors/HAMUR_E6814) | The app names a notification that does not exist |  |
| [HAMUR_E6815](/errors/HAMUR_E6815) | The webhook secret of a recipient is not whsec_ and base64 |  |
| [HAMUR_E6816](/errors/HAMUR_E6816) | The webhook URL of a recipient is refused |  |
| [HAMUR_E6817](/errors/HAMUR_E6817) | @hamur/notifications/test has no deliveries to read |  |
| [HAMUR_E6818](/errors/HAMUR_E6818) | A notifications option has an invalid value (unknown key) |  |
| [HAMUR_E6819](/errors/HAMUR_E6819) | A notifications option has an invalid value (notifications.webhook.url cannot be used: …) |  |
| [HAMUR_E6820](/errors/HAMUR_E6820) | A notifications option has an invalid value (wrong value without the value) |  |
| [HAMUR_E6821](/errors/HAMUR_E6821) | A function of @hamur/notifications got an invalid argument (defineNotification has no …; it takes …) |  |
| [HAMUR_E6822](/errors/HAMUR_E6822) | A function of @hamur/notifications got an invalid argument (wrong value without the value) |  |
| [HAMUR_E6823](/errors/HAMUR_E6823) | A function of @hamur/notifications got an invalid argument (missing requirement) |  |
| [HAMUR_E6824](/errors/HAMUR_E6824) | A function of @hamur/notifications got an invalid argument (The topic of a notification recipient is well-formed text of at most … characters (got …)) |  |
| [HAMUR_E6825](/errors/HAMUR_E6825) | addNotification got a path the build cannot read |  |
| [HAMUR_E6826](/errors/HAMUR_E6826) | addNotification got a name no notification can have |  |
| [HAMUR_E6827](/errors/HAMUR_E6827) | addNotification without @hamur/notifications |  |
| [HAMUR_E6828](/errors/HAMUR_E6828) | Two modules add one notification name |  |
| [HAMUR_E6829](/errors/HAMUR_E6829) | The id of a notification is empty or no string |  |

## @hamur/tailwind (7001 – 7100)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E7001](/errors/HAMUR_E7001) | A package Tailwind needs is not installed |  |
| [HAMUR_E7002](/errors/HAMUR_E7002) | The installed tailwindcss is not version 4 |  |

## @hamur/cms (7101 – 7200)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E7101](/errors/HAMUR_E7101) | A cms option does not exist |  |
| [HAMUR_E7102](/errors/HAMUR_E7102) | cms.connection names a connection db does not set |  |
| [HAMUR_E7103](/errors/HAMUR_E7103) | cms.admin.path is not a path |  |
| [HAMUR_E7104](/errors/HAMUR_E7104) | cms.admin.deployment is neither same nor separate |  |
| [HAMUR_E7105](/errors/HAMUR_E7105) | cms.rebuildHook is not an https URL |  |
| [HAMUR_E7106](/errors/HAMUR_E7106) | cms.rebuildHook is set on the same deployment |  |
| [HAMUR_E7107](/errors/HAMUR_E7107) | cms.tenancy.baseDomain is not a host name |  |
| [HAMUR_E7108](/errors/HAMUR_E7108) | A cms isolation is neither rows nor database |  |
| [HAMUR_E7109](/errors/HAMUR_E7109) | A cms limit is not a positive integer |  |
| [HAMUR_E7110](/errors/HAMUR_E7110) | cms.search.collections names a collection without store db |  |
| [HAMUR_E7111](/errors/HAMUR_E7111) | cms.plans names no plan |  |
| [HAMUR_E7112](/errors/HAMUR_E7112) | A cms option has an invalid value |  |
| [HAMUR_E7113](/errors/HAMUR_E7113) | @hamur/cms needs a module that is not in use |  |
| [HAMUR_E7114](/errors/HAMUR_E7114) | hamur cms runs in an app without cms() in use |  |
| [HAMUR_E7115](/errors/HAMUR_E7115) | App SQL names a CMS table |  |
| [HAMUR_E7116](/errors/HAMUR_E7116) | @hamur/cms needs a tag index shared by every instance |  |
| [HAMUR_W7117](/errors/HAMUR_W7117) | The tag index of @hamur/cms is in one process |  |
| [HAMUR_E7118](/errors/HAMUR_E7118) | An isr rule on vercel with @hamur/cms |  |
| [HAMUR_E7119](/errors/HAMUR_E7119) | An isr rule on netlify with tenants and @hamur/cms | retired |
| [HAMUR_W7120](/errors/HAMUR_W7120) | The admin of @hamur/cms is not built |  |
| [HAMUR_E7121](/errors/HAMUR_E7121) | cms.search.collections names a data collection |  |
| [HAMUR_E7122](/errors/HAMUR_E7122) | cms.search.collections names a collection with expose false |  |
| [HAMUR_E7123](/errors/HAMUR_E7123) | useSearchCollection on a page without a search index |  |
| [HAMUR_E7124](/errors/HAMUR_E7124) | hamur cms pull runs in an app with tenants |  |
| [HAMUR_E7125](/errors/HAMUR_E7125) | The file of cms.users is missing |  |
| [HAMUR_E7126](/errors/HAMUR_E7126) | A static build whose admin has no server |  |
| [HAMUR_E7127](/errors/HAMUR_E7127) | The propsSchema of a block is not a Standard Schema |  |
| [HAMUR_E7128](/errors/HAMUR_E7128) | A collection of rows is named media |  |
| [HAMUR_W7129](/errors/HAMUR_W7129) | A media file is left out of a static build |  |
| [HAMUR_E7130](/errors/HAMUR_E7130) | hamur cms export lacks an option |  |
| [HAMUR_E7131](/errors/HAMUR_E7131) | hamur cms export could not fetch the export |  |
| [HAMUR_E7132](/errors/HAMUR_E7132) | hamur cms import lacks an option |  |
| [HAMUR_E7133](/errors/HAMUR_E7133) | hamur cms import cannot read the file |  |
| [HAMUR_E7134](/errors/HAMUR_E7134) | hamur cms import was stopped by the site |  |
| [HAMUR_E7135](/errors/HAMUR_E7135) | An option of hamur cms import has another form |  |
| [HAMUR_E7136](/errors/HAMUR_E7136) | A file of cms.extensions is no extension |  |
| [HAMUR_E7137](/errors/HAMUR_E7137) | A file of cms.extensions cannot be read |  |
| [HAMUR_E7138](/errors/HAMUR_E7138) | An extension of the CMS admin is not valid |  |
| [HAMUR_E7139](/errors/HAMUR_E7139) | The extensions of the CMS admin do not bundle |  |
| [HAMUR_E7140](/errors/HAMUR_E7140) | cms.tenancy.isolation "database" is set on Cloudflare |  |
| [HAMUR_E7141](/errors/HAMUR_E7141) | The preset has no local file for a database per site |  |
| [HAMUR_E7142](/errors/HAMUR_E7142) | A database per site needs the url of the Postgres connection |  |
| [HAMUR_E7143](/errors/HAMUR_E7143) | The database of a site cannot be used |  |
| [HAMUR_E7144](/errors/HAMUR_E7144) | cms.search.collections names a collection that not everyone reads |  |

## @hamur/polar (7201 – 7300)

| Code | Title | Retired |
| --- | --- | --- |
| [HAMUR_E7201](/errors/HAMUR_E7201) | A polar option has an invalid value |  |
| [HAMUR_E7202](/errors/HAMUR_E7202) | A Polar secret is written into the config |  |
| [HAMUR_E7203](/errors/HAMUR_E7203) | @hamur/polar is used without a database |  |
| [HAMUR_E7204](/errors/HAMUR_E7204) | @hamur/polar has no source for the customer |  |
| [HAMUR_E7205](/errors/HAMUR_E7205) | The file of polar.customer cannot be used |  |
| [HAMUR_E7206](/errors/HAMUR_E7206) | @hamur/polar is used on the static preset |  |
| [HAMUR_E7207](/errors/HAMUR_E7207) | @hamur/polar is used without site.url |  |
| [HAMUR_E7208](/errors/HAMUR_E7208) | A build uses the fake Polar |  |
| [HAMUR_E7209](/errors/HAMUR_E7209) | hamur dev uses the real Polar |  |
| [HAMUR_W7210](/errors/HAMUR_W7210) | A build uses Polar's sandbox |  |
| [HAMUR_E7211](/errors/HAMUR_E7211) | A Polar variable is not set |  |
| [HAMUR_E7212](/errors/HAMUR_E7212) | A name that is not in the polar options |  |
| [HAMUR_E7213](/errors/HAMUR_E7213) | A Polar address is not a path of the app |  |
| [HAMUR_E7214](/errors/HAMUR_E7214) | Polar refuses the access token |  |
| [HAMUR_E7215](/errors/HAMUR_E7215) | The Polar access token lacks a scope |  |
| [HAMUR_E7216](/errors/HAMUR_E7216) | Polar has removed the API version |  |
| [HAMUR_E7217](/errors/HAMUR_E7217) | Polar does not have a product on sale |  |
| [HAMUR_E7218](/errors/HAMUR_E7218) | Polar did not answer |  |
| [HAMUR_W7219](/errors/HAMUR_W7219) | A Polar webhook is refused |  |
| [HAMUR_W7220](/errors/HAMUR_W7220) | The Polar webhook endpoint has another API version |  |
| [HAMUR_W7221](/errors/HAMUR_W7221) | A paid Polar order opened nothing |  |
| [HAMUR_W7222](/errors/HAMUR_W7222) | A deleted account has paid |  |
| [HAMUR_W7223](/errors/HAMUR_W7223) | Polar refuses a usage row |  |
| [HAMUR_W7224](/errors/HAMUR_W7224) | A polar.redirect path has no page |  |
| [HAMUR_E7225](/errors/HAMUR_E7225) | fakePolar has no app |  |
| [HAMUR_E7226](/errors/HAMUR_E7226) | A Polar product is archived |  |
| [HAMUR_E7227](/errors/HAMUR_E7227) | A Polar product is not a subscription |  |
| [HAMUR_E7228](/errors/HAMUR_E7228) | hamur polar is run with the fake Polar |  |
| [HAMUR_E7229](/errors/HAMUR_E7229) | hamur polar runs in an app without polar() in use |  |
| [HAMUR_E7230](/errors/HAMUR_E7230) | hamur polar sync cannot reach a D1 database |  |
| [HAMUR_E7231](/errors/HAMUR_E7231) | A seat needs a buyer |  |
| [HAMUR_W7232](/errors/HAMUR_W7232) | The price type and the product options differ |  |
| [HAMUR_W7233](/errors/HAMUR_W7233) | A team still needs its owner |  |
| [HAMUR_W7234](/errors/HAMUR_W7234) | The first seat needs a manual assignment |  |
| [HAMUR_W7235](/errors/HAMUR_W7235) | A refunded subscription may still renew |  |
| [HAMUR_W7236](/errors/HAMUR_W7236) | A one-time refund left benefits open |  |
| [HAMUR_E7237](/errors/HAMUR_E7237) | A quantity needs a counted product |  |
| [HAMUR_W7238](/errors/HAMUR_W7238) | A seat could not be reassigned |  |
| [HAMUR_W7239](/errors/HAMUR_W7239) | A dispute needs a response |  |
