// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/auth
declare module "@hamur/auth" {
  export interface AccessToken {
    id: string
    scopes: string[]
  }
  export interface AuthConfig {
    session?: AuthSessionConfig
    loadStrategy?: AuthLoadStrategy
    redirect?: AuthRedirectConfig
    oauth?: Record<string, OAuthProviderConfig>
    webauthn?: WebAuthnConfig
    email?: Partial<Record<AuthLinkPurpose, AuthEmailConfig>>
    accessTokens?: {
      user: string
    }
  }
  interface AuthEmailConfig {
    page?: string
    template?: string
    subject?: string
    ttl?: number
  }
  type AuthLinkPurpose = "magic-link" | "verify-email" | "password-reset"
  export type AuthLoadStrategy = "server-first" | "client-only" | "none"
  interface AuthRedirectConfig {
    login?: string
    home?: string
  }
  export interface AuthSessionConfig {
    name?: string
    password?: Secret
    maxAge?: number
    idleTimeout?: number
    storage?: string | false
    cookie?: Omit<CookieOptions, "maxAge" | "expires">
  }
  interface OAuthProviderConfig {
    clientId?: Secret
    clientSecret?: Secret
    redirectURL?: string
    [key: string]: Secret | undefined
  }
  export type PublicUserSession = Omit<UserSessionData, "secure">
  export interface SecureSessionData {}
  export interface User {}
  export interface UserSession {}
  export type UserSessionData = UserSession & {
    user?: User
    secure?: SecureSessionData
  }
  interface WebAuthnConfig {
    rpID?: string
    rpName?: string
    origins?: string[]
  }
  const _default: import("hamur/kit").HamurModule<AuthConfig, AuthConfig>
  export { _default as default }
}
declare module "hamur" {
  interface HamurHooks {
    "auth:singleUse": (uses: string[]) => void | Promise<void>
  }
}
declare module "hamur/server" {
  interface HamurEventContext {
    accessToken?: AccessToken
  }
  interface ServerHooks {
    "auth:session:fetch": (session: PublicUserSession, event: HamurEvent) => void | Promise<void>
    "auth:session:clear": (
      session: UserSessionData & {
        id: string
      },
      event: HamurEvent,
    ) => void | Promise<void>
  }
}

// @hamur/auth/server
declare module "@hamur/auth/server" {
  export interface AccessTokenOptions {
    name: string
    expiresIn?: number
    scopes?: string[]
  }
  export interface AppleConfig {
    teamId?: string
    keyId?: string
    privateKey?: Secret
  }
  export interface AppleUser extends JWTPayload {
    sub: string
    email?: string
    name?: {
      firstName?: string
      lastName?: string
    }
  }
  export interface AtprotoClientMetadata {
    client_id: string
    client_name?: string
    client_uri?: string
    logo_uri?: string
    tos_uri?: string
    policy_uri?: string
    redirect_uris: string[]
    scope: string
    grant_types: string[]
    response_types: string[]
    application_type: "web" | "native"
    token_endpoint_auth_method: "none"
    dpop_bound_access_tokens: true
    [key: string]: unknown
  }
  export interface AtprotoResult {
    did: string
    handle: string
    tokens: OAuthTokens
    dpopKey: JsonWebKey
  }
  export interface Auth0Config {
    domain?: string
  }
  type AuthLinkPurpose = "magic-link" | "verify-email" | "password-reset"
  export interface AuthTokenOptions {
    purpose: string
    data: unknown
    ttl?: number
  }
  export interface AuthentikConfig {
    domain?: string
  }
  export interface AzureB2CConfig {
    tenant?: string
    policy?: string
  }
  export interface CloudflareConfig {
    teamName?: string
  }
  export interface CognitoConfig {
    domain?: string
  }
  export interface GitLabConfig {
    baseURL?: string
  }
  export interface GiteaConfig {
    baseURL?: string
  }
  export interface KeycloakConfig {
    serverURL?: string
    realm?: string
  }
  export interface MastodonConfig {
    baseURL?: string
  }
  export interface MicrosoftConfig {
    tenant?: string
  }
  export interface OAuthAtprotoOptions {
    clientMetadata?: Partial<AtprotoClientMetadata>
    scope?: string[]
    onSuccess(event: HamurEvent, result: AtprotoResult): unknown
    onError?(event: HamurEvent, error: OAuthError): unknown
  }
  export interface OAuthError {
    error: string
    description?: string
  }
  export interface OAuthHandlerOptions {
    authorizationURL: string
    tokenURL: string
    userURL?: string
    clientId: Secret
    clientSecret?: Secret
    scope: string[]
    issuer?: string
    tokenAuth?: "client_secret_basic" | "client_secret_post" | "none"
    responseMode?: "query" | "form_post"
    pkce?: boolean
    authorizationParams?: Record<string, string>
    redirectURL?: string
    mapUser?(profile: unknown, tokens: OAuthTokens): unknown
    onSuccess(
      event: HamurEvent,
      result: {
        user: unknown
        tokens: OAuthTokens
      },
    ): unknown
    onError?(event: HamurEvent, error: OAuthError): unknown
  }
  export interface OAuthOIDCOptions {
    issuer: string
    clientId: Secret
    clientSecret?: Secret
    scope?: string[]
    audiences?: string[]
    onSuccess(
      event: HamurEvent,
      result: {
        user: JWTPayload
        tokens: OAuthTokens
      },
    ): unknown
    onError?(event: HamurEvent, error: OAuthError): unknown
  }
  export interface OAuthPresetBaseOptions<User = Record<string, unknown>> {
    onSuccess(
      event: HamurEvent,
      result: {
        user: User
        tokens: OAuthTokens
      },
    ): unknown
    onError?(event: HamurEvent, error: OAuthError): unknown
    scope?: string[]
    authorizationParams?: Record<string, string>
    redirectURL?: string
    clientId?: Secret
  }
  export interface OAuthPresetOptions<User = Record<string, unknown>> extends OAuthPresetBaseOptions<User> {
    clientSecret?: Secret
  }
  export interface OAuthTokens {
    access_token: string
    token_type: string
    expires_in?: number
    refresh_token?: string
    scope?: string
    id_token?: string
    [key: string]: unknown
  }
  export interface OktaConfig {
    domain?: string
  }
  export interface OryConfig {
    domain?: string
  }
  export interface SalesforceConfig {
    baseURL?: string
  }
  interface SecureSessionData {}
  export interface ShopifyCustomerConfig {
    shopId?: string
  }
  export interface SteamOptions {
    onSuccess(
      event: HamurEvent,
      result: {
        user: SteamUser
      },
    ): unknown
    onError?(event: HamurEvent, error: OAuthError): unknown
    redirectURL?: string
  }
  export interface SteamUser {
    steamId: string
    claimedId: string
  }
  export interface TotpOptions {
    label: string
    issuer?: string
  }
  interface User {}
  interface UserSession {}
  export type UserSessionData = UserSession & {
    user?: User
    secure?: SecureSessionData
  }
  export interface VerifyTotpOptions {
    window?: number
  }
  export type WebAuthnAlgorithm = -8 | -19 | -7 | -257
  export interface WebAuthnAuthenticateOptions {
    getCredential(event: HamurEvent, id: string): Promise<WebAuthnCredential | undefined>
    allowCredentials?(event: HamurEvent, userName: string): Promise<WebAuthnCredentialDescriptor[]>
    userVerification?: WebAuthnUserVerification
    onSuccess(
      event: HamurEvent,
      result: {
        credential: WebAuthnCredential
        counter: number
        backedUp: boolean
      },
    ): unknown
  }
  export interface WebAuthnCredential {
    id: string
    userHandle: string
    publicKey: JsonWebKey
    algorithm: WebAuthnAlgorithm
    counter: number
    transports?: string[]
    backupEligible: boolean
    backedUp: boolean
    userVerified: boolean
  }
  export interface WebAuthnCredentialDescriptor {
    id: string
    transports?: string[]
  }
  export interface WebAuthnRegisterOptions {
    validateUser?(user: WebAuthnUser, event: HamurEvent): unknown
    getUserHandle?(event: HamurEvent, userName: string): Promise<string | undefined>
    excludeCredentials?(event: HamurEvent, userName: string): Promise<WebAuthnCredentialDescriptor[]>
    userVerification?: WebAuthnUserVerification
    onSuccess(
      event: HamurEvent,
      result: {
        credential: WebAuthnCredential
        user: WebAuthnUser & {
          userHandle: string
        }
      },
    ): unknown
  }
  export interface WebAuthnUser {
    userName: string
    displayName?: string
  }
  export type WebAuthnUserVerification = "required" | "preferred" | "discouraged"
  export interface XsuaaConfig {
    domain?: string
  }
  export interface ZendeskConfig {
    subdomain?: string
  }
  export interface ZitadelConfig {
    domain?: string
  }
  export function clearUserSession(event: HamurEvent): Promise<void>
  export function consumeAuthToken<T = unknown>(event: HamurEvent, token: string, purpose: string): Promise<T>
  export function createAccessToken(
    event: HamurEvent,
    options: AccessTokenOptions,
  ): Promise<{
    id: string
    token: string
  }>
  export function createAuthToken(event: HamurEvent, options: AuthTokenOptions): Promise<string>
  export function createRecoveryCodes(count?: number): Promise<{
    codes: string[]
    hashes: string[]
  }>
  export function createTotp(options: TotpOptions): {
    secret: string
    uri: string
  }
  export function getUserSession(event: HamurEvent): Promise<
    UserSessionData & {
      id: string
    }
  >
  export function matchRecoveryCode(code: string, hashes: readonly string[]): Promise<number>
  export function oauthApple(
    options: OAuthPresetBaseOptions<AppleUser> & AppleConfig,
  ): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthAtlassian(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthAtproto(options: OAuthAtprotoOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthAuth0(
    options: OAuthPresetOptions & Auth0Config,
  ): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthAuthentik(
    options: OAuthPresetOptions & AuthentikConfig,
  ): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthAzureB2C(
    options: OAuthPresetOptions & AzureB2CConfig,
  ): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthBattleDotNet(
    options: OAuthPresetOptions,
  ): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthBox(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthCloudflare(
    options: OAuthPresetOptions & CloudflareConfig,
  ): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthCognito(
    options: OAuthPresetOptions & CognitoConfig,
  ): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthDiscord(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthDropbox(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthFacebook(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthGitHub(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthGitLab(
    options: OAuthPresetOptions & GitLabConfig,
  ): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthGitea(
    options: OAuthPresetOptions & GiteaConfig,
  ): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthGoogle(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthHandler(options: OAuthHandlerOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthHeroku(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthHubSpot(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthInstagram(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthKeycloak(
    options: OAuthPresetOptions & KeycloakConfig,
  ): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthKick(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthLine(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthLinear(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthLinkedIn(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthLiveChat(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthMastodon(
    options: OAuthPresetOptions & MastodonConfig,
  ): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthMicrosoft(
    options: OAuthPresetOptions & MicrosoftConfig,
  ): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthOIDC(options: OAuthOIDCOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthOkta(
    options: OAuthPresetOptions & OktaConfig,
  ): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthOry(
    options: OAuthPresetOptions & OryConfig,
  ): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthOsu(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthPayPal(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthPolar(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthRiotGames(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthRoblox(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthSalesforce(
    options: OAuthPresetOptions & SalesforceConfig,
  ): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthSeznam(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthShopifyCustomer(
    options: OAuthPresetOptions & ShopifyCustomerConfig,
  ): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthSlack(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthSpotify(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthSteam(options: SteamOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthStrava(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthTikTok(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthTwitch(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthVK(options: OAuthPresetBaseOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthWeChat(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthWorkOS(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthX(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthXsuaa(
    options: OAuthPresetOptions & XsuaaConfig,
  ): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthYandex(options: OAuthPresetOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthZendesk(
    options: OAuthPresetOptions & ZendeskConfig,
  ): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function oauthZitadel(
    options: OAuthPresetOptions & ZitadelConfig,
  ): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function replaceUserSession(event: HamurEvent, data: UserSessionData): Promise<UserSessionData>
  export function requireUserSession(
    event: HamurEvent,
    options?: {
      status?: number
      message?: string
    },
  ): Promise<
    UserSessionData & {
      user: User
      id: string
    }
  >
  export function revokeAccessToken(event: HamurEvent, id: string): Promise<void>
  export function sendAuthLink(
    event: HamurEvent,
    options: {
      purpose: AuthLinkPurpose
      email: string
      data?: unknown
      next?: string
    },
  ): Promise<void>
  export function setUserSession(event: HamurEvent, data: Partial<UserSessionData>): Promise<UserSessionData>
  export function verifyTotp(
    event: HamurEvent,
    secret: string,
    code: string,
    options?: VerifyTotpOptions,
  ): Promise<boolean>
  export function webAuthnAuthenticate(
    options: WebAuthnAuthenticateOptions,
  ): (input: unknown, ctx: HandlerContext) => Promise<unknown>
  export function webAuthnRegister(
    options: WebAuthnRegisterOptions,
  ): (input: unknown, ctx: HandlerContext) => Promise<unknown>
}

// @hamur/auth/middleware
declare module "@hamur/auth/middleware" {
  interface AccessToken {
    id: string
    scopes: string[]
  }
  interface RequiredAccessToken {
    accessToken: AccessToken
    user: User
  }
  interface RequiredUser {
    user: User
    session: UserSessionData & {
      user: User
      id: string
    }
  }
  interface SecureSessionData {}
  interface User {}
  interface UserSession {}
  type UserSessionData = UserSession & {
    user?: User
    secure?: SecureSessionData
  }
  export const requireAccessToken: import("hamur/server").FunctionMiddleware<
    {},
    import("./src/server/access-token.ts").RequiredAccessToken
  >
  export const requireUser: import("hamur/server").FunctionMiddleware<{}, import("./src/server/guard.ts").RequiredUser>
}

// @hamur/auth/route-middleware
declare module "@hamur/auth/route-middleware" {
  export const auth: import("hamur/app").Middleware
  export const guest: import("hamur/app").Middleware
}

// @hamur/auth/react
declare module "@hamur/auth/react" {
  export function AuthState({ placeholder, children }: AuthStateProps): ReactNode
  export interface AuthStateProps {
    placeholder?: ReactNode
    children?: (state: AuthStateSlot) => ReactNode
  }
  export interface AuthStateSlot {
    loggedIn: boolean
    user: User | null
    clear(): Promise<void>
  }
  type PublicUserSession = Omit<UserSessionData, "secure">
  interface SecureSessionData {}
  interface User {}
  export interface UserSession extends UserSessionState {
    fetch(): Promise<void>
    clear(): Promise<void>
  }
  interface UserSession {}
  type UserSessionData = UserSession & {
    user?: User
    secure?: SecureSessionData
  }
  export interface UserSessionState {
    ready: boolean
    loggedIn: boolean
    user: User | null
    session: PublicUserSession | null
  }
  export interface WebAuthn extends WebAuthnCalls {
    isSupported: boolean
  }
  interface WebAuthnCalls {
    register(user: WebAuthnUser): Promise<unknown>
    authenticate(userName?: string): Promise<unknown>
  }
  export interface WebAuthnOptions {
    registerEndpoint: string
    authenticateEndpoint: string
  }
  export interface WebAuthnUser {
    userName: string
    displayName?: string
  }
  export function useUserSession(): UserSession
  export function useWebAuthn({ registerEndpoint, authenticateEndpoint }: WebAuthnOptions): WebAuthn
}

// @hamur/auth/vue
declare module "@hamur/auth/vue" {
  export const AuthState: import("vue").DefineComponent<
    {},
    () =>
      | VNode<
          import("vue").RendererNode,
          import("vue").RendererElement,
          {
            [key: string]: any
          }
        >[]
      | undefined,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<{}> & Readonly<{}>,
    {},
    SlotsType<{
      default?: (state: AuthStateSlot) => VNode[]
      placeholder?: () => VNode[]
    }>,
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  export interface AuthStateSlot {
    loggedIn: boolean
    user: User | null
    clear(): Promise<void>
  }
  type PublicUserSession = Omit<UserSessionData, "secure">
  interface SecureSessionData {}
  interface User {}
  export interface UserSession {
    ready: ComputedRef<boolean>
    loggedIn: ComputedRef<boolean>
    user: ComputedRef<User | null>
    session: ComputedRef<PublicUserSession | null>
    fetch(): Promise<void>
    clear(): Promise<void>
  }
  interface UserSession {}
  type UserSessionData = UserSession & {
    user?: User
    secure?: SecureSessionData
  }
  export interface WebAuthn extends WebAuthnCalls {
    isSupported: Readonly<Ref<boolean>>
  }
  interface WebAuthnCalls {
    register(user: WebAuthnUser): Promise<unknown>
    authenticate(userName?: string): Promise<unknown>
  }
  export interface WebAuthnOptions {
    registerEndpoint: string
    authenticateEndpoint: string
  }
  export interface WebAuthnUser {
    userName: string
    displayName?: string
  }
  export function useUserSession(): UserSession
  export function useWebAuthn(options: WebAuthnOptions): WebAuthn
}

// @hamur/auth/preact
declare module "@hamur/auth/preact" {
  export function AuthState({ placeholder, children }: AuthStateProps): VNode
  export interface AuthStateProps {
    placeholder?: ComponentChildren
    children?: (state: AuthStateSlot) => ComponentChildren
  }
  export interface AuthStateSlot {
    loggedIn: boolean
    user: User | null
    clear(): Promise<void>
  }
  type PublicUserSession = Omit<UserSessionData, "secure">
  interface SecureSessionData {}
  interface User {}
  export interface UserSession extends UserSessionState {
    fetch(): Promise<void>
    clear(): Promise<void>
  }
  interface UserSession {}
  type UserSessionData = UserSession & {
    user?: User
    secure?: SecureSessionData
  }
  export interface UserSessionState {
    ready: boolean
    loggedIn: boolean
    user: User | null
    session: PublicUserSession | null
  }
  export interface WebAuthn extends WebAuthnCalls {
    isSupported: boolean
  }
  interface WebAuthnCalls {
    register(user: WebAuthnUser): Promise<unknown>
    authenticate(userName?: string): Promise<unknown>
  }
  export interface WebAuthnOptions {
    registerEndpoint: string
    authenticateEndpoint: string
  }
  export interface WebAuthnUser {
    userName: string
    displayName?: string
  }
  export function useUserSession(): UserSession
  export function useWebAuthn({ registerEndpoint, authenticateEndpoint }: WebAuthnOptions): WebAuthn
}

// @hamur/auth/svelte
declare module "@hamur/auth/svelte" {
  export { default as AuthState } from "./src/adapters/AuthState.svelte"
  export interface AuthStateSlot {
    loggedIn: boolean
    user: User | null
    clear(): Promise<void>
  }
  type PublicUserSession = Omit<UserSessionData, "secure">
  interface SecureSessionData {}
  interface User {}
  export interface UserSession {
    subscribe(run: (state: UserSessionState) => void): () => void
    fetch(): Promise<void>
    clear(): Promise<void>
  }
  interface UserSession {}
  type UserSessionData = UserSession & {
    user?: User
    secure?: SecureSessionData
  }
  export interface UserSessionState {
    ready: boolean
    loggedIn: boolean
    user: User | null
    session: PublicUserSession | null
  }
  export interface WebAuthn extends WebAuthnCalls {
    isSupported: {
      subscribe(run: (supported: boolean) => void): () => void
    }
  }
  interface WebAuthnCalls {
    register(user: WebAuthnUser): Promise<unknown>
    authenticate(userName?: string): Promise<unknown>
  }
  export interface WebAuthnOptions {
    registerEndpoint: string
    authenticateEndpoint: string
  }
  export interface WebAuthnUser {
    userName: string
    displayName?: string
  }
  export function useUserSession(): UserSession
  export function useWebAuthn(options: WebAuthnOptions): WebAuthn
}

// @hamur/auth/solid
declare module "@hamur/auth/solid" {
  export function AuthState(props: AuthStateProps): JSX.Element
  export interface AuthStateProps {
    placeholder?: JSX.Element
    children?: (state: AuthStateSlot) => JSX.Element
  }
  export interface AuthStateSlot {
    loggedIn: boolean
    user: User | null
    clear(): Promise<void>
  }
  type PublicUserSession = Omit<UserSessionData, "secure">
  interface SecureSessionData {}
  interface User {}
  export interface UserSession {
    ready: Accessor<boolean>
    loggedIn: Accessor<boolean>
    user: Accessor<User | null>
    session: Accessor<PublicUserSession | null>
    fetch(): Promise<void>
    clear(): Promise<void>
  }
  interface UserSession {}
  type UserSessionData = UserSession & {
    user?: User
    secure?: SecureSessionData
  }
  export interface WebAuthn extends WebAuthnCalls {
    isSupported: Accessor<boolean>
  }
  interface WebAuthnCalls {
    register(user: WebAuthnUser): Promise<unknown>
    authenticate(userName?: string): Promise<unknown>
  }
  export interface WebAuthnOptions {
    registerEndpoint: string
    authenticateEndpoint: string
  }
  export interface WebAuthnUser {
    userName: string
    displayName?: string
  }
  export function useUserSession(): UserSession
  export function useWebAuthn(options: WebAuthnOptions): WebAuthn
}

// @hamur/auth/html
declare module "@hamur/auth/html" {
  type PublicUserSession = Omit<UserSessionData, "secure">
  interface SecureSessionData {}
  interface User {}
  export interface UserSession extends UserSessionState {
    fetch(): Promise<void>
    clear(): Promise<void>
  }
  interface UserSession {}
  type UserSessionData = UserSession & {
    user?: User
    secure?: SecureSessionData
  }
  export interface UserSessionState {
    ready: boolean
    loggedIn: boolean
    user: User | null
    session: PublicUserSession | null
  }
  export interface WebAuthn extends WebAuthnCalls {
    isSupported: boolean
  }
  interface WebAuthnCalls {
    register(user: WebAuthnUser): Promise<unknown>
    authenticate(userName?: string): Promise<unknown>
  }
  export interface WebAuthnOptions {
    registerEndpoint: string
    authenticateEndpoint: string
  }
  export interface WebAuthnUser {
    userName: string
    displayName?: string
  }
  export function useUserSession(): UserSession
  export function useWebAuthn(options: WebAuthnOptions): WebAuthn
}

// @hamur/auth/angular
declare module "@hamur/auth/angular" {
  export class AuthState {
    private readonly session
    readonly ready: Signal<boolean>
    readonly loggedIn: Signal<boolean>
    readonly user: Signal<User | null>
    readonly clear: () => Promise<void>
  }
  export interface AuthStateSlot {
    loggedIn: boolean
    user: User | null
    clear(): Promise<void>
  }
  type PublicUserSession = Omit<UserSessionData, "secure">
  interface SecureSessionData {}
  interface User {}
  export interface UserSession {
    ready: Signal<boolean>
    loggedIn: Signal<boolean>
    user: Signal<User | null>
    session: Signal<PublicUserSession | null>
    fetch(): Promise<void>
    clear(): Promise<void>
  }
  interface UserSession {}
  type UserSessionData = UserSession & {
    user?: User
    secure?: SecureSessionData
  }
  export interface WebAuthn extends WebAuthnCalls {
    isSupported: Signal<boolean>
  }
  interface WebAuthnCalls {
    register(user: WebAuthnUser): Promise<unknown>
    authenticate(userName?: string): Promise<unknown>
  }
  export interface WebAuthnOptions {
    registerEndpoint: string
    authenticateEndpoint: string
  }
  export interface WebAuthnUser {
    userName: string
    displayName?: string
  }
  export function injectUserSession(): UserSession
  export function injectWebAuthn(options: WebAuthnOptions): WebAuthn
}
