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

// @hamur/auth/diagnostics
declare module "@hamur/auth/diagnostics" {
  export const DIAGNOSTICS: {
    readonly HAMUR_E5101: {
      readonly title: "An auth option has an invalid value"
      readonly message: "{subject} must be {expected} (got {shown})"
      readonly cause: "An `auth` option has a value the module does not accept. The message names the option and what it expects."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5102: {
      readonly title: "auth.session.storage names a storage that is not mounted"
      readonly message: "auth.session.storage {name} has no mount on the {preset} preset; {hint}"
      readonly cause: "`auth.session.storage` names a storage mount that does not exist on the preset."
      readonly fix: "Mount the storage the message names under `storage`. On Cloudflare, add a `kv_namespaces` entry with binding `SESSION`, or set `storage.session`."
    }
    readonly HAMUR_E5103: {
      readonly title: "A single-use token store cannot run in this build"
      readonly message: '@hamur/auth: {name} needs an atomic increment for single-use {what}; the "session" mount {reason}; set storage.session to dbStorage({{}}) of @hamur/db/storage, or to redis, planetscale or sqlite of hamur/storage'
      readonly cause: "A feature of `@hamur/auth`, or of a module the message names by its option, counts single use (passkey challenges, tokens, TOTP codes), and the `session` storage mount cannot count atomically on this preset. The mount is encrypted, or its driver is not atomic."
      readonly fix: "Mount `storage.session` with a driver that counts atomically, without `encrypt`, as the message says."
    }
    readonly HAMUR_W5104: {
      readonly title: "auth.session.password is a literal in the config"
      readonly message: 'auth.session.password is a literal in the config file, which ends up in the repository; use env("NAME")'
      readonly cause: "`auth.session.password` is a string in the config file, which ends up in the repository."
      readonly fix: 'Declare the variable in `app/env.ts`, write `env("NAME")` and set the secret in the environment.'
    }
    readonly HAMUR_W5105: {
      readonly title: ".env holds HAMUR_KEY and is not ignored by git"
      readonly message: ".env holds HAMUR_KEY and is not ignored by git; add .env to .gitignore"
      readonly cause: "`.env` holds `HAMUR_KEY` and git does not ignore the file."
      readonly fix: "Add `.env` to `.gitignore`."
    }
    readonly HAMUR_W5106: {
      readonly title: "The single-use token store keeps tokens in one process"
      readonly message: '@hamur/auth: single-use tokens and challenges count on the "session" mount ({driver}) in this process only; run one process, or mount storage.session on redis, db or sqlite'
      readonly cause: "Single-use tokens and challenges count on the `session` mount in one process only (the driver is `memory` or `fs`). With several processes, a token could be used twice."
      readonly fix: "Run one process, or mount `storage.session` with a driver that counts atomically."
    }
    readonly HAMUR_E5107: {
      readonly title: "sendAuthLink is used without @hamur/mail"
      readonly message: "@hamur/auth: sendAuthLink needs mail() in use"
      readonly cause: "A server file imports `sendAuthLink` from `@hamur/auth/server`, which sends through `@hamur/mail`, and `mail()` is not in `use`."
      readonly fix: "Install `@hamur/mail`, add `mail()` to `use` and pass its options to the call, or mail a `createAuthToken` link with your own mailer."
    }
    readonly HAMUR_E5108: {
      readonly title: "auth.accessTokens is set without @hamur/db"
      readonly message: "@hamur/auth: auth.accessTokens needs db() in use"
      readonly cause: "Access tokens are rows of the app's table `access_tokens`, and `db()` is not in `use`."
      readonly fix: "Install `@hamur/db` and add `db()` to `use`, or remove `auth.accessTokens`."
    }
    readonly HAMUR_E5109: {
      readonly title: "The access_tokens table is missing or lacks a column"
      readonly message: "@hamur/auth: the access_tokens table problem"
      readonly cause: "`auth.accessTokens` is set, and the migrations of the `default` connection do not give the app the table that access tokens are stored in."
      readonly fix: "Add a migration that creates `access_tokens` with the columns the `@hamur/auth` reference lists."
      readonly retired: true
    }
    readonly HAMUR_E5110: {
      readonly title: "A function of @hamur/auth got an invalid argument"
      readonly message: "{subject} must be {expected} (got {shown})"
      readonly cause: "A function or handler of `@hamur/auth` (`createAccessToken`, `createTotp`, `verifyTotp`, `createAuthToken`, `sendAuthLink`, `oauthHandler`, `webAuthnRegister` and the others) got a value it does not accept. The message names the function, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5111: {
      readonly title: "A function of @hamur/auth needs an option that is not set"
      readonly message: "{subject} needs {requirement}"
      readonly cause: "A handler of `@hamur/auth` needs another option or callback, such as `onSuccess`, `getCredential`, `validateUser`, `pkce` or `clientSecret`, and the app did not give it. The message names the option."
      readonly fix: "Give the option the message names."
    }
    readonly HAMUR_E5112: {
      readonly title: "A callback of a @hamur/auth handler returned the wrong shape"
      readonly message: "{from} must return an array of {{ id, transports? }}"
      readonly cause: "A callback the app gave to a WebAuthn handler (`excludeCredentials`, `allowCredentials`, `getUserHandle`) returned a value of another shape than the handler reads."
      readonly fix: "Return what the message asks for from the callback."
    }
    readonly HAMUR_E5113: {
      readonly title: "oauthHandler with form_post runs under hamur dev without https"
      readonly message: '@hamur/auth: oauthHandler with responseMode "form_post" needs https under hamur dev: its flow cookie is SameSite=None, which a browser drops without Secure; set devServer.https'
      readonly cause: "The `form_post` response mode sets its flow cookie with `SameSite=None`, which a browser drops without `Secure`, and `hamur dev` serves plain http."
      readonly fix: "Set `devServer.https`, or use the `query` response mode."
    }
    readonly HAMUR_E5114: {
      readonly title: "oauthHandler with form_post has no origin check that allows the provider"
      readonly message: "{subject} needs {requirement}"
      readonly cause: "With the `form_post` response mode the provider posts to the callback route from its own origin, and the route's `originCheck.allow` does not list it, so the post is refused."
      readonly fix: "Add the provider's origin to `originCheck.allow` of the callback route in `routeRules`."
    }
    readonly HAMUR_E5115: {
      readonly title: "requireAccessToken is used without auth.accessTokens.user"
      readonly message: "@hamur/auth: access tokens need auth.accessTokens.user in hamur.config.ts"
      readonly cause: "Access tokens belong to a user, and `auth.accessTokens.user` is not set in the config."
      readonly fix: "Set `auth.accessTokens.user` to the file that reads the user, or remove the access tokens."
    }
    readonly HAMUR_E5116: {
      readonly title: "The session user has no id an access token can use"
      readonly message: "@hamur/auth: access tokens need the session user's id, a non-empty string or a number"
      readonly cause: "`createAccessToken` stores the token for the session user's `id`, and the user the app put in the session has none that is a non-empty string or a number."
      readonly fix: "Put a non-empty string or a number in `id` of the session user."
    }
    readonly HAMUR_E5117: {
      readonly title: "requireAccessToken is used on a cached or prerendered route"
      readonly message: "@hamur/auth: requireAccessToken cannot be used with cache or prerender: a stored answer is not checked"
      readonly cause: "A cached or prerendered answer is stored once and sent without checking the token of the request that asks for it."
      readonly fix: "Remove the cache or prerender rule of the route, or do not require an access token there."
    }
    readonly HAMUR_E5118: {
      readonly title: "The user session is written in a request with an access token"
      readonly message: "@hamur/auth: a request with an access token has no user session to write"
      readonly cause: "A request with an access token has no user session, so there is nothing to write."
      readonly fix: "Write the session in a request that has one, or leave the access-token request without a write."
    }
    readonly HAMUR_E5119: {
      readonly title: "The user session is written in a WebSocket hook"
      readonly message: "@hamur/auth: the user session is read-only in WebSocket hooks; write it in an HTTP request"
      readonly cause: "A browser cannot set a cookie from a WebSocket hook, so the session is read-only there."
      readonly fix: "Write the session in an HTTP request."
    }
    readonly HAMUR_E5120: {
      readonly title: "WebAuthn has no rpID in production"
      readonly message: "@hamur/auth: webauthn needs auth.webauthn.rpID or server.allowedHosts in production"
      readonly cause: "A passkey is bound to a relying party id, and in production neither `auth.webauthn.rpID` nor `server.allowedHosts` gives one."
      readonly fix: "Set `auth.webauthn.rpID`, or list the host in `server.allowedHosts`."
    }
    readonly HAMUR_E5121: {
      readonly title: "HAMUR_KEY is not set"
      readonly message: "@hamur/auth needs HAMUR_KEY (run hamur create-key --env, or set it in the deployment)"
      readonly cause: "`@hamur/auth` seals its cookies and tokens with `HAMUR_KEY`, and the run has none."
      readonly fix: "Run `hamur create-key --env` for development, or set `HAMUR_KEY` in the deployment."
    }
    readonly HAMUR_E5122: {
      readonly title: "A single-use feature has no session storage mount"
      readonly message: "@hamur/auth: {name} needs the session storage mount for single-use {what}; set storage.session"
      readonly cause: "A feature of `@hamur/auth`, or of a module the message names by its option, counts single use (passkey challenges, tokens, TOTP codes), and the app has no `session` storage mount to count on."
      readonly fix: "Set `storage.session`, with a driver that counts atomically."
    }
    readonly HAMUR_E5123: {
      readonly title: "An auth option has an invalid value (wrong value without the value)"
      readonly message: "{subject} must be {expected}"
      readonly cause: "An `auth` option has a value the module does not accept. The message names the option and what it expects."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5124: {
      readonly title: "An auth option has an invalid value (missing requirement)"
      readonly message: "{subject} needs {requirement}"
      readonly cause: "An `auth` option has a value the module does not accept. The message names the option and what it expects."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5125: {
      readonly title: "An auth option has an invalid value (Cannot find auth.accessTokens.user …)"
      readonly message: "Cannot find auth.accessTokens.user {user}"
      readonly cause: "An `auth` option has a value the module does not accept. The message names the option and what it expects."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5126: {
      readonly title: "An auth option has an invalid value (unknown key)"
      readonly message: "{subject} has no {name} (it takes: {allowed})"
      readonly cause: "An `auth` option has a value the module does not accept. The message names the option and what it expects."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5127: {
      readonly title: "An auth option has an invalid value (value breaks a rule)"
      readonly message: "{subject} {value} must be {expected}"
      readonly cause: "An `auth` option has a value the module does not accept. The message names the option and what it expects."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5128: {
      readonly title: "An auth option has an invalid value (value not accepted)"
      readonly message: "{subject} {value} is not {expected}"
      readonly cause: "An `auth` option has a value the module does not accept. The message names the option and what it expects."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5129: {
      readonly title: "An auth option has an invalid value (auth.session.cookie cannot set …; use auth.session.maxAge)"
      readonly message: "auth.session.cookie cannot set {key}; use auth.session.maxAge"
      readonly cause: "An `auth` option has a value the module does not accept. The message names the option and what it expects."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5130: {
      readonly title: "A function of @hamur/auth got an invalid argument (wrong value without the value)"
      readonly message: "{subject} must be {expected}"
      readonly cause: "A function or handler of `@hamur/auth` (`createAccessToken`, `createTotp`, `verifyTotp`, `createAuthToken`, `sendAuthLink`, `oauthHandler`, `webAuthnRegister` and the others) got a value it does not accept. The message names the function, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5131: {
      readonly title: "A function of @hamur/auth got an invalid argument (missing requirement)"
      readonly message: "{subject} needs {requirement}"
      readonly cause: "A function or handler of `@hamur/auth` (`createAccessToken`, `createTotp`, `verifyTotp`, `createAuthToken`, `sendAuthLink`, `oauthHandler`, `webAuthnRegister` and the others) got a value it does not accept. The message names the function, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5132: {
      readonly title: "A function of @hamur/auth got an invalid argument (unknown key)"
      readonly message: "{subject} has no {name} (it takes: {allowed})"
      readonly cause: "A function or handler of `@hamur/auth` (`createAccessToken`, `createTotp`, `verifyTotp`, `createAuthToken`, `sendAuthLink`, `oauthHandler`, `webAuthnRegister` and the others) got a value it does not accept. The message names the function, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5133: {
      readonly title: "A function of @hamur/auth got an invalid argument (… takes an object)"
      readonly message: "{name} takes an object"
      readonly cause: "A function or handler of `@hamur/auth` (`createAccessToken`, `createTotp`, `verifyTotp`, `createAuthToken`, `sendAuthLink`, `oauthHandler`, `webAuthnRegister` and the others) got a value it does not accept. The message names the function, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5134: {
      readonly title: "A callback of a @hamur/auth handler returned the wrong shape (… must return an array of { id, transports? } with a base64url id)"
      readonly message: "{from} must return an array of {{ id, transports? }} with a base64url id"
      readonly cause: "A callback the app gave to a WebAuthn handler (`excludeCredentials`, `allowCredentials`, `getUserHandle`) returned a value of another shape than the handler reads."
      readonly fix: "Return what the message asks for from the callback."
    }
    readonly HAMUR_E5135: {
      readonly title: "A callback of a @hamur/auth handler returned the wrong shape (webAuthnRegister getUserHandle must return a base64url user handle of 1 to … bytes, or undefined)"
      readonly message: "webAuthnRegister getUserHandle must return a base64url user handle of 1 to {MAX_HANDLE} bytes, or undefined"
      readonly cause: "A callback the app gave to a WebAuthn handler (`excludeCredentials`, `allowCredentials`, `getUserHandle`) returned a value of another shape than the handler reads."
      readonly fix: "Return what the message asks for from the callback."
    }
    readonly HAMUR_E5136: {
      readonly title: "The access_tokens table has no tenant_id column in an app with tenants"
      readonly message: '@hamur/auth: table "access_tokens" has no column "tenant_id"; an app with tenants needs it'
      readonly cause: "The app lists `site.tenants`, so every access token keeps the tenant it was made on, and no migration of the `default` connection gives `access_tokens` the column `tenant_id`."
      readonly fix: "Add a migration with `alter table access_tokens add column tenant_id text` and, for the tokens that are there, `update access_tokens set tenant_id = 'base'`, or the id of their tenant: a token without one is refused on every site."
    }
  }
}
