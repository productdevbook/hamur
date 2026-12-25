// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/polar
declare module "@hamur/polar" {
  export type BenefitName = NameOf<"benefit">
  export type DisputeStatus = "early_warning" | "prevented" | "needs_response" | "under_review" | "won" | "lost"
  export interface HamurPolar {}
  export type MeterName = NameOf<"meter">
  type NameOf<K extends string> = HamurPolar extends Record<K, infer Name extends string> ? Name : string
  export interface PolarAccessGranted {
    member: string | null
    customer: string
    benefit: BenefitName
  }
  export interface PolarAccessRevoked {
    member: string | null
    customer: string
    benefit: BenefitName
  }
  export interface PolarConfig {
    products: Record<string, PolarProduct>
    meters?: string[]
    server?: PolarServer
    accessToken?: EnvRef
    webhookSecret?: EnvRef
    customer?: string
    redirect?: {
      pricing?: string
      account?: string
    }
  }
  export type PolarInterval = "day" | "week" | "month" | "year"
  export interface PolarOrderDisputed {
    customer: string | null
    order: string
    product: ProductName
    dispute: string
    status: DisputeStatus
    amount: number
    tax: number
    currency: string
    reason: string | null
    answerBy: string | null
  }
  export interface PolarOrderPaid {
    customer: string | null
    order: string
    duplicateOf: string | null
    quantity: number | null
    product: ProductName
    amount: number
    tax: number
    currency: string
    reason: string
    subscription: string | null
    paidAt: string
  }
  export interface PolarOrderRefunded {
    customer: string | null
    order: string
    product: ProductName
    refunded: number
    currency: string
    full: boolean
  }
  export interface PolarProduct {
    benefits: string[]
    per?: "seat" | "unit"
    interval?: PolarInterval
    intervalCount?: number
  }
  export type PolarServer = "production" | "sandbox" | "fake"
  export type ProductName = NameOf<"product">
  const _default: import("hamur/kit").HamurModule<PolarConfig, PolarConfig>
  export { _default as default }
}

// @hamur/polar/server
declare module "@hamur/polar/server" {
  type ApiAddress = {
    line1?: string | null
    line2?: string | null
    postal_code?: string | null
    city?: string | null
    state?: string | null
    country:
      | "AD"
      | "AE"
      | "AF"
      | "AG"
      | "AI"
      | "AL"
      | "AM"
      | "AO"
      | "AQ"
      | "AR"
      | "AS"
      | "AT"
      | "AU"
      | "AW"
      | "AX"
      | "AZ"
      | "BA"
      | "BB"
      | "BD"
      | "BE"
      | "BF"
      | "BG"
      | "BH"
      | "BI"
      | "BJ"
      | "BL"
      | "BM"
      | "BN"
      | "BO"
      | "BQ"
      | "BR"
      | "BS"
      | "BT"
      | "BV"
      | "BW"
      | "BY"
      | "BZ"
      | "CA"
      | "CC"
      | "CD"
      | "CF"
      | "CG"
      | "CH"
      | "CI"
      | "CK"
      | "CL"
      | "CM"
      | "CN"
      | "CO"
      | "CR"
      | "CU"
      | "CV"
      | "CW"
      | "CX"
      | "CY"
      | "CZ"
      | "DE"
      | "DJ"
      | "DK"
      | "DM"
      | "DO"
      | "DZ"
      | "EC"
      | "EE"
      | "EG"
      | "EH"
      | "ER"
      | "ES"
      | "ET"
      | "FI"
      | "FJ"
      | "FK"
      | "FM"
      | "FO"
      | "FR"
      | "GA"
      | "GB"
      | "GD"
      | "GE"
      | "GF"
      | "GG"
      | "GH"
      | "GI"
      | "GL"
      | "GM"
      | "GN"
      | "GP"
      | "GQ"
      | "GR"
      | "GS"
      | "GT"
      | "GU"
      | "GW"
      | "GY"
      | "HK"
      | "HM"
      | "HN"
      | "HR"
      | "HT"
      | "HU"
      | "ID"
      | "IE"
      | "IL"
      | "IM"
      | "IN"
      | "IO"
      | "IQ"
      | "IR"
      | "IS"
      | "IT"
      | "JE"
      | "JM"
      | "JO"
      | "JP"
      | "KE"
      | "KG"
      | "KH"
      | "KI"
      | "KM"
      | "KN"
      | "KP"
      | "KR"
      | "KW"
      | "KY"
      | "KZ"
      | "LA"
      | "LB"
      | "LC"
      | "LI"
      | "LK"
      | "LR"
      | "LS"
      | "LT"
      | "LU"
      | "LV"
      | "LY"
      | "MA"
      | "MC"
      | "MD"
      | "ME"
      | "MF"
      | "MG"
      | "MH"
      | "MK"
      | "ML"
      | "MM"
      | "MN"
      | "MO"
      | "MP"
      | "MQ"
      | "MR"
      | "MS"
      | "MT"
      | "MU"
      | "MV"
      | "MW"
      | "MX"
      | "MY"
      | "MZ"
      | "NA"
      | "NC"
      | "NE"
      | "NF"
      | "NG"
      | "NI"
      | "NL"
      | "NO"
      | "NP"
      | "NR"
      | "NU"
      | "NZ"
      | "OM"
      | "PA"
      | "PE"
      | "PF"
      | "PG"
      | "PH"
      | "PK"
      | "PL"
      | "PM"
      | "PN"
      | "PR"
      | "PS"
      | "PT"
      | "PW"
      | "PY"
      | "QA"
      | "RE"
      | "RO"
      | "RS"
      | "RU"
      | "RW"
      | "SA"
      | "SB"
      | "SC"
      | "SD"
      | "SE"
      | "SG"
      | "SH"
      | "SI"
      | "SJ"
      | "SK"
      | "SL"
      | "SM"
      | "SN"
      | "SO"
      | "SR"
      | "SS"
      | "ST"
      | "SV"
      | "SX"
      | "SY"
      | "SZ"
      | "TC"
      | "TD"
      | "TF"
      | "TG"
      | "TH"
      | "TJ"
      | "TK"
      | "TL"
      | "TM"
      | "TN"
      | "TO"
      | "TR"
      | "TT"
      | "TV"
      | "TW"
      | "TZ"
      | "UA"
      | "UG"
      | "UM"
      | "US"
      | "UY"
      | "UZ"
      | "VA"
      | "VC"
      | "VE"
      | "VG"
      | "VI"
      | "VN"
      | "VU"
      | "WF"
      | "WS"
      | "YE"
      | "YT"
      | "ZA"
      | "ZM"
      | "ZW"
  }
  type ApiAddressDict = {
    line1?: string
    line2?: string
    postal_code?: string
    city?: string
    state?: string
    country: string
  }
  type ApiAddressInput = {
    line1?: string | null
    line2?: string | null
    postal_code?: string | null
    city?: string | null
    state?: string | null
    country:
      | "AD"
      | "AE"
      | "AF"
      | "AG"
      | "AI"
      | "AL"
      | "AM"
      | "AO"
      | "AQ"
      | "AR"
      | "AS"
      | "AT"
      | "AU"
      | "AW"
      | "AX"
      | "AZ"
      | "BA"
      | "BB"
      | "BD"
      | "BE"
      | "BF"
      | "BG"
      | "BH"
      | "BI"
      | "BJ"
      | "BL"
      | "BM"
      | "BN"
      | "BO"
      | "BQ"
      | "BR"
      | "BS"
      | "BT"
      | "BV"
      | "BW"
      | "BY"
      | "BZ"
      | "CA"
      | "CC"
      | "CD"
      | "CF"
      | "CG"
      | "CH"
      | "CI"
      | "CK"
      | "CL"
      | "CM"
      | "CN"
      | "CO"
      | "CR"
      | "CV"
      | "CW"
      | "CX"
      | "CY"
      | "CZ"
      | "DE"
      | "DJ"
      | "DK"
      | "DM"
      | "DO"
      | "DZ"
      | "EC"
      | "EE"
      | "EG"
      | "EH"
      | "ER"
      | "ES"
      | "ET"
      | "FI"
      | "FJ"
      | "FK"
      | "FM"
      | "FO"
      | "FR"
      | "GA"
      | "GB"
      | "GD"
      | "GE"
      | "GF"
      | "GG"
      | "GH"
      | "GI"
      | "GL"
      | "GM"
      | "GN"
      | "GP"
      | "GQ"
      | "GR"
      | "GS"
      | "GT"
      | "GU"
      | "GW"
      | "GY"
      | "HK"
      | "HM"
      | "HN"
      | "HR"
      | "HT"
      | "HU"
      | "ID"
      | "IE"
      | "IL"
      | "IM"
      | "IN"
      | "IO"
      | "IQ"
      | "IS"
      | "IT"
      | "JE"
      | "JM"
      | "JO"
      | "JP"
      | "KE"
      | "KG"
      | "KH"
      | "KI"
      | "KM"
      | "KN"
      | "KR"
      | "KW"
      | "KY"
      | "KZ"
      | "LA"
      | "LB"
      | "LC"
      | "LI"
      | "LK"
      | "LR"
      | "LS"
      | "LT"
      | "LU"
      | "LV"
      | "LY"
      | "MA"
      | "MC"
      | "MD"
      | "ME"
      | "MF"
      | "MG"
      | "MH"
      | "MK"
      | "ML"
      | "MM"
      | "MN"
      | "MO"
      | "MP"
      | "MQ"
      | "MR"
      | "MS"
      | "MT"
      | "MU"
      | "MV"
      | "MW"
      | "MX"
      | "MY"
      | "MZ"
      | "NA"
      | "NC"
      | "NE"
      | "NF"
      | "NG"
      | "NI"
      | "NL"
      | "NO"
      | "NP"
      | "NR"
      | "NU"
      | "NZ"
      | "OM"
      | "PA"
      | "PE"
      | "PF"
      | "PG"
      | "PH"
      | "PK"
      | "PL"
      | "PM"
      | "PN"
      | "PR"
      | "PS"
      | "PT"
      | "PW"
      | "PY"
      | "QA"
      | "RE"
      | "RO"
      | "RS"
      | "RW"
      | "SA"
      | "SB"
      | "SC"
      | "SD"
      | "SE"
      | "SG"
      | "SH"
      | "SI"
      | "SJ"
      | "SK"
      | "SL"
      | "SM"
      | "SN"
      | "SO"
      | "SR"
      | "SS"
      | "ST"
      | "SV"
      | "SX"
      | "SZ"
      | "TC"
      | "TD"
      | "TF"
      | "TG"
      | "TH"
      | "TJ"
      | "TK"
      | "TL"
      | "TM"
      | "TN"
      | "TO"
      | "TR"
      | "TT"
      | "TV"
      | "TW"
      | "TZ"
      | "UA"
      | "UG"
      | "UM"
      | "US"
      | "UY"
      | "UZ"
      | "VA"
      | "VC"
      | "VE"
      | "VG"
      | "VI"
      | "VN"
      | "VU"
      | "WF"
      | "WS"
      | "YE"
      | "YT"
      | "ZA"
      | "ZM"
      | "ZW"
  }
  type ApiAggregationFunction = "count" | "sum" | "max" | "min" | "avg" | "unique"
  type ApiAttachedCustomField = {
    custom_field_id: string
    custom_field: ApiCustomField
    order: number
    required: boolean
  }
  type ApiAttachedCustomFieldCreate = {
    custom_field_id: string
    required: boolean
  }
  type ApiBalanceCreditOrderEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "balance.credit_order"
    metadata: ApiBalanceCreditOrderMetadata
  }
  type ApiBalanceCreditOrderMetadata = {
    order_id: string
    product_id?: string
    subscription_id?: string
    amount: number
    currency: string
    tax_amount: number
    tax_state?: string | null
    tax_country?: string | null
    fee: number
    exchange_rate?: number
  }
  type ApiBalanceDisputeEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "balance.dispute"
    metadata: ApiBalanceDisputeMetadata
  }
  type ApiBalanceDisputeMetadata = {
    transaction_id: string
    dispute_id: string
    order_id?: string
    order_created_at?: string
    product_id?: string
    subscription_id?: string
    amount: number
    currency: string
    presentment_amount: number
    presentment_currency: string
    tax_amount: number
    tax_state?: string | null
    tax_country?: string | null
    fee: number
    exchange_rate?: number
  }
  type ApiBalanceDisputeReversalEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "balance.dispute_reversal"
    metadata: ApiBalanceDisputeMetadata
  }
  type ApiBalanceOrderEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "balance.order"
    metadata: ApiBalanceOrderMetadata
  }
  type ApiBalanceOrderMetadata = {
    transaction_id: string
    order_id: string
    product_id?: string
    subscription_id?: string
    amount: number
    net_amount?: number
    currency: string
    presentment_amount: number
    presentment_currency: string
    tax_amount: number
    tax_state?: string | null
    tax_country?: string | null
    fee: number
    exchange_rate?: number
  }
  type ApiBalanceRefundEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "balance.refund"
    metadata: ApiBalanceRefundMetadata
  }
  type ApiBalanceRefundMetadata = {
    transaction_id: string
    refund_id: string
    order_id?: string
    order_created_at?: string
    product_id?: string
    subscription_id?: string
    amount: number
    currency: string
    presentment_amount: number
    presentment_currency: string
    refundable_amount?: number
    tax_amount: number
    tax_state?: string | null
    tax_country?: string | null
    fee: number
    exchange_rate?: number
  }
  type ApiBalanceRefundReversalEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "balance.refund_reversal"
    metadata: ApiBalanceRefundMetadata
  }
  type ApiBenefit =
    | ApiBenefitCustom
    | ApiBenefitDiscord
    | ApiBenefitGitHubRepository
    | ApiBenefitDownloadables
    | ApiBenefitLicenseKeys
    | ApiBenefitMeterCredit
    | ApiBenefitFeatureFlag
    | ApiBenefitSlackSharedChannel
  type ApiBenefitCreate =
    | ApiBenefitCustomCreate
    | ApiBenefitDiscordCreate
    | ApiBenefitGitHubRepositoryCreate
    | ApiBenefitDownloadablesCreate
    | ApiBenefitLicenseKeysCreate
    | ApiBenefitMeterCreditCreate
    | ApiBenefitFeatureFlagCreate
    | ApiBenefitSlackSharedChannelCreate
  type ApiBenefitCustom = {
    id: string
    created_at: string
    modified_at: string | null
    type: "custom"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
    external_id: string | null
    metadata: ApiMetadataOutputType
    visibility: ApiBenefitVisibility
    catalog_id: string | null
    is_current: boolean
    properties: ApiBenefitCustomProperties
    visibility_configurable: boolean
  }
  type ApiBenefitCustomCreate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    type: "custom"
    description: string
    organization_id?: string | null
    visibility?: ApiBenefitVisibility | null
    properties: ApiBenefitCustomCreateProperties
  }
  type ApiBenefitCustomCreateProperties = {
    note?: string | null | null
  }
  type ApiBenefitCustomProperties = {
    note: string | null | null
  }
  type ApiBenefitCustomPublic = {
    id: string
    created_at: string
    modified_at: string | null
    type: "custom"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
  }
  type ApiBenefitCustomUpdate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    description?: string
    visibility?: ApiBenefitVisibility | null
    type: "custom"
    properties?: ApiBenefitCustomProperties
  }
  type ApiBenefitCycledEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "benefit.cycled"
    metadata: ApiBenefitGrantMetadata
  }
  type ApiBenefitDiscord = {
    id: string
    created_at: string
    modified_at: string | null
    type: "discord"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
    external_id: string | null
    metadata: ApiMetadataOutputType
    visibility: ApiBenefitVisibility
    catalog_id: string | null
    is_current: boolean
    properties: ApiBenefitDiscordProperties
    visibility_configurable: boolean
  }
  type ApiBenefitDiscordCreate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    type: "discord"
    description: string
    organization_id?: string | null
    visibility?: ApiBenefitVisibility | null
    properties: ApiBenefitDiscordCreateProperties
  }
  type ApiBenefitDiscordCreateProperties = {
    guild_id: string
    role_id: string
    kick_member: boolean
  }
  type ApiBenefitDiscordProperties = {
    guild_id: string
    role_id: string
    kick_member: boolean
  }
  type ApiBenefitDiscordPublic = {
    id: string
    created_at: string
    modified_at: string | null
    type: "discord"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
  }
  type ApiBenefitDiscordUpdate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    description?: string
    type: "discord"
    properties?: ApiBenefitDiscordCreateProperties
  }
  type ApiBenefitDownloadableFile = {
    id: string
    organization_id: string
    name: string
    path: string
    mime_type: string
    size: number
    storage_version: string | null
    checksum_etag: string | null
    checksum_sha256_base64: string | null
    checksum_sha256_hex: string | null
    last_modified_at: string | null
    version: string | null
    service: "downloadable"
    is_uploaded: boolean
    created_at: string
    flagged_malicious_at: string | null
    downloaders: number
    downloads: number
    size_readable: string
  }
  type ApiBenefitDownloadables = {
    id: string
    created_at: string
    modified_at: string | null
    type: "downloadables"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
    external_id: string | null
    metadata: ApiMetadataOutputType
    visibility: ApiBenefitVisibility
    catalog_id: string | null
    is_current: boolean
    properties: ApiBenefitDownloadablesProperties
    visibility_configurable: boolean
  }
  type ApiBenefitDownloadablesCreate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    type: "downloadables"
    description: string
    organization_id?: string | null
    visibility?: ApiBenefitVisibility | null
    properties: ApiBenefitDownloadablesCreateProperties
  }
  type ApiBenefitDownloadablesCreateProperties = {
    archived?: {
      [key: string]: boolean
    }
    files: string[]
  }
  type ApiBenefitDownloadablesProperties = {
    archived: {
      [key: string]: boolean
    }
    files: string[]
  }
  type ApiBenefitDownloadablesPublic = {
    id: string
    created_at: string
    modified_at: string | null
    type: "downloadables"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
  }
  type ApiBenefitDownloadablesUpdate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    description?: string
    type: "downloadables"
    properties?: ApiBenefitDownloadablesCreateProperties
  }
  type ApiBenefitFeatureFlag = {
    id: string
    created_at: string
    modified_at: string | null
    type: "feature_flag"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
    external_id: string | null
    metadata: ApiMetadataOutputType
    visibility: ApiBenefitVisibility
    catalog_id: string | null
    is_current: boolean
    properties: ApiBenefitFeatureFlagProperties
    visibility_configurable: boolean
  }
  type ApiBenefitFeatureFlagCreate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    type: "feature_flag"
    description: string
    organization_id?: string | null
    visibility?: ApiBenefitVisibility | null
    properties: ApiBenefitFeatureFlagCreateProperties
  }
  type ApiBenefitFeatureFlagCreateProperties = {
    [key: string]: unknown
  }
  type ApiBenefitFeatureFlagProperties = {
    [key: string]: unknown
  }
  type ApiBenefitFeatureFlagPublic = {
    id: string
    created_at: string
    modified_at: string | null
    type: "feature_flag"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
  }
  type ApiBenefitFeatureFlagUpdate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    description?: string
    visibility?: ApiBenefitVisibility | null
    type: "feature_flag"
    properties?: ApiBenefitFeatureFlagProperties
  }
  type ApiBenefitGitHubRepository = {
    id: string
    created_at: string
    modified_at: string | null
    type: "github_repository"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
    external_id: string | null
    metadata: ApiMetadataOutputType
    visibility: ApiBenefitVisibility
    catalog_id: string | null
    is_current: boolean
    properties: ApiBenefitGitHubRepositoryProperties
    visibility_configurable: boolean
  }
  type ApiBenefitGitHubRepositoryCreate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    type: "github_repository"
    description: string
    organization_id?: string | null
    visibility?: ApiBenefitVisibility | null
    properties: ApiBenefitGitHubRepositoryCreateProperties
  }
  type ApiBenefitGitHubRepositoryCreateProperties = {
    repository_owner: string
    repository_name: string
    permission: "pull" | "triage" | "push" | "maintain" | "admin"
  }
  type ApiBenefitGitHubRepositoryProperties = {
    repository_owner: string
    repository_name: string
    permission: "pull" | "triage" | "push" | "maintain" | "admin"
  }
  type ApiBenefitGitHubRepositoryPublic = {
    id: string
    created_at: string
    modified_at: string | null
    type: "github_repository"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
  }
  type ApiBenefitGitHubRepositoryUpdate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    description?: string
    type: "github_repository"
    properties?: ApiBenefitGitHubRepositoryCreateProperties
  }
  type ApiBenefitGrant = {
    manually_granted_at: string | null
    manually_revoked_at: string | null
    created_at: string
    modified_at: string | null
    id: string
    granted_at?: string | null
    is_granted: boolean
    revoked_at?: string | null
    is_revoked: boolean
    subscription_id: string | null
    order_id: string | null
    customer_id: string
    member_id?: string | null
    benefit_id: string
    error?: ApiBenefitGrantError | null
    customer: ApiCustomer
    member?: ApiMember | null
    benefit: ApiBenefit
    properties:
      | ApiBenefitGrantDiscordProperties
      | ApiBenefitGrantGitHubRepositoryProperties
      | ApiBenefitGrantDownloadablesProperties
      | ApiBenefitGrantLicenseKeysProperties
      | ApiBenefitGrantCustomProperties
      | ApiBenefitGrantFeatureFlagProperties
      | ApiBenefitGrantSlackSharedChannelProperties
  }
  type ApiBenefitGrantCreate = {
    customer_id: string
    benefit_id: string
    member_id?: string | null
  }
  type ApiBenefitGrantCreateExternal = {
    external_customer_id: string
    external_benefit_id: string
    external_member_id?: string | null
    organization_id?: string | null
  }
  type ApiBenefitGrantCustomProperties = {
    [key: string]: unknown
  }
  type ApiBenefitGrantDiscordProperties = {
    account_id?: string | null
    guild_id?: string
    role_id?: string
    granted_account_id?: string
  }
  type ApiBenefitGrantDownloadablesProperties = {
    files?: string[]
  }
  type ApiBenefitGrantError = {
    message: string
    type: string
    timestamp: string
  }
  type ApiBenefitGrantFeatureFlagProperties = {
    [key: string]: unknown
  }
  type ApiBenefitGrantGitHubRepositoryProperties = {
    account_id?: string | null
    repository_owner?: string
    repository_name?: string
    permission?: "pull" | "triage" | "push" | "maintain" | "admin"
    granted_account_id?: string
  }
  type ApiBenefitGrantLicenseKeysProperties = {
    user_provided_key?: string
    license_key_id?: string
    display_key?: string
  }
  type ApiBenefitGrantMetadata = {
    benefit_id: string
    benefit_grant_id: string
    benefit_type: ApiBenefitType
    member_id?: string
  }
  type ApiBenefitGrantSlackSharedChannelProperties = {
    invited_email?: string
    channel_id?: string
    channel_name?: string
    invite_id?: string
    invite_url?: string
    connected_team_id?: string
  }
  type ApiBenefitGrantSortProperty =
    "created_at" | "-created_at" | "granted_at" | "-granted_at" | "revoked_at" | "-revoked_at"
  type ApiBenefitGrantUpdate = {
    manually_revoked_at?: null
  }
  type ApiBenefitGrantedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "benefit.granted"
    metadata: ApiBenefitGrantMetadata
  }
  type ApiBenefitLicenseKeyActivationCreateProperties = {
    limit: number
    enable_customer_admin: boolean
  }
  type ApiBenefitLicenseKeyActivationProperties = {
    limit: number
    enable_customer_admin: boolean
  }
  type ApiBenefitLicenseKeyExpirationProperties = {
    ttl: number
    timeframe: "year" | "month" | "day"
  }
  type ApiBenefitLicenseKeys = {
    id: string
    created_at: string
    modified_at: string | null
    type: "license_keys"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
    external_id: string | null
    metadata: ApiMetadataOutputType
    visibility: ApiBenefitVisibility
    catalog_id: string | null
    is_current: boolean
    properties: ApiBenefitLicenseKeysProperties
    visibility_configurable: boolean
  }
  type ApiBenefitLicenseKeysCreate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    type: "license_keys"
    description: string
    organization_id?: string | null
    visibility?: ApiBenefitVisibility | null
    properties: ApiBenefitLicenseKeysCreateProperties
  }
  type ApiBenefitLicenseKeysCreateProperties = {
    prefix?: string | null
    expires?: ApiBenefitLicenseKeyExpirationProperties | null
    activations?: ApiBenefitLicenseKeyActivationCreateProperties | null
    limit_usage?: number | null
  }
  type ApiBenefitLicenseKeysProperties = {
    prefix: string | null
    expires: ApiBenefitLicenseKeyExpirationProperties | null
    activations: ApiBenefitLicenseKeyActivationProperties | null
    limit_usage: number | null
  }
  type ApiBenefitLicenseKeysPublic = {
    id: string
    created_at: string
    modified_at: string | null
    type: "license_keys"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
  }
  type ApiBenefitLicenseKeysUpdate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    description?: string
    visibility?: ApiBenefitVisibility | null
    type: "license_keys"
    properties?: ApiBenefitLicenseKeysCreateProperties
  }
  type ApiBenefitManuallyGrantedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "benefit.manually_granted"
    metadata: ApiBenefitGrantMetadata
  }
  type ApiBenefitManuallyRevokedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "benefit.manually_revoked"
    metadata: ApiBenefitGrantMetadata
  }
  type ApiBenefitMeterCredit = {
    id: string
    created_at: string
    modified_at: string | null
    type: "meter_credit"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
    external_id: string | null
    metadata: ApiMetadataOutputType
    visibility: ApiBenefitVisibility
    catalog_id: string | null
    is_current: boolean
    properties: ApiBenefitMeterCreditProperties
    visibility_configurable: boolean
  }
  type ApiBenefitMeterCreditCreate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    type: "meter_credit"
    description: string
    organization_id?: string | null
    visibility?: ApiBenefitVisibility | null
    properties: ApiBenefitMeterCreditCreateProperties
  }
  type ApiBenefitMeterCreditCreateProperties = {
    units: number
    rollover: boolean
    prorate?: boolean
    meter_id: string
  }
  type ApiBenefitMeterCreditProperties = {
    units: number
    rollover: boolean
    prorate?: boolean
    meter_id: string
  }
  type ApiBenefitMeterCreditPublic = {
    id: string
    created_at: string
    modified_at: string | null
    type: "meter_credit"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
    properties: ApiBenefitMeterCreditPublicProperties
  }
  type ApiBenefitMeterCreditPublicProperties = {
    units: number
    meter_id: string
  }
  type ApiBenefitMeterCreditUpdate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    description?: string
    visibility?: ApiBenefitVisibility | null
    type: "meter_credit"
    properties?: ApiBenefitMeterCreditCreateProperties
  }
  type ApiBenefitPublic =
    | ApiBenefitCustomPublic
    | ApiBenefitDiscordPublic
    | ApiBenefitGitHubRepositoryPublic
    | ApiBenefitDownloadablesPublic
    | ApiBenefitLicenseKeysPublic
    | ApiBenefitFeatureFlagPublic
    | ApiBenefitSlackSharedChannelPublic
    | ApiBenefitMeterCreditPublic
  type ApiBenefitRevokedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "benefit.revoked"
    metadata: ApiBenefitGrantMetadata
  }
  type ApiBenefitSlackSharedChannel = {
    id: string
    created_at: string
    modified_at: string | null
    type: "slack_shared_channel"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
    external_id: string | null
    metadata: ApiMetadataOutputType
    visibility: ApiBenefitVisibility
    catalog_id: string | null
    is_current: boolean
    properties: ApiBenefitSlackSharedChannelProperties
    visibility_configurable: boolean
  }
  type ApiBenefitSlackSharedChannelCreate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    type: "slack_shared_channel"
    description: string
    organization_id?: string | null
    visibility?: ApiBenefitVisibility | null
    properties: ApiBenefitSlackSharedChannelCreateProperties
  }
  type ApiBenefitSlackSharedChannelCreateProperties = {
    slack_integration_id: string
    channel_name_template: string
    private?: boolean
    welcome_message?: string | null
    archive_on_revoke?: boolean
    team_invitees?: string[]
  }
  type ApiBenefitSlackSharedChannelProperties = {
    slack_integration_id: string
    channel_name_template: string
    private?: boolean
    welcome_message?: string | null
    archive_on_revoke?: boolean
    team_invitees?: string[]
  }
  type ApiBenefitSlackSharedChannelPublic = {
    id: string
    created_at: string
    modified_at: string | null
    type: "slack_shared_channel"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
  }
  type ApiBenefitSlackSharedChannelUpdate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    description?: string
    type: "slack_shared_channel"
    properties?: ApiBenefitSlackSharedChannelCreateProperties
  }
  type ApiBenefitSortProperty =
    "created_at" | "-created_at" | "description" | "-description" | "type" | "-type" | "user_order" | "-user_order"
  type ApiBenefitType =
    | "custom"
    | "discord"
    | "github_repository"
    | "downloadables"
    | "license_keys"
    | "meter_credit"
    | "feature_flag"
    | "slack_shared_channel"
  type ApiBenefitUnrevokedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "benefit.unrevoked"
    metadata: ApiBenefitGrantMetadata
  }
  type ApiBenefitUpdatedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "benefit.updated"
    metadata: ApiBenefitGrantMetadata
  }
  type ApiBenefitVisibility = "draft" | "private" | "public"
  type ApiBillingAddressFieldMode = "required" | "optional" | "disabled"
  type ApiCardPayment = {
    created_at: string
    modified_at: string | null
    id: string
    processor: ApiPaymentProcessor
    status: ApiPaymentStatus
    amount: number
    currency: string
    method: "card"
    trigger: ApiPaymentTrigger | null
    decline_reason: string | null
    decline_message: string | null
    organization_id: string
    checkout_id: string | null
    order_id: string | null
    processor_metadata?: {
      [key: string]: unknown
    }
    method_metadata: ApiCardPaymentMetadata
  }
  type ApiCardPaymentMetadata = {
    brand: string
    last4: string
    wallet: string | null
  }
  type ApiCatalogStatus = "draft" | "live" | "archived"
  type ApiCheckout = {
    id: string
    created_at: string
    modified_at: string | null
    custom_field_data?: {
      [key: string]: string | number | boolean | null
    }
    payment_processor: ApiPaymentProcessor
    status: ApiCheckoutStatus
    client_secret: string
    url: string
    expires_at: string
    success_url: string
    return_url: string | null
    embed_origin: string | null
    amount: number
    seats?: number | null
    min_seats?: number | null
    max_seats?: number | null
    units: number | null
    min_units: number | null
    max_units: number | null
    discount_amount: number
    net_amount: number
    tax_amount: number | null
    tax_behavior: ApiTaxBehavior | null
    total_amount: number
    currency: string
    allow_trial: boolean | null
    active_trial_interval: ApiTrialInterval | null
    active_trial_interval_count: number | null
    trial_end: string | null
    organization_id: string
    product_id: string | null
    discount_id: string | null
    allow_discount_codes: boolean
    require_billing_address: boolean
    is_discount_applicable: boolean
    is_free_product_price: boolean
    is_payment_required: boolean
    is_payment_setup_required: boolean
    is_payment_form_required: boolean
    customer_id: string | null
    is_business_customer: boolean
    customer_name: string | null
    customer_email: string | null
    customer_ip_address: string | null
    customer_billing_name: string | null
    customer_billing_address: ApiAddress | null
    customer_tax_id: string | null
    locale?: string | null
    payment_method_type: string | null
    payment_processor_metadata: {
      [key: string]: string
    }
    billing_address_fields: ApiCheckoutBillingAddressFields
    trial_interval: ApiTrialInterval | null
    trial_interval_count: number | null
    metadata: ApiMetadataOutputType
    external_customer_id: string | null
    products: ApiCheckoutProduct[]
    product: ApiCheckoutProduct | null
    product_price: ApiProductPrice | null
    prices: {
      [key: string]: ApiProductPrice[]
    } | null
    discount:
      | ApiCheckoutDiscountFixedOnceForeverDuration
      | ApiCheckoutDiscountFixedRepeatDuration
      | ApiCheckoutDiscountPercentageOnceForeverDuration
      | ApiCheckoutDiscountPercentageRepeatDuration
      | null
    subscription_id: string | null
    attached_custom_fields: ApiAttachedCustomField[] | null
    customer_metadata: {
      [key: string]: string | number | boolean
    }
  }
  type ApiCheckoutBillingAddressFields = {
    country: ApiBillingAddressFieldMode
    state: ApiBillingAddressFieldMode
    city: ApiBillingAddressFieldMode
    postal_code: ApiBillingAddressFieldMode
    line1: ApiBillingAddressFieldMode
    line2: ApiBillingAddressFieldMode
  }
  type ApiCheckoutCreate = ApiCheckoutProductsCreate | ApiCheckoutProductsExternalCreate
  type ApiCheckoutCreatedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "checkout.created"
    metadata: ApiCheckoutCreatedMetadata
  }
  type ApiCheckoutCreatedMetadata = {
    checkout_id: string
    checkout_status: string
    product_id?: string
  }
  type ApiCheckoutDiscountFixedOnceForeverDuration = {
    duration: ApiDiscountDuration
    type: ApiDiscountType
    amounts: {
      [key: string]: number
    }
    id: string
    name: string
    code: string | null
  }
  type ApiCheckoutDiscountFixedRepeatDuration = {
    duration: ApiDiscountDuration
    duration_in_months: number
    type: ApiDiscountType
    amounts: {
      [key: string]: number
    }
    id: string
    name: string
    code: string | null
  }
  type ApiCheckoutDiscountPercentageOnceForeverDuration = {
    duration: ApiDiscountDuration
    type: ApiDiscountType
    basis_points: number
    id: string
    name: string
    code: string | null
  }
  type ApiCheckoutDiscountPercentageRepeatDuration = {
    duration: ApiDiscountDuration
    duration_in_months: number
    type: ApiDiscountType
    basis_points: number
    id: string
    name: string
    code: string | null
  }
  type ApiCheckoutLink = {
    id: string
    created_at: string
    modified_at: string | null
    trial_interval: ApiTrialInterval | null
    trial_interval_count: number | null
    metadata: ApiMetadataOutputType
    payment_processor: ApiPaymentProcessor
    trial_payment_setup_required: boolean | null
    client_secret: string
    success_url: string | null
    return_url: string | null
    label: string | null
    allow_discount_codes: boolean
    require_billing_address: boolean
    discount_id: string | null
    seats: number | null
    units: number | null
    organization_id: string
    products: ApiCheckoutLinkProduct[]
    discount:
      | ApiDiscountFixedOnceForeverDurationBase
      | ApiDiscountFixedRepeatDurationBase
      | ApiDiscountPercentageOnceForeverDurationBase
      | ApiDiscountPercentageRepeatDurationBase
      | null
    url: string
  }
  type ApiCheckoutLinkCreateProducts = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    trial_interval?: ApiTrialInterval | null
    trial_interval_count?: number | null
    trial_payment_setup_required?: boolean | null
    payment_processor: "stripe"
    label?: string | null
    allow_discount_codes?: boolean
    require_billing_address?: boolean
    discount_id?: string | null
    seats?: number | null
    units?: number | null
    success_url?: string | null
    return_url?: string | null
    products: string[]
  }
  type ApiCheckoutLinkProduct = {
    metadata: ApiMetadataOutputType
    id: string
    created_at: string
    modified_at: string | null
    trial_interval: ApiTrialInterval | null
    trial_interval_count: number | null
    name: string
    description: string | null
    visibility: ApiProductVisibility
    recurring_interval: ApiRecurringInterval | null
    recurring_interval_count: number | null
    meter_interval: ApiRecurringInterval | null
    meter_interval_count: number | null
    is_recurring: boolean
    is_archived: boolean
    organization_id: string
    prices: ApiProductPrice[]
    benefits: ApiBenefitPublic[]
    medias: ApiProductMediaFileRead[]
  }
  type ApiCheckoutLinkSortProperty =
    | "created_at"
    | "-created_at"
    | "label"
    | "-label"
    | "success_url"
    | "-success_url"
    | "allow_discount_codes"
    | "-allow_discount_codes"
  type ApiCheckoutLinkUpdate = {
    trial_interval?: ApiTrialInterval | null
    trial_interval_count?: number | null
    metadata?: {
      [key: string]: string | number | boolean
    }
    trial_payment_setup_required?: boolean | null
    products?: string[]
    label?: string | null
    allow_discount_codes?: boolean
    require_billing_address?: boolean
    discount_id?: string | null
    seats?: number | null
    units?: number | null
    success_url?: string | null
    return_url?: string | null
  }
  type ApiCheckoutProduct = {
    id: string
    created_at: string
    modified_at: string | null
    trial_interval: ApiTrialInterval | null
    trial_interval_count: number | null
    name: string
    description: string | null
    visibility: ApiProductVisibility
    recurring_interval: ApiRecurringInterval | null
    recurring_interval_count: number | null
    meter_interval: ApiRecurringInterval | null
    meter_interval_count: number | null
    is_recurring: boolean
    is_archived: boolean
    organization_id: string
    catalog_id: string | null
    is_current: boolean
    prices: ApiProductPrice[]
    benefits: ApiBenefitPublic[]
    medias: ApiProductMediaFileRead[]
  }
  type ApiCheckoutProductsCreate = {
    trial_interval?: ApiTrialInterval | null
    trial_interval_count?: number | null
    metadata?: {
      [key: string]: string | number | boolean
    }
    custom_field_data?: {
      [key: string]: string | number | boolean | null
    }
    discount_id?: string | null
    allow_discount_codes?: boolean
    require_billing_address?: boolean
    amount?: number | null
    seats?: number | null
    min_seats?: number | null
    max_seats?: number | null
    units?: number | null
    min_units?: number | null
    max_units?: number | null
    allow_trial?: boolean
    customer_id?: string | null
    is_business_customer?: boolean
    external_customer_id?: string | null
    customer_name?: string | null
    customer_email?: string | null
    customer_ip_address?: string | null
    customer_billing_name?: string | null
    customer_billing_address?: ApiAddressInput | null
    customer_tax_id?: string | null
    customer_metadata?: {
      [key: string]: string | number | boolean
    }
    subscription_id?: string | null
    success_url?: string | null
    return_url?: string | null
    embed_origin?: string | null
    locale?: string | null
    currency?: ApiPresentmentCurrency | null
    products: string[]
    prices?: {
      [key: string]: (
        | ApiProductPriceFixedCreate
        | ApiProductPriceCustomCreate
        | ApiProductPriceSeatBasedCreate
        | ApiProductPriceUnitBasedCreate
        | ApiProductPriceMeteredUnitCreate
        | ApiProductPriceMeteredTiersCreate
      )[]
    } | null
  }
  type ApiCheckoutProductsExternalCreate = {
    trial_interval?: ApiTrialInterval | null
    trial_interval_count?: number | null
    metadata?: {
      [key: string]: string | number | boolean
    }
    custom_field_data?: {
      [key: string]: string | number | boolean | null
    }
    discount_id?: string | null
    allow_discount_codes?: boolean
    require_billing_address?: boolean
    amount?: number | null
    seats?: number | null
    min_seats?: number | null
    max_seats?: number | null
    units?: number | null
    min_units?: number | null
    max_units?: number | null
    allow_trial?: boolean
    customer_id?: string | null
    is_business_customer?: boolean
    external_customer_id?: string | null
    customer_name?: string | null
    customer_email?: string | null
    customer_ip_address?: string | null
    customer_billing_name?: string | null
    customer_billing_address?: ApiAddressInput | null
    customer_tax_id?: string | null
    customer_metadata?: {
      [key: string]: string | number | boolean
    }
    subscription_id?: string | null
    success_url?: string | null
    return_url?: string | null
    embed_origin?: string | null
    locale?: string | null
    currency?: ApiPresentmentCurrency | null
    external_products: string[]
    prices?: {
      [key: string]: (
        | ApiProductPriceFixedCreate
        | ApiProductPriceCustomCreate
        | ApiProductPriceSeatBasedCreate
        | ApiProductPriceUnitBasedCreate
        | ApiProductPriceMeteredUnitCreate
        | ApiProductPriceMeteredTiersCreate
      )[]
    } | null
  }
  type ApiCheckoutSortProperty = "created_at" | "-created_at" | "expires_at" | "-expires_at" | "status" | "-status"
  type ApiCheckoutStatus = "open" | "expired" | "confirmed" | "succeeded" | "failed"
  type ApiCheckoutUpdate = {
    custom_field_data?: {
      [key: string]: string | number | boolean | null
    }
    product_id?: string
    amount?: number
    seats?: number
    units?: number
    is_business_customer?: boolean
    customer_name?: string | null
    customer_email?: string | null
    customer_billing_name?: string | null
    customer_billing_address?: ApiAddressInput
    customer_tax_id?: string | null
    locale?: string | null
    trial_interval?: ApiTrialInterval | null
    trial_interval_count?: number | null
    metadata?: {
      [key: string]: string | number | boolean
    }
    external_product_id?: string
    currency?: ApiPresentmentCurrency
    discount_id?: string | null
    allow_discount_codes?: boolean
    require_billing_address?: boolean
    allow_trial?: boolean
    customer_ip_address?: string | null
    customer_metadata?: {
      [key: string]: string | number | boolean
    }
    success_url?: string | null
    return_url?: string | null
    embed_origin?: string | null
  }
  type ApiCostMetadata_Input = {
    amount: number | string
    currency: string
  }
  type ApiCostMetadata_Output = {
    amount: string
    currency: string
  }
  type ApiCountAggregation = {
    func?: "count"
  }
  type ApiCursorPagination = {
    has_next_page: boolean
  }
  type ApiCustomField =
    ApiCustomFieldText | ApiCustomFieldNumber | ApiCustomFieldDate | ApiCustomFieldCheckbox | ApiCustomFieldSelect
  type ApiCustomFieldCheckbox = {
    created_at: string
    modified_at: string | null
    id: string
    metadata: ApiMetadataOutputType
    type: "checkbox"
    slug: string
    name: string
    organization_id: string
    catalog_id: string | null
    is_current: boolean
    properties: ApiCustomFieldCheckboxProperties
  }
  type ApiCustomFieldCheckboxProperties = {
    form_label?: string
    form_help_text?: string
    form_placeholder?: string
  }
  type ApiCustomFieldCreate =
    | ApiCustomFieldCreateText
    | ApiCustomFieldCreateNumber
    | ApiCustomFieldCreateDate
    | ApiCustomFieldCreateCheckbox
    | ApiCustomFieldCreateSelect
  type ApiCustomFieldCreateCheckbox = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    type: "checkbox"
    slug: string
    name: string
    organization_id?: string | null
    properties: ApiCustomFieldCheckboxProperties
  }
  type ApiCustomFieldCreateDate = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    type: "date"
    slug: string
    name: string
    organization_id?: string | null
    properties: ApiCustomFieldDateProperties
  }
  type ApiCustomFieldCreateNumber = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    type: "number"
    slug: string
    name: string
    organization_id?: string | null
    properties: ApiCustomFieldNumberProperties
  }
  type ApiCustomFieldCreateSelect = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    type: "select"
    slug: string
    name: string
    organization_id?: string | null
    properties: ApiCustomFieldSelectProperties
  }
  type ApiCustomFieldCreateText = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    type: "text"
    slug: string
    name: string
    organization_id?: string | null
    properties: ApiCustomFieldTextProperties
  }
  type ApiCustomFieldDate = {
    created_at: string
    modified_at: string | null
    id: string
    metadata: ApiMetadataOutputType
    type: "date"
    slug: string
    name: string
    organization_id: string
    catalog_id: string | null
    is_current: boolean
    properties: ApiCustomFieldDateProperties
  }
  type ApiCustomFieldDateProperties = {
    form_label?: string
    form_help_text?: string
    form_placeholder?: string
    ge?: number
    le?: number
  }
  type ApiCustomFieldNumber = {
    created_at: string
    modified_at: string | null
    id: string
    metadata: ApiMetadataOutputType
    type: "number"
    slug: string
    name: string
    organization_id: string
    catalog_id: string | null
    is_current: boolean
    properties: ApiCustomFieldNumberProperties
  }
  type ApiCustomFieldNumberProperties = {
    form_label?: string
    form_help_text?: string
    form_placeholder?: string
    ge?: number
    le?: number
  }
  type ApiCustomFieldSelect = {
    created_at: string
    modified_at: string | null
    id: string
    metadata: ApiMetadataOutputType
    type: "select"
    slug: string
    name: string
    organization_id: string
    catalog_id: string | null
    is_current: boolean
    properties: ApiCustomFieldSelectProperties
  }
  type ApiCustomFieldSelectOption = {
    value: string
    label: string
  }
  type ApiCustomFieldSelectProperties = {
    form_label?: string
    form_help_text?: string
    form_placeholder?: string
    options: ApiCustomFieldSelectOption[]
  }
  type ApiCustomFieldSortProperty =
    "created_at" | "-created_at" | "slug" | "-slug" | "name" | "-name" | "type" | "-type"
  type ApiCustomFieldText = {
    created_at: string
    modified_at: string | null
    id: string
    metadata: ApiMetadataOutputType
    type: "text"
    slug: string
    name: string
    organization_id: string
    catalog_id: string | null
    is_current: boolean
    properties: ApiCustomFieldTextProperties
  }
  type ApiCustomFieldTextProperties = {
    form_label?: string
    form_help_text?: string
    form_placeholder?: string
    textarea?: boolean
    min_length?: number
    max_length?: number
  }
  type ApiCustomFieldType = "text" | "number" | "date" | "checkbox" | "select"
  type ApiCustomFieldUpdate =
    | ApiCustomFieldUpdateText
    | ApiCustomFieldUpdateNumber
    | ApiCustomFieldUpdateDate
    | ApiCustomFieldUpdateCheckbox
    | ApiCustomFieldUpdateSelect
  type ApiCustomFieldUpdateCheckbox = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    name?: string
    slug?: string
    type: "checkbox"
    properties?: ApiCustomFieldCheckboxProperties
  }
  type ApiCustomFieldUpdateDate = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    name?: string
    slug?: string
    type: "date"
    properties?: ApiCustomFieldDateProperties
  }
  type ApiCustomFieldUpdateNumber = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    name?: string
    slug?: string
    type: "number"
    properties?: ApiCustomFieldNumberProperties
  }
  type ApiCustomFieldUpdateSelect = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    name?: string
    slug?: string
    type: "select"
    properties?: ApiCustomFieldSelectProperties
  }
  type ApiCustomFieldUpdateText = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    name?: string
    slug?: string
    type: "text"
    properties?: ApiCustomFieldTextProperties
  }
  type ApiCustomer = ApiCustomerIndividual | ApiCustomerTeam
  type ApiCustomerCancellationReason =
    | "customer_service"
    | "low_quality"
    | "missing_features"
    | "switched_service"
    | "too_complex"
    | "too_expensive"
    | "unused"
    | "other"
  type ApiCustomerCreate = ApiCustomerIndividualCreate | ApiCustomerTeamCreate
  type ApiCustomerCreatedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "customer.created"
    metadata: ApiCustomerCreatedMetadata
  }
  type ApiCustomerCreatedMetadata = {
    customer_id: string
    customer_email: string | null
    customer_name: string | null
    customer_external_id: string | null
  }
  type ApiCustomerDeletedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "customer.deleted"
    metadata: ApiCustomerDeletedMetadata
  }
  type ApiCustomerDeletedMetadata = {
    customer_id: string
    customer_email: string | null
    customer_name: string | null
    customer_external_id: string | null
  }
  type ApiCustomerIndividual = {
    id: string
    created_at: string
    modified_at: string | null
    metadata: ApiMetadataOutputType
    external_id?: string | null
    email: string
    email_verified: boolean
    type: "individual"
    name: string | null
    billing_name: string | null
    billing_address: ApiAddress | null
    tax_id: [string, ApiTaxIDFormat] | null
    locale?: string | null
    organization_id: string
    default_payment_method_id?: string | null
    deleted_at: string | null
    first_user_event_at: string | null
    avatar_url: string | null
  }
  type ApiCustomerIndividualCreate = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    external_id?: string | null
    name?: string | null
    billing_name?: string | null
    billing_address?: ApiAddressInput | null
    tax_id?: string | null
    locale?: string | null
    organization_id?: string | null
    owner?: ApiMemberOwnerCreate | null
    type?: "individual"
    email: string
  }
  type ApiCustomerMeter = {
    id: string
    created_at: string
    modified_at: string | null
    customer_id: string
    meter_id: string
    consumed_units: number
    credited_units: number
    balance: number
    customer: ApiCustomer
    meter: ApiMeter
  }
  type ApiCustomerMeterCreditsExternalIDCreate = {
    units: number
    rollover?: boolean
    external_id?: string | null
    external_customer_id: string
    external_meter_id: string
  }
  type ApiCustomerMeterCreditsIDCreate = {
    units: number
    rollover?: boolean
    external_id?: string | null
    customer_id: string
    meter_id: string
  }
  type ApiCustomerMeterSortProperty =
    | "created_at"
    | "-created_at"
    | "modified_at"
    | "-modified_at"
    | "customer_id"
    | "-customer_id"
    | "customer_name"
    | "-customer_name"
    | "meter_id"
    | "-meter_id"
    | "meter_name"
    | "-meter_name"
    | "consumed_units"
    | "-consumed_units"
    | "credited_units"
    | "-credited_units"
    | "balance"
    | "-balance"
  type ApiCustomerPaymentMethodCard = {
    id: string
    created_at: string
    modified_at: string | null
    processor: ApiPaymentProcessor
    customer_id: string
    type: "card"
    method_metadata: ApiPaymentMethodCardMetadata
    is_default: boolean
  }
  type ApiCustomerPaymentMethodGeneric = {
    id: string
    created_at: string
    modified_at: string | null
    processor: ApiPaymentProcessor
    customer_id: string
    type: string
    is_default: boolean
  }
  type ApiCustomerPaymentMethodKrCard = {
    id: string
    created_at: string
    modified_at: string | null
    processor: ApiPaymentProcessor
    customer_id: string
    type: "kr_card"
    method_metadata: ApiPaymentMethodKrCardMetadata
    is_default: boolean
  }
  type ApiCustomerPortalCustomerSettings = {
    allow_email_change?: boolean
  }
  type ApiCustomerPortalSubscriptionSettings = {
    update_seats: boolean
    update_plan: boolean
    update_units?: boolean
    pause?: boolean
  }
  type ApiCustomerPortalUsageSettings = {
    show: boolean
  }
  type ApiCustomerSeat = {
    created_at: string
    modified_at: string | null
    id: string
    subscription_id: string | null
    order_id: string | null
    status: ApiSeatStatus
    customer_id: string | null
    member_id: string | null
    member: ApiMember | null
    email: string | null
    customer_email: string | null
    invitation_token_expires_at: string | null
    claimed_at: string | null
    revoked_at: string | null
    seat_metadata: {
      [key: string]: unknown
    } | null
  }
  type ApiCustomerSession = {
    created_at: string
    modified_at: string | null
    id: string
    token: string
    expires_at: string
    return_url: string | null
    customer_portal_url: string
    customer_id: string
    customer: ApiCustomer
  }
  type ApiCustomerSessionCustomerExternalIDCreate = {
    member_id?: string | null
    external_member_id?: string | null
    return_url?: string | null
    external_customer_id: string
  }
  type ApiCustomerSessionCustomerIDCreate = {
    member_id?: string | null
    external_member_id?: string | null
    return_url?: string | null
    customer_id: string
  }
  type ApiCustomerSortProperty = "created_at" | "-created_at" | "email" | "-email" | "name" | "-name"
  type ApiCustomerState = ApiCustomerStateIndividual | ApiCustomerStateTeam
  type ApiCustomerStateBenefitGrant = {
    id: string
    created_at: string
    modified_at: string | null
    granted_at: string
    benefit_id: string
    external_benefit_id: string | null
    member_id: string | null
    external_member_id: string | null
    benefit_type: ApiBenefitType
    benefit_metadata: ApiMetadataOutputType
    properties:
      | ApiBenefitGrantDiscordProperties
      | ApiBenefitGrantGitHubRepositoryProperties
      | ApiBenefitGrantDownloadablesProperties
      | ApiBenefitGrantLicenseKeysProperties
      | ApiBenefitGrantCustomProperties
      | ApiBenefitGrantFeatureFlagProperties
      | ApiBenefitGrantSlackSharedChannelProperties
  }
  type ApiCustomerStateIndividual = {
    id: string
    created_at: string
    modified_at: string | null
    metadata: ApiMetadataOutputType
    external_id?: string | null
    email: string
    email_verified: boolean
    type: "individual"
    name: string | null
    billing_name: string | null
    billing_address: ApiAddress | null
    tax_id: [string, ApiTaxIDFormat] | null
    locale?: string | null
    organization_id: string
    default_payment_method_id?: string | null
    deleted_at: string | null
    first_user_event_at: string | null
    avatar_url: string | null
    active_subscriptions: ApiCustomerStateSubscription[]
    granted_benefits: ApiCustomerStateBenefitGrant[]
    active_meters: ApiCustomerStateMeter[]
  }
  type ApiCustomerStateMeter = {
    id: string
    created_at: string
    modified_at: string | null
    meter_id: string
    external_meter_id: string | null
    consumed_units: number
    credited_units: number
    balance: number
  }
  type ApiCustomerStateSubscription = {
    id: string
    created_at: string
    modified_at: string | null
    custom_field_data?: {
      [key: string]: string | number | boolean | null
    }
    metadata: ApiMetadataOutputType
    status: "active" | "trialing"
    amount: number
    currency: string
    recurring_interval: ApiRecurringInterval
    current_period_start: string
    current_period_end: string
    trial_start: string | null
    trial_end: string | null
    cancel_at_period_end: boolean
    canceled_at: string | null
    started_at: string
    ends_at: string | null
    product_id: string
    external_product_id: string | null
    discount_id: string | null
    seats: number | null
    units: number | null
    meters: ApiCustomerStateSubscriptionMeter[]
  }
  type ApiCustomerStateSubscriptionMeter = {
    created_at: string
    modified_at: string | null
    id: string
    consumed_units: number
    credited_units: number
    amount: number
    meter_id: string
  }
  type ApiCustomerStateTeam = {
    id: string
    created_at: string
    modified_at: string | null
    metadata: ApiMetadataOutputType
    external_id?: string | null
    email?: string | null
    email_verified: boolean
    type: "team"
    name: string | null
    billing_name: string | null
    billing_address: ApiAddress | null
    tax_id: [string, ApiTaxIDFormat] | null
    locale?: string | null
    organization_id: string
    default_payment_method_id?: string | null
    deleted_at: string | null
    first_user_event_at: string | null
    avatar_url: string | null
    active_subscriptions: ApiCustomerStateSubscription[]
    granted_benefits: ApiCustomerStateBenefitGrant[]
    active_meters: ApiCustomerStateMeter[]
  }
  type ApiCustomerTeam = {
    id: string
    created_at: string
    modified_at: string | null
    metadata: ApiMetadataOutputType
    external_id?: string | null
    email?: string | null
    email_verified: boolean
    type: "team"
    name: string | null
    billing_name: string | null
    billing_address: ApiAddress | null
    tax_id: [string, ApiTaxIDFormat] | null
    locale?: string | null
    organization_id: string
    default_payment_method_id?: string | null
    deleted_at: string | null
    first_user_event_at: string | null
    avatar_url: string | null
  }
  type ApiCustomerTeamCreate = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    external_id?: string | null
    name?: string | null
    billing_name?: string | null
    billing_address?: ApiAddressInput | null
    tax_id?: string | null
    locale?: string | null
    organization_id?: string | null
    owner?: ApiMemberOwnerCreate | null
    type: "team"
    email?: string | null
  }
  type ApiCustomerType = "individual" | "team"
  type ApiCustomerUpdate = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    email?: string
    name?: string | null
    billing_name?: string | null
    billing_address?: ApiAddressInput
    tax_id?: string | null
    locale?: string | null
    external_id?: string
    type?: ApiCustomerType
  }
  type ApiCustomerUpdateExternalID = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    email?: string
    name?: string | null
    billing_name?: string | null
    billing_address?: ApiAddressInput
    tax_id?: string | null
    locale?: string | null
  }
  type ApiCustomerUpdatedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "customer.updated"
    metadata: ApiCustomerUpdatedMetadata
  }
  type ApiCustomerUpdatedFields = {
    name?: string | null
    billing_name?: string | null
    email?: string | null
    billing_address?: ApiAddressDict | null
    tax_id?: string | null
    metadata?: {
      [key: string]: string | number | boolean
    } | null
  }
  type ApiCustomerUpdatedMetadata = {
    customer_id: string
    customer_email: string | null
    customer_name: string | null
    customer_external_id: string | null
    updated_fields: ApiCustomerUpdatedFields
  }
  type ApiDiscount =
    | ApiDiscountFixedOnceForeverDuration
    | ApiDiscountFixedRepeatDuration
    | ApiDiscountPercentageOnceForeverDuration
    | ApiDiscountPercentageRepeatDuration
  type ApiDiscountCreate = ApiDiscountFixedCreate | ApiDiscountPercentageCreate
  type ApiDiscountDuration = "once" | "forever" | "repeating"
  type ApiDiscountFixedCreate = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    name: string
    code?: string | null
    starts_at?: string | null
    ends_at?: string | null
    max_redemptions?: number | null
    max_redemptions_per_customer?: number | null
    products?: string[] | null
    organization_id?: string | null
    type?: "fixed"
    duration: ApiDiscountDuration
    duration_in_months?: number | null
    amounts: {
      [key: string]: number
    }
  }
  type ApiDiscountFixedOnceForeverDuration = {
    duration: ApiDiscountDuration
    type: ApiDiscountType
    amounts: {
      [key: string]: number
    }
    created_at: string
    modified_at: string | null
    id: string
    metadata: ApiMetadataOutputType
    name: string
    code: string | null
    starts_at: string | null
    ends_at: string | null
    max_redemptions: number | null
    max_redemptions_per_customer: number | null
    redemptions_count: number
    organization_id: string
    products: ApiDiscountProduct[]
  }
  type ApiDiscountFixedOnceForeverDurationBase = {
    duration: ApiDiscountDuration
    type: ApiDiscountType
    amounts: {
      [key: string]: number
    }
    created_at: string
    modified_at: string | null
    id: string
    metadata: ApiMetadataOutputType
    name: string
    code: string | null
    starts_at: string | null
    ends_at: string | null
    max_redemptions: number | null
    max_redemptions_per_customer: number | null
    redemptions_count: number
    organization_id: string
  }
  type ApiDiscountFixedRepeatDuration = {
    duration: ApiDiscountDuration
    duration_in_months: number
    type: ApiDiscountType
    amounts: {
      [key: string]: number
    }
    created_at: string
    modified_at: string | null
    id: string
    metadata: ApiMetadataOutputType
    name: string
    code: string | null
    starts_at: string | null
    ends_at: string | null
    max_redemptions: number | null
    max_redemptions_per_customer: number | null
    redemptions_count: number
    organization_id: string
    products: ApiDiscountProduct[]
  }
  type ApiDiscountFixedRepeatDurationBase = {
    duration: ApiDiscountDuration
    duration_in_months: number
    type: ApiDiscountType
    amounts: {
      [key: string]: number
    }
    created_at: string
    modified_at: string | null
    id: string
    metadata: ApiMetadataOutputType
    name: string
    code: string | null
    starts_at: string | null
    ends_at: string | null
    max_redemptions: number | null
    max_redemptions_per_customer: number | null
    redemptions_count: number
    organization_id: string
  }
  type ApiDiscountPercentageCreate = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    name: string
    code?: string | null
    starts_at?: string | null
    ends_at?: string | null
    max_redemptions?: number | null
    max_redemptions_per_customer?: number | null
    products?: string[] | null
    organization_id?: string | null
    type?: "percentage"
    duration: ApiDiscountDuration
    duration_in_months?: number | null
    basis_points: number
  }
  type ApiDiscountPercentageOnceForeverDuration = {
    duration: ApiDiscountDuration
    type: ApiDiscountType
    basis_points: number
    created_at: string
    modified_at: string | null
    id: string
    metadata: ApiMetadataOutputType
    name: string
    code: string | null
    starts_at: string | null
    ends_at: string | null
    max_redemptions: number | null
    max_redemptions_per_customer: number | null
    redemptions_count: number
    organization_id: string
    products: ApiDiscountProduct[]
  }
  type ApiDiscountPercentageOnceForeverDurationBase = {
    duration: ApiDiscountDuration
    type: ApiDiscountType
    basis_points: number
    created_at: string
    modified_at: string | null
    id: string
    metadata: ApiMetadataOutputType
    name: string
    code: string | null
    starts_at: string | null
    ends_at: string | null
    max_redemptions: number | null
    max_redemptions_per_customer: number | null
    redemptions_count: number
    organization_id: string
  }
  type ApiDiscountPercentageRepeatDuration = {
    duration: ApiDiscountDuration
    duration_in_months: number
    type: ApiDiscountType
    basis_points: number
    created_at: string
    modified_at: string | null
    id: string
    metadata: ApiMetadataOutputType
    name: string
    code: string | null
    starts_at: string | null
    ends_at: string | null
    max_redemptions: number | null
    max_redemptions_per_customer: number | null
    redemptions_count: number
    organization_id: string
    products: ApiDiscountProduct[]
  }
  type ApiDiscountPercentageRepeatDurationBase = {
    duration: ApiDiscountDuration
    duration_in_months: number
    type: ApiDiscountType
    basis_points: number
    created_at: string
    modified_at: string | null
    id: string
    metadata: ApiMetadataOutputType
    name: string
    code: string | null
    starts_at: string | null
    ends_at: string | null
    max_redemptions: number | null
    max_redemptions_per_customer: number | null
    redemptions_count: number
    organization_id: string
  }
  type ApiDiscountProduct = {
    metadata: ApiMetadataOutputType
    id: string
    created_at: string
    modified_at: string | null
    trial_interval: ApiTrialInterval | null
    trial_interval_count: number | null
    name: string
    description: string | null
    visibility: ApiProductVisibility
    recurring_interval: ApiRecurringInterval | null
    recurring_interval_count: number | null
    meter_interval: ApiRecurringInterval | null
    meter_interval_count: number | null
    is_recurring: boolean
    is_archived: boolean
    organization_id: string
  }
  type ApiDiscountSortProperty =
    | "created_at"
    | "-created_at"
    | "name"
    | "-name"
    | "code"
    | "-code"
    | "redemptions_count"
    | "-redemptions_count"
    | "ends_at"
    | "-ends_at"
  type ApiDiscountType = "fixed" | "percentage"
  type ApiDiscountUpdate = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    name?: string
    code?: string | null
    starts_at?: string | null
    ends_at?: string | null
    max_redemptions?: number | null
    max_redemptions_per_customer?: number | null
    duration?: ApiDiscountDuration
    duration_in_months?: number
    type?: ApiDiscountType
    amounts?: {
      [key: string]: number
    }
    basis_points?: number
    products?: string[]
  }
  type ApiDispute = {
    created_at: string
    modified_at: string | null
    id: string
    status: ApiDisputeStatus
    resolved: boolean
    closed: boolean
    amount: number
    tax_amount: number
    currency: string
    reason: string | null
    evidence_due_by: string | null
    past_due: boolean
    order_id: string
    payment_id: string
    customer: ApiDisputeCustomer
    case_id: string | null
    evidence_requirements: ApiDisputeEvidenceRequirement[]
  }
  type ApiDisputeCustomer = {
    id: string
    created_at: string
    modified_at: string | null
    metadata: ApiMetadataOutputType
    external_id?: string | null
    email?: string | null
    email_verified: boolean
    type: ApiCustomerType
    name: string | null
    billing_name: string | null
    billing_address: ApiAddress | null
    tax_id: [string, ApiTaxIDFormat] | null
    locale?: string | null
    organization_id: string
    default_payment_method_id?: string | null
    deleted_at: string | null
    first_user_event_at: string | null
    avatar_url: string | null
  }
  type ApiDisputeEvidenceField =
    | "access_activity_log"
    | "cancellation_policy"
    | "cancellation_policy_disclosure"
    | "cancellation_rebuttal"
    | "customer_communication"
    | "customer_email_address"
    | "customer_name"
    | "customer_purchase_ip"
    | "duplicate_charge_documentation"
    | "duplicate_charge_explanation"
    | "product_description"
    | "refund_policy"
    | "refund_policy_disclosure"
    | "refund_refusal_explanation"
    | "uncategorized_file"
    | "uncategorized_text"
  type ApiDisputeEvidenceKind = "text" | "file"
  type ApiDisputeEvidenceRequirement = {
    field: ApiDisputeEvidenceField
    kind: ApiDisputeEvidenceKind
    source: ApiDisputeEvidenceSource
  }
  type ApiDisputeEvidenceSource = "merchant" | "platform"
  type ApiDisputeSortProperty = "created_at" | "-created_at" | "amount" | "-amount"
  type ApiDisputeStatus = "prevented" | "early_warning" | "needs_response" | "under_review" | "lost" | "won"
  type ApiDownloadableFileCreate = {
    organization_id?: string | null
    name: string
    mime_type: string
    size: number
    checksum_sha256_base64?: string | null
    upload: ApiS3FileCreateMultipart
    service: "downloadable"
    version?: string | null
  }
  type ApiDownloadableFileRead = {
    id: string
    organization_id: string
    name: string
    path: string
    mime_type: string
    size: number
    storage_version: string | null
    checksum_etag: string | null
    checksum_sha256_base64: string | null
    checksum_sha256_hex: string | null
    last_modified_at: string | null
    version: string | null
    service: "downloadable"
    is_uploaded: boolean
    created_at: string
    flagged_malicious_at: string | null
    size_readable: string
  }
  type ApiEvent = ApiSystemEvent | ApiUserEvent
  type ApiEventCreateCustomer = {
    timestamp?: string
    name: string
    organization_id?: string | null
    external_id?: string | null
    parent_id?: string | null
    metadata?: ApiEventMetadataInput
    customer_id: string
    member_id?: string | null
  }
  type ApiEventCreateExternalCustomer = {
    timestamp?: string
    name: string
    organization_id?: string | null
    external_id?: string | null
    parent_id?: string | null
    metadata?: ApiEventMetadataInput
    external_customer_id: string
    external_member_id?: string | null
  }
  type ApiEventMetadataInput = {
    _cost?: ApiCostMetadata_Input
    _llm?: ApiLLMMetadata
    [key: string]: string | number | boolean | ApiCostMetadata_Input | ApiLLMMetadata | undefined
  }
  type ApiEventMetadataOutput = {
    _cost?: ApiCostMetadata_Output
    _llm?: ApiLLMMetadata
    [key: string]: string | number | boolean | ApiCostMetadata_Output | ApiLLMMetadata | undefined
  }
  type ApiEventName = {
    name: string
    label: string
    source: ApiEventSource
    occurrences: number
    first_seen: string
    last_seen: string
  }
  type ApiEventNamesSortProperty =
    "name" | "-name" | "occurrences" | "-occurrences" | "first_seen" | "-first_seen" | "last_seen" | "-last_seen"
  type ApiEventSortProperty = "timestamp" | "-timestamp"
  type ApiEventSource = "system" | "user"
  type ApiEventType = {
    created_at: string
    modified_at: string | null
    id: string
    name: string
    label: string
    label_property_selector?: string | null
    organization_id: string
  }
  type ApiEventTypeUpdate = {
    label: string
    label_property_selector?: string | null
  }
  type ApiEventTypeWithStats = {
    id?: string | null
    created_at?: string | null
    modified_at?: string | null
    name: string
    label: string
    label_property_selector?: string | null
    organization_id: string
    source: ApiEventSource
    occurrences: number
    first_seen: string
    last_seen: string
  }
  type ApiEventTypesSortProperty =
    | "name"
    | "-name"
    | "label"
    | "-label"
    | "occurrences"
    | "-occurrences"
    | "first_seen"
    | "-first_seen"
    | "last_seen"
    | "-last_seen"
  type ApiEventsIngest = {
    events: (ApiEventCreateCustomer | ApiEventCreateExternalCustomer)[]
  }
  type ApiEventsIngestResponse = {
    inserted: number
    duplicates?: number
  }
  type ApiExistingProductPrice = {
    id: string
  }
  type ApiFileCreate =
    | ApiDownloadableFileCreate
    | ApiProductMediaFileCreate
    | ApiOrganizationAvatarFileCreate
    | ApiSupportCaseAttachmentFileCreate
  type ApiFilePatch = {
    name?: string
    version?: string
  }
  type ApiFileRead =
    ApiDownloadableFileRead | ApiProductMediaFileRead | ApiOrganizationAvatarFileRead | ApiSupportCaseAttachmentFileRead
  type ApiFileServiceTypes = "downloadable" | "product_media" | "organization_avatar" | "support_case_attachment"
  type ApiFileUpload = {
    id: string
    organization_id: string
    name: string
    path: string
    mime_type: string
    size: number
    storage_version: string | null
    checksum_etag: string | null
    checksum_sha256_base64: string | null
    checksum_sha256_hex: string | null
    last_modified_at: string | null
    upload: ApiS3FileUploadMultipart
    version: string | null
    is_uploaded?: boolean
    service: ApiFileServiceTypes
    size_readable: string
  }
  type ApiFileUploadCompleted = {
    id: string
    path: string
    parts: ApiS3FileUploadCompletedPart[]
  }
  type ApiFilter = {
    conjunction: ApiFilterConjunction
    clauses: (ApiFilterClause | ApiFilter)[]
  }
  type ApiFilterClause = {
    property: string
    operator: ApiFilterOperator
    value: string | number | boolean
  }
  type ApiFilterConjunction = "and" | "or"
  type ApiFilterOperator = "eq" | "ne" | "gt" | "gte" | "lt" | "lte" | "like" | "not_like"
  type ApiGenericPayment = {
    created_at: string
    modified_at: string | null
    id: string
    processor: ApiPaymentProcessor
    status: ApiPaymentStatus
    amount: number
    currency: string
    method: string
    trigger: ApiPaymentTrigger | null
    decline_reason: string | null
    decline_message: string | null
    organization_id: string
    checkout_id: string | null
    order_id: string | null
    processor_metadata?: {
      [key: string]: unknown
    }
  }
  type ApiGrantedLicenseKey = {
    id: string
    created_at: string
    modified_at: string | null
    organization_id: string
    customer_id: string
    customer: ApiLicenseKeyCustomer
    member_id: string | null
    member: ApiLicenseKeyMember | null
    benefit_id: string
    key: string
    display_key: string
    status: "granted"
    limit_activations: number | null
    usage: number
    limit_usage: number | null
    validations: number
    last_validated_at: string | null
    expires_at: string | null
    subscription_id: string | null
    subscription: ApiLicenseKeySubscription | null
    order_id: string | null
    order: ApiLicenseKeyOrder | null
  }
  type ApiKrCardPayment = {
    created_at: string
    modified_at: string | null
    id: string
    processor: ApiPaymentProcessor
    status: ApiPaymentStatus
    amount: number
    currency: string
    method: "kr_card"
    trigger: ApiPaymentTrigger | null
    decline_reason: string | null
    decline_message: string | null
    organization_id: string
    checkout_id: string | null
    order_id: string | null
    processor_metadata?: {
      [key: string]: unknown
    }
    method_metadata: ApiKrCardPaymentMetadata
  }
  type ApiKrCardPaymentMetadata = {
    brand: string | null
    last4: string | null
  }
  type ApiLLMMetadata = {
    vendor: string
    model: string
    prompt?: string | null
    response?: string | null
    input_tokens: number
    uncached_input_tokens?: number
    cache_read_input_tokens?: number
    cache_write_input_tokens?: number
    cache_write_1h_input_tokens?: number
    cached_input_tokens?: number
    output_tokens: number
    reasoning_output_tokens?: number
    total_tokens: number
  }
  type ApiLicenseKeyActivate = {
    key: string
    organization_id: string
    label: string
    conditions?: {
      [key: string]: string | number | boolean
    }
    meta?: {
      [key: string]: string | number | boolean
    }
  }
  type ApiLicenseKeyActivationBase = {
    id: string
    license_key_id: string
    label: string
    meta: {
      [key: string]: string | number | boolean
    }
    created_at: string
    modified_at: string | null
  }
  type ApiLicenseKeyActivationCreated = {
    id: string
    license_key_id: string
    label: string
    meta: {
      [key: string]: string | number | boolean
    }
    created_at: string
    modified_at: string | null
    license_key: ApiGrantedLicenseKey
  }
  type ApiLicenseKeyActivationRead = {
    id: string
    license_key_id: string
    label: string
    meta: {
      [key: string]: string | number | boolean
    }
    created_at: string
    modified_at: string | null
    license_key: ApiLicenseKeyRead
  }
  type ApiLicenseKeyCustomer = {
    id: string
    created_at: string
    modified_at: string | null
    metadata: ApiMetadataOutputType
    external_id?: string | null
    email?: string | null
    email_verified: boolean
    type: ApiCustomerType
    name: string | null
    billing_name: string | null
    billing_address: ApiAddress | null
    tax_id: [string, ApiTaxIDFormat] | null
    locale?: string | null
    organization_id: string
    default_payment_method_id?: string | null
    deleted_at: string | null
    first_user_event_at: string | null
    avatar_url: string | null
  }
  type ApiLicenseKeyDeactivate = {
    key: string
    organization_id: string
    activation_id: string
  }
  type ApiLicenseKeyMember = {
    id: string
    email: string
    external_id: string | null
  }
  type ApiLicenseKeyOrder = {
    id: string
    created_at: string
    status: ApiOrderStatus
    paid: boolean
  }
  type ApiLicenseKeyRead = {
    id: string
    created_at: string
    modified_at: string | null
    organization_id: string
    customer_id: string
    customer: ApiLicenseKeyCustomer
    member_id: string | null
    member: ApiLicenseKeyMember | null
    benefit_id: string
    key: string
    display_key: string
    status: ApiLicenseKeyStatus
    limit_activations: number | null
    usage: number
    limit_usage: number | null
    validations: number
    last_validated_at: string | null
    expires_at: string | null
  }
  type ApiLicenseKeyStatus = "granted" | "revoked" | "disabled"
  type ApiLicenseKeySubscription = {
    id: string
    status: ApiSubscriptionStatus
    current_period_start: string
    current_period_end: string
    cancel_at_period_end: boolean
    ends_at: string | null
  }
  type ApiLicenseKeyUpdate = {
    status?: ApiLicenseKeyStatus
    usage?: number
    limit_activations?: number | null
    limit_usage?: number | null
    expires_at?: string | null
  }
  type ApiLicenseKeyValidate = {
    key: string
    organization_id: string
    activation_id?: string
    benefit_id?: string
    external_benefit_id?: string
    customer_id?: string
    external_customer_id?: string
    increment_usage?: number
    conditions?: {
      [key: string]: string | number | boolean
    }
  }
  type ApiLicenseKeyWithActivations = {
    id: string
    created_at: string
    modified_at: string | null
    organization_id: string
    customer_id: string
    customer: ApiLicenseKeyCustomer
    member_id: string | null
    member: ApiLicenseKeyMember | null
    benefit_id: string
    key: string
    display_key: string
    status: ApiLicenseKeyStatus
    limit_activations: number | null
    usage: number
    limit_usage: number | null
    validations: number
    last_validated_at: string | null
    expires_at: string | null
    activations: ApiLicenseKeyActivationBase[]
  }
  type ApiListResourceWithCursorPagination_Event_ = {
    items: ApiEvent[]
    pagination: ApiCursorPagination
  }
  type ApiListResource_BenefitDownloadableFile_ = {
    items: ApiBenefitDownloadableFile[]
    pagination: ApiPagination
  }
  type ApiListResource_BenefitGrant_ = {
    items: ApiBenefitGrant[]
    pagination: ApiPagination
  }
  type ApiListResource_Benefit_ = {
    items: ApiBenefit[]
    pagination: ApiPagination
  }
  type ApiListResource_CheckoutLink_ = {
    items: ApiCheckoutLink[]
    pagination: ApiPagination
  }
  type ApiListResource_Checkout_ = {
    items: ApiCheckout[]
    pagination: ApiPagination
  }
  type ApiListResource_CustomField_ = {
    items: ApiCustomField[]
    pagination: ApiPagination
  }
  type ApiListResource_CustomerMeter_ = {
    items: ApiCustomerMeter[]
    pagination: ApiPagination
  }
  type ApiListResource_Customer_ = {
    items: ApiCustomer[]
    pagination: ApiPagination
  }
  type ApiListResource_Discount_ = {
    items: ApiDiscount[]
    pagination: ApiPagination
  }
  type ApiListResource_Dispute_ = {
    items: ApiDispute[]
    pagination: ApiPagination
  }
  type ApiListResource_EventName_ = {
    items: ApiEventName[]
    pagination: ApiPagination
  }
  type ApiListResource_EventTypeWithStats_ = {
    items: ApiEventTypeWithStats[]
    pagination: ApiPagination
  }
  type ApiListResource_Event_ = {
    items: ApiEvent[]
    pagination: ApiPagination
  }
  type ApiListResource_FileRead_ = {
    items: ApiFileRead[]
    pagination: ApiPagination
  }
  type ApiListResource_LicenseKeyRead_ = {
    items: ApiLicenseKeyRead[]
    pagination: ApiPagination
  }
  type ApiListResource_Member_ = {
    items: ApiMember[]
    pagination: ApiPagination
  }
  type ApiListResource_Meter_ = {
    items: ApiMeter[]
    pagination: ApiPagination
  }
  type ApiListResource_Order_ = {
    items: ApiOrder[]
    pagination: ApiPagination
  }
  type ApiListResource_OrganizationDomain_ = {
    items: ApiOrganizationDomain[]
    pagination: ApiPagination
  }
  type ApiListResource_Organization_ = {
    items: ApiOrganization[]
    pagination: ApiPagination
  }
  type ApiListResource_PaymentMethod_ = {
    items: ApiPaymentMethod[]
    pagination: ApiPagination
  }
  type ApiListResource_Payment_ = {
    items: ApiPayment[]
    pagination: ApiPagination
  }
  type ApiListResource_Product_ = {
    items: ApiProduct[]
    pagination: ApiPagination
  }
  type ApiListResource_Refund_ = {
    items: ApiRefund[]
    pagination: ApiPagination
  }
  type ApiListResource_Subscription_ = {
    items: ApiSubscription[]
    pagination: ApiPagination
  }
  type ApiListResource_WebhookDelivery_ = {
    items: ApiWebhookDelivery[]
    pagination: ApiPagination
  }
  type ApiListResource_WebhookEndpoint_ = {
    items: ApiWebhookEndpoint[]
    pagination: ApiPagination
  }
  type ApiMember = {
    id: string
    created_at: string
    modified_at: string | null
    customer_id: string
    email: string
    name: string | null
    external_id: string | null
    role: ApiMemberRole
  }
  type ApiMemberCreateFromCustomer = {
    email: string
    name?: string | null
    external_id?: string | null
    role?: "member" | "billing_manager"
  }
  type ApiMemberOwnerCreate = {
    email: string
    name?: string | null
    external_id?: string | null
  }
  type ApiMemberRole = "owner" | "billing_manager" | "member"
  type ApiMemberSortProperty = "created_at" | "-created_at"
  type ApiMemberUpdate = {
    name?: string
    email?: string
    role?: ApiMemberRole
  }
  type ApiMetadataOutputType = {
    [key: string]: string | number | boolean
  }
  type ApiMetadataQuery = {
    [key: string]: string | number | boolean | string[] | number[] | boolean[]
  } | null
  type ApiMeter = {
    external_id: string | null
    metadata: ApiMetadataOutputType
    created_at: string
    modified_at: string | null
    id: string
    name: string
    unit: ApiMeterUnit
    custom_label?: string | null
    custom_multiplier?: number | null
    filter: ApiFilter
    aggregation: ApiCountAggregation | ApiPropertyAggregation | ApiUniqueAggregation
    organization_id: string
    archived_at?: string | null
    catalog_id: string | null
    is_current: boolean
  }
  type ApiMeterCreate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    name: string
    unit?: ApiMeterUnit
    custom_label?: string | null
    custom_multiplier?: number | null
    filter: ApiFilter
    aggregation: ApiCountAggregation | ApiPropertyAggregation | ApiUniqueAggregation
    organization_id?: string | null
  }
  type ApiMeterCreditEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "meter.credited"
    metadata: ApiMeterCreditedMetadata
  }
  type ApiMeterCreditedMetadata = {
    meter_id: string
    units: number
    rollover: boolean
    reason?: "benefit" | "manual" | "meter_version_change" | "overdraft"
    from_meter_id?: string
    subscription_id?: string
    catalog_migration_id?: string
  }
  type ApiMeterQuantities = {
    quantities: ApiMeterQuantity[]
    total: number
  }
  type ApiMeterQuantity = {
    timestamp: string
    quantity: number
  }
  type ApiMeterResetEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "meter.reset"
    metadata: ApiMeterResetMetadata
  }
  type ApiMeterResetMetadata = {
    meter_id: string
    to_meter_id?: string
  }
  type ApiMeterSortProperty = "created_at" | "-created_at" | "name" | "-name"
  type ApiMeterUnit = "scalar" | "token" | "custom"
  type ApiMeterUpdate = {
    external_id?: string | null
    metadata?: {
      [key: string]: string | number | boolean
    }
    name?: string
    unit?: ApiMeterUnit
    custom_label?: string | null
    custom_multiplier?: number | null
    filter?: ApiFilter
    aggregation?: ApiCountAggregation | ApiPropertyAggregation | ApiUniqueAggregation
    is_archived?: boolean
  }
  type ApiMetric = {
    slug: string
    display_name: string
    type: ApiMetricType
  }
  type ApiMetricPeriod = {
    timestamp: string
    active_subscriptions?: number | null
    committed_subscriptions?: number | null
    monthly_recurring_revenue?: number | null
    trial_monthly_recurring_revenue?: number | null
    committed_monthly_recurring_revenue?: number | null
    trial_committed_monthly_recurring_revenue?: number | null
    average_revenue_per_user?: number | null
    checkouts?: number | null
    succeeded_checkouts?: number | null
    churned_subscriptions?: number | null
    churn_rate?: number | null
    seats_total?: number | null
    seats_claimed?: number | null
    seats_pending?: number | null
    seat_customers?: number | null
    new_seat_customers?: number | null
    churned_seat_customers?: number | null
    orders?: number | null
    revenue?: number | null
    net_revenue?: number | null
    cumulative_revenue?: number | null
    net_cumulative_revenue?: number | null
    costs?: number | null
    cumulative_costs?: number | null
    average_order_value?: number | null
    net_average_order_value?: number | null
    cost_per_user?: number | null
    active_user_by_event?: number | null
    one_time_products?: number | null
    one_time_products_revenue?: number | null
    one_time_products_net_revenue?: number | null
    new_subscriptions?: number | null
    new_subscriptions_revenue?: number | null
    new_subscriptions_net_revenue?: number | null
    renewed_subscriptions?: number | null
    renewed_subscriptions_revenue?: number | null
    renewed_subscriptions_net_revenue?: number | null
    canceled_subscriptions?: number | null
    canceled_subscriptions_customer_service?: number | null
    canceled_subscriptions_low_quality?: number | null
    canceled_subscriptions_missing_features?: number | null
    canceled_subscriptions_switched_service?: number | null
    canceled_subscriptions_too_complex?: number | null
    canceled_subscriptions_too_expensive?: number | null
    canceled_subscriptions_unused?: number | null
    canceled_subscriptions_other?: number | null
    annual_recurring_revenue?: number | null
    committed_annual_recurring_revenue?: number | null
    checkouts_conversion?: number | null
    ltv?: number | null
    gross_margin?: number | null
    gross_margin_percentage?: number | null
    cashflow?: number | null
    average_seats_per_customer?: number | null
    seat_utilization_rate?: number | null
  }
  type ApiMetricType = "scalar" | "currency" | "currency_sub_cent" | "percentage"
  type ApiMetrics = {
    active_subscriptions?: ApiMetric | null
    committed_subscriptions?: ApiMetric | null
    monthly_recurring_revenue?: ApiMetric | null
    trial_monthly_recurring_revenue?: ApiMetric | null
    committed_monthly_recurring_revenue?: ApiMetric | null
    trial_committed_monthly_recurring_revenue?: ApiMetric | null
    average_revenue_per_user?: ApiMetric | null
    checkouts?: ApiMetric | null
    succeeded_checkouts?: ApiMetric | null
    churned_subscriptions?: ApiMetric | null
    churn_rate?: ApiMetric | null
    seats_total?: ApiMetric | null
    seats_claimed?: ApiMetric | null
    seats_pending?: ApiMetric | null
    seat_customers?: ApiMetric | null
    new_seat_customers?: ApiMetric | null
    churned_seat_customers?: ApiMetric | null
    orders?: ApiMetric | null
    revenue?: ApiMetric | null
    net_revenue?: ApiMetric | null
    cumulative_revenue?: ApiMetric | null
    net_cumulative_revenue?: ApiMetric | null
    costs?: ApiMetric | null
    cumulative_costs?: ApiMetric | null
    average_order_value?: ApiMetric | null
    net_average_order_value?: ApiMetric | null
    cost_per_user?: ApiMetric | null
    active_user_by_event?: ApiMetric | null
    one_time_products?: ApiMetric | null
    one_time_products_revenue?: ApiMetric | null
    one_time_products_net_revenue?: ApiMetric | null
    new_subscriptions?: ApiMetric | null
    new_subscriptions_revenue?: ApiMetric | null
    new_subscriptions_net_revenue?: ApiMetric | null
    renewed_subscriptions?: ApiMetric | null
    renewed_subscriptions_revenue?: ApiMetric | null
    renewed_subscriptions_net_revenue?: ApiMetric | null
    canceled_subscriptions?: ApiMetric | null
    canceled_subscriptions_customer_service?: ApiMetric | null
    canceled_subscriptions_low_quality?: ApiMetric | null
    canceled_subscriptions_missing_features?: ApiMetric | null
    canceled_subscriptions_switched_service?: ApiMetric | null
    canceled_subscriptions_too_complex?: ApiMetric | null
    canceled_subscriptions_too_expensive?: ApiMetric | null
    canceled_subscriptions_unused?: ApiMetric | null
    canceled_subscriptions_other?: ApiMetric | null
    annual_recurring_revenue?: ApiMetric | null
    committed_annual_recurring_revenue?: ApiMetric | null
    checkouts_conversion?: ApiMetric | null
    ltv?: ApiMetric | null
    gross_margin?: ApiMetric | null
    gross_margin_percentage?: ApiMetric | null
    cashflow?: ApiMetric | null
    average_seats_per_customer?: ApiMetric | null
    seat_utilization_rate?: ApiMetric | null
  }
  type ApiMetricsIntervalLimit = {
    min_days: number
    max_days: number
  }
  type ApiMetricsIntervalsLimits = {
    hour: ApiMetricsIntervalLimit
    day: ApiMetricsIntervalLimit
    week: ApiMetricsIntervalLimit
    month: ApiMetricsIntervalLimit
    year: ApiMetricsIntervalLimit
  }
  type ApiMetricsLimits = {
    min_date: string
    intervals: ApiMetricsIntervalsLimits
  }
  type ApiMetricsResponse = {
    periods: ApiMetricPeriod[]
    totals: ApiMetricsTotals
    metrics: ApiMetrics
  }
  type ApiMetricsTotals = {
    active_subscriptions?: number | null
    committed_subscriptions?: number | null
    monthly_recurring_revenue?: number | null
    trial_monthly_recurring_revenue?: number | null
    committed_monthly_recurring_revenue?: number | null
    trial_committed_monthly_recurring_revenue?: number | null
    average_revenue_per_user?: number | null
    checkouts?: number | null
    succeeded_checkouts?: number | null
    churned_subscriptions?: number | null
    churn_rate?: number | null
    seats_total?: number | null
    seats_claimed?: number | null
    seats_pending?: number | null
    seat_customers?: number | null
    new_seat_customers?: number | null
    churned_seat_customers?: number | null
    orders?: number | null
    revenue?: number | null
    net_revenue?: number | null
    cumulative_revenue?: number | null
    net_cumulative_revenue?: number | null
    costs?: number | null
    cumulative_costs?: number | null
    average_order_value?: number | null
    net_average_order_value?: number | null
    cost_per_user?: number | null
    active_user_by_event?: number | null
    one_time_products?: number | null
    one_time_products_revenue?: number | null
    one_time_products_net_revenue?: number | null
    new_subscriptions?: number | null
    new_subscriptions_revenue?: number | null
    new_subscriptions_net_revenue?: number | null
    renewed_subscriptions?: number | null
    renewed_subscriptions_revenue?: number | null
    renewed_subscriptions_net_revenue?: number | null
    canceled_subscriptions?: number | null
    canceled_subscriptions_customer_service?: number | null
    canceled_subscriptions_low_quality?: number | null
    canceled_subscriptions_missing_features?: number | null
    canceled_subscriptions_switched_service?: number | null
    canceled_subscriptions_too_complex?: number | null
    canceled_subscriptions_too_expensive?: number | null
    canceled_subscriptions_unused?: number | null
    canceled_subscriptions_other?: number | null
    annual_recurring_revenue?: number | null
    committed_annual_recurring_revenue?: number | null
    checkouts_conversion?: number | null
    ltv?: number | null
    gross_margin?: number | null
    gross_margin_percentage?: number | null
    cashflow?: number | null
    average_seats_per_customer?: number | null
    seat_utilization_rate?: number | null
  }
  type ApiOrder = {
    id: string
    created_at: string
    modified_at: string | null
    status: ApiOrderStatus
    paid: boolean
    subtotal_amount: number
    discount_amount: number
    net_amount: number
    tax_amount: number
    tax_behavior: ApiTaxBehavior | null
    total_amount: number
    applied_balance_amount: number
    due_amount: number
    refunded_amount: number
    refunded_tax_amount: number
    currency: string
    billing_reason: ApiOrderBillingReason
    billing_name: string | null
    billing_address: ApiAddress | null
    tax_id: [string, ApiTaxIDFormat] | null
    invoice_number: string | null
    is_invoice_generated: boolean
    receipt_number: string | null
    seats?: number | null
    units: number | null
    customer_id: string
    product_id: string | null
    discount_id: string | null
    subscription_id: string | null
    checkout_id: string | null
    next_payment_attempt_at?: string | null
    metadata: ApiMetadataOutputType
    custom_field_data?: {
      [key: string]: string | number | boolean | null
    }
    platform_fee_amount: number
    platform_fee_currency: string | null
    customer: ApiOrderCustomer
    product: ApiOrderProduct | null
    discount:
      | ApiDiscountFixedOnceForeverDurationBase
      | ApiDiscountFixedRepeatDurationBase
      | ApiDiscountPercentageOnceForeverDurationBase
      | ApiDiscountPercentageRepeatDurationBase
      | null
    subscription: ApiOrderSubscription | null
    items: ApiOrderItemSchema[]
    description: string
    refundable_amount: number
    refundable_tax_amount: number
  }
  type ApiOrderBillingReason =
    "purchase" | "subscription_create" | "subscription_cycle" | "subscription_update" | "subscription_meter_cycle"
  type ApiOrderCreate = {
    custom_field_data?: {
      [key: string]: string | number | boolean | null
    }
    metadata?: {
      [key: string]: string | number | boolean
    }
    organization_id?: string | null
    currency?: string | null
    amount?: number | null
    units?: number | null
    description?: string | null
    customer_id: string
    product_id: string
  }
  type ApiOrderCreateExternal = {
    custom_field_data?: {
      [key: string]: string | number | boolean | null
    }
    metadata?: {
      [key: string]: string | number | boolean
    }
    organization_id?: string | null
    currency?: string | null
    amount?: number | null
    units?: number | null
    description?: string | null
    external_customer_id: string
    external_product_id: string
  }
  type ApiOrderCreateExternalCustomer = {
    custom_field_data?: {
      [key: string]: string | number | boolean | null
    }
    metadata?: {
      [key: string]: string | number | boolean
    }
    organization_id?: string | null
    currency?: string | null
    amount?: number | null
    units?: number | null
    description?: string | null
    external_customer_id: string
    product_id: string
  }
  type ApiOrderCreateExternalProduct = {
    custom_field_data?: {
      [key: string]: string | number | boolean | null
    }
    metadata?: {
      [key: string]: string | number | boolean
    }
    organization_id?: string | null
    currency?: string | null
    amount?: number | null
    units?: number | null
    description?: string | null
    customer_id: string
    external_product_id: string
  }
  type ApiOrderCustomer = {
    id: string
    created_at: string
    modified_at: string | null
    metadata: ApiMetadataOutputType
    external_id?: string | null
    email?: string | null
    email_verified: boolean
    type: ApiCustomerType
    name: string | null
    billing_name: string | null
    billing_address: ApiAddress | null
    tax_id: [string, ApiTaxIDFormat] | null
    locale?: string | null
    organization_id: string
    default_payment_method_id?: string | null
    deleted_at: string | null
    first_user_event_at: string | null
    avatar_url: string | null
  }
  type ApiOrderExportColumn =
    | "email"
    | "created_at"
    | "product"
    | "net_amount"
    | "currency"
    | "status"
    | "invoice_number"
    | "customer_name"
    | "billing_name"
    | "billing_country"
    | "subtotal_amount"
    | "discount_amount"
    | "tax_amount"
    | "total_amount"
    | "refunded_amount"
    | "billing_reason"
  type ApiOrderFinalize = {
    payment_method_id?: string | null
  }
  type ApiOrderInvoice = {
    url: string
  }
  type ApiOrderItemSchema = {
    created_at: string
    modified_at: string | null
    id: string
    label: string
    amount: number
    tax_amount: number
    proration: boolean
    product_price_id: string | null
    start_timestamp: string | null
    end_timestamp: string | null
  }
  type ApiOrderPaidEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "order.paid"
    metadata: ApiOrderPaidMetadata
  }
  type ApiOrderPaidMetadata = {
    order_id: string
    product_id?: string
    billing_type?: string
    amount: number
    currency?: string
    net_amount?: number
    tax_amount?: number
    applied_balance_amount?: number
    discount_amount?: number
    discount_id?: string
    platform_fee?: number
    subscription_id?: string
    recurring_interval?: string
    recurring_interval_count?: number
  }
  type ApiOrderProduct = {
    metadata: ApiMetadataOutputType
    id: string
    created_at: string
    modified_at: string | null
    trial_interval: ApiTrialInterval | null
    trial_interval_count: number | null
    name: string
    description: string | null
    visibility: ApiProductVisibility
    recurring_interval: ApiRecurringInterval | null
    recurring_interval_count: number | null
    meter_interval: ApiRecurringInterval | null
    meter_interval_count: number | null
    is_recurring: boolean
    is_archived: boolean
    organization_id: string
    catalog_id: string | null
    is_current: boolean
  }
  type ApiOrderReceipt = {
    url: string
  }
  type ApiOrderRefundedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "order.refunded"
    metadata: ApiOrderRefundedMetadata
  }
  type ApiOrderRefundedMetadata = {
    order_id: string
    refunded_amount: number
    currency: string
  }
  type ApiOrderSortProperty =
    | "created_at"
    | "-created_at"
    | "status"
    | "-status"
    | "invoice_number"
    | "-invoice_number"
    | "amount"
    | "-amount"
    | "net_amount"
    | "-net_amount"
    | "customer"
    | "-customer"
    | "product"
    | "-product"
    | "discount"
    | "-discount"
    | "subscription"
    | "-subscription"
  type ApiOrderStatus = "draft" | "pending" | "paid" | "refunded" | "partially_refunded" | "void"
  type ApiOrderSubscription = {
    metadata: ApiMetadataOutputType
    created_at: string
    modified_at: string | null
    id: string
    amount: number
    currency: string
    recurring_interval: ApiRecurringInterval
    recurring_interval_count: number
    status: ApiSubscriptionStatus
    current_period_start: string
    current_period_end: string
    current_meter_period_start: string | null
    current_meter_period_end: string | null
    trial_start: string | null
    trial_end: string | null
    cancel_at_period_end: boolean
    canceled_at: string | null
    started_at: string
    ends_at: string | null
    ended_at: string | null
    past_due_at?: string | null
    pause_at_period_end: boolean
    paused_at: string | null
    resumes_at: string | null
    customer_id: string
    product_id: string
    discount_id: string | null
    checkout_id: string | null
    seats?: number | null
    units: number | null
    customer_cancellation_reason: ApiCustomerCancellationReason | null
    customer_cancellation_comment: string | null
  }
  type ApiOrderUnvoidedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "order.unvoided"
    metadata: ApiOrderUnvoidedMetadata
  }
  type ApiOrderUnvoidedMetadata = {
    order_id: string
    amount: number
    currency: string
  }
  type ApiOrderUpdate = {
    billing_name?: string | null
    billing_address?: ApiAddressInput
    tax_id?: string | null
    discount_code?: string | null
  }
  type ApiOrderVoidedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "order.voided"
    metadata: ApiOrderVoidedMetadata
  }
  type ApiOrderVoidedMetadata = {
    order_id: string
    amount: number
    currency: string
  }
  type ApiOrganization = {
    created_at: string
    modified_at: string | null
    id: string
    display_name: string
    name: string | null
    slug: string | null
    avatar_url: string | null
    proration_behavior: ApiSubscriptionProrationBehavior | "auto"
    allow_customer_updates: boolean
    email: string | null
    website: string | null
    status: ApiOrganizationStatus
    details_submitted_at: string | null
    onboarding_resubmission_requested_at: string | null
    sso_enforced: boolean
    default_presentment_currency: string
    default_tax_behavior: ApiTaxBehaviorOption
    feature_settings: ApiOrganizationFeatureSettings | null
    subscription_settings: ApiOrganizationSubscriptionSettings_Output
    customer_email_settings: ApiOrganizationCustomerEmailSettings
    customer_portal_settings: ApiOrganizationCustomerPortalSettings
    dispute_settings: ApiOrganizationDisputeSettings
    country?:
      | "AD"
      | "AE"
      | "AF"
      | "AG"
      | "AI"
      | "AL"
      | "AM"
      | "AO"
      | "AQ"
      | "AR"
      | "AS"
      | "AT"
      | "AU"
      | "AW"
      | "AX"
      | "AZ"
      | "BA"
      | "BB"
      | "BD"
      | "BE"
      | "BF"
      | "BG"
      | "BH"
      | "BI"
      | "BJ"
      | "BL"
      | "BM"
      | "BN"
      | "BO"
      | "BQ"
      | "BR"
      | "BS"
      | "BT"
      | "BV"
      | "BW"
      | "BY"
      | "BZ"
      | "CA"
      | "CC"
      | "CD"
      | "CF"
      | "CG"
      | "CH"
      | "CI"
      | "CK"
      | "CL"
      | "CM"
      | "CN"
      | "CO"
      | "CR"
      | "CU"
      | "CV"
      | "CW"
      | "CX"
      | "CY"
      | "CZ"
      | "DE"
      | "DJ"
      | "DK"
      | "DM"
      | "DO"
      | "DZ"
      | "EC"
      | "EE"
      | "EG"
      | "EH"
      | "ER"
      | "ES"
      | "ET"
      | "FI"
      | "FJ"
      | "FK"
      | "FM"
      | "FO"
      | "FR"
      | "GA"
      | "GB"
      | "GD"
      | "GE"
      | "GF"
      | "GG"
      | "GH"
      | "GI"
      | "GL"
      | "GM"
      | "GN"
      | "GP"
      | "GQ"
      | "GR"
      | "GS"
      | "GT"
      | "GU"
      | "GW"
      | "GY"
      | "HK"
      | "HM"
      | "HN"
      | "HR"
      | "HT"
      | "HU"
      | "ID"
      | "IE"
      | "IL"
      | "IM"
      | "IN"
      | "IO"
      | "IQ"
      | "IR"
      | "IS"
      | "IT"
      | "JE"
      | "JM"
      | "JO"
      | "JP"
      | "KE"
      | "KG"
      | "KH"
      | "KI"
      | "KM"
      | "KN"
      | "KP"
      | "KR"
      | "KW"
      | "KY"
      | "KZ"
      | "LA"
      | "LB"
      | "LC"
      | "LI"
      | "LK"
      | "LR"
      | "LS"
      | "LT"
      | "LU"
      | "LV"
      | "LY"
      | "MA"
      | "MC"
      | "MD"
      | "ME"
      | "MF"
      | "MG"
      | "MH"
      | "MK"
      | "ML"
      | "MM"
      | "MN"
      | "MO"
      | "MP"
      | "MQ"
      | "MR"
      | "MS"
      | "MT"
      | "MU"
      | "MV"
      | "MW"
      | "MX"
      | "MY"
      | "MZ"
      | "NA"
      | "NC"
      | "NE"
      | "NF"
      | "NG"
      | "NI"
      | "NL"
      | "NO"
      | "NP"
      | "NR"
      | "NU"
      | "NZ"
      | "OM"
      | "PA"
      | "PE"
      | "PF"
      | "PG"
      | "PH"
      | "PK"
      | "PL"
      | "PM"
      | "PN"
      | "PR"
      | "PS"
      | "PT"
      | "PW"
      | "PY"
      | "QA"
      | "RE"
      | "RO"
      | "RS"
      | "RU"
      | "RW"
      | "SA"
      | "SB"
      | "SC"
      | "SD"
      | "SE"
      | "SG"
      | "SH"
      | "SI"
      | "SJ"
      | "SK"
      | "SL"
      | "SM"
      | "SN"
      | "SO"
      | "SR"
      | "SS"
      | "ST"
      | "SV"
      | "SX"
      | "SY"
      | "SZ"
      | "TC"
      | "TD"
      | "TF"
      | "TG"
      | "TH"
      | "TJ"
      | "TK"
      | "TL"
      | "TM"
      | "TN"
      | "TO"
      | "TR"
      | "TT"
      | "TV"
      | "TW"
      | "TZ"
      | "UA"
      | "UG"
      | "UM"
      | "US"
      | "UY"
      | "UZ"
      | "VA"
      | "VC"
      | "VE"
      | "VG"
      | "VI"
      | "VN"
      | "VU"
      | "WF"
      | "WS"
      | "YE"
      | "YT"
      | "ZA"
      | "ZM"
      | "ZW"
      | null
    platform_id: string | null
    external_id: string | null
    account_id: string | null
    payout_account_id: string | null
    capabilities: ApiOrganizationCapabilities
  }
  type ApiOrganizationAvatarFileCreate = {
    organization_id?: string | null
    name: string
    mime_type: string
    size: number
    checksum_sha256_base64?: string | null
    upload: ApiS3FileCreateMultipart
    service: "organization_avatar"
    version?: string | null
  }
  type ApiOrganizationAvatarFileRead = {
    id: string
    organization_id: string
    name: string
    path: string
    mime_type: string
    size: number
    storage_version: string | null
    checksum_etag: string | null
    checksum_sha256_base64: string | null
    checksum_sha256_hex: string | null
    last_modified_at: string | null
    version: string | null
    service: "organization_avatar"
    is_uploaded: boolean
    created_at: string
    size_readable: string
    public_url: string
  }
  type ApiOrganizationCapabilities = {
    checkout_payments: boolean
    subscription_renewals: boolean
    payouts: boolean
    refunds: boolean
    api_access: boolean
    dashboard_access: boolean
  }
  type ApiOrganizationCustomerEmailSettings = {
    order_confirmation: boolean
    payment_method_expiration_reminder: boolean
    subscription_cancellation: boolean
    subscription_confirmation: boolean
    subscription_cycled: boolean
    subscription_cycled_after_trial: boolean
    subscription_past_due: boolean
    subscription_paused: boolean
    subscription_resumed: boolean
    subscription_renewal_reminder: boolean
    subscription_revoked: boolean
    subscription_trial_conversion_reminder: boolean
    subscription_uncanceled: boolean
    subscription_updated: boolean
  }
  type ApiOrganizationCustomerPortalSettings = {
    usage: ApiCustomerPortalUsageSettings
    subscription: ApiCustomerPortalSubscriptionSettings
    customer?: ApiCustomerPortalCustomerSettings
  }
  type ApiOrganizationDetailsInput = {
    product_description?: string | null
    selling_categories?: string[]
    pricing_models?: string[]
    switching?: boolean
    switching_from?: "paddle" | "lemon_squeezy" | "gumroad" | "stripe" | "other" | null
  }
  type ApiOrganizationDisputeSettings = {
    auto_accept_below_amount: number | null
  }
  type ApiOrganizationDisputeSettingsUpdate = {
    auto_accept_below_amount?: number | null
  }
  type ApiOrganizationDomain = {
    created_at: string
    modified_at: string | null
    id: string
    domain: string
    verified_at: string | null
    verification_record_name: string
    verification_record_value: string | null
  }
  type ApiOrganizationDomainCreate = {
    domain: string
  }
  type ApiOrganizationEmbedHosts = {
    hosts: string[]
  }
  type ApiOrganizationEmbedHostsAdd = {
    hosts: string[]
  }
  type ApiOrganizationFeatureSettings = {
    issue_funding_enabled?: boolean
    checkout_localization_enabled?: boolean
    overview_metrics?: string[] | null
    reset_proration_behavior_enabled?: boolean
    off_session_charges_enabled?: boolean
    slack_benefit_enabled?: boolean
    preview_access_enabled?: boolean
    sso_enabled?: boolean
    dispute_auto_accept_enabled?: boolean
    merchant_migration_enabled?: boolean
    config_as_code_enabled?: boolean
    catalog_versioning_enabled?: boolean
    reducer_unique_meters_enabled?: boolean
  }
  type ApiOrganizationFeatureSettingsUpdate = {
    checkout_localization_enabled?: boolean
    overview_metrics?: string[]
  }
  type ApiOrganizationSortProperty =
    | "created_at"
    | "-created_at"
    | "slug"
    | "-slug"
    | "name"
    | "-name"
    | "next_review_threshold"
    | "-next_review_threshold"
    | "days_in_status"
    | "-days_in_status"
  type ApiOrganizationStatus =
    "created" | "review" | "snoozed" | "denied" | "active" | "blocked" | "offboarding" | "offboarded"
  type ApiOrganizationSubscriptionSettings_Input = {
    allow_multiple_subscriptions: boolean
    proration_behavior: "invoice" | "prorate" | "next_period" | "auto"
    benefit_revocation_grace_period: number
    trial_ended_reactivation_period?: number
    prevent_trial_abuse: boolean
    allow_customer_updates: boolean
  }
  type ApiOrganizationSubscriptionSettings_Output = {
    allow_multiple_subscriptions: boolean
    proration_behavior: "invoice" | "prorate" | "next_period" | "auto"
    benefit_revocation_grace_period: number
    trial_ended_reactivation_period: number
    prevent_trial_abuse: boolean
    allow_customer_updates: boolean
  }
  type ApiOrganizationUpdate = {
    name?: string
    avatar_url?: string | null
    email?: string | null
    website?: string | null
    details?: ApiOrganizationDetailsInput
    country?:
      | "AD"
      | "AE"
      | "AF"
      | "AG"
      | "AI"
      | "AL"
      | "AM"
      | "AO"
      | "AQ"
      | "AR"
      | "AS"
      | "AT"
      | "AU"
      | "AW"
      | "AX"
      | "AZ"
      | "BA"
      | "BB"
      | "BD"
      | "BE"
      | "BF"
      | "BG"
      | "BH"
      | "BI"
      | "BJ"
      | "BL"
      | "BM"
      | "BN"
      | "BO"
      | "BQ"
      | "BR"
      | "BS"
      | "BT"
      | "BV"
      | "BW"
      | "BY"
      | "BZ"
      | "CA"
      | "CC"
      | "CD"
      | "CF"
      | "CG"
      | "CH"
      | "CI"
      | "CK"
      | "CL"
      | "CM"
      | "CN"
      | "CO"
      | "CR"
      | "CV"
      | "CW"
      | "CX"
      | "CY"
      | "CZ"
      | "DE"
      | "DJ"
      | "DK"
      | "DM"
      | "DO"
      | "DZ"
      | "EC"
      | "EE"
      | "EG"
      | "EH"
      | "ER"
      | "ES"
      | "ET"
      | "FI"
      | "FJ"
      | "FK"
      | "FM"
      | "FO"
      | "FR"
      | "GA"
      | "GB"
      | "GD"
      | "GE"
      | "GF"
      | "GG"
      | "GH"
      | "GI"
      | "GL"
      | "GM"
      | "GN"
      | "GP"
      | "GQ"
      | "GR"
      | "GS"
      | "GT"
      | "GU"
      | "GW"
      | "GY"
      | "HK"
      | "HM"
      | "HN"
      | "HR"
      | "HT"
      | "HU"
      | "ID"
      | "IE"
      | "IL"
      | "IM"
      | "IN"
      | "IO"
      | "IQ"
      | "IS"
      | "IT"
      | "JE"
      | "JM"
      | "JO"
      | "JP"
      | "KE"
      | "KG"
      | "KH"
      | "KI"
      | "KM"
      | "KN"
      | "KR"
      | "KW"
      | "KY"
      | "KZ"
      | "LA"
      | "LB"
      | "LC"
      | "LI"
      | "LK"
      | "LR"
      | "LS"
      | "LT"
      | "LU"
      | "LV"
      | "LY"
      | "MA"
      | "MC"
      | "MD"
      | "ME"
      | "MF"
      | "MG"
      | "MH"
      | "MK"
      | "ML"
      | "MM"
      | "MN"
      | "MO"
      | "MP"
      | "MQ"
      | "MR"
      | "MS"
      | "MT"
      | "MU"
      | "MV"
      | "MW"
      | "MX"
      | "MY"
      | "MZ"
      | "NA"
      | "NC"
      | "NE"
      | "NF"
      | "NG"
      | "NI"
      | "NL"
      | "NO"
      | "NP"
      | "NR"
      | "NU"
      | "NZ"
      | "OM"
      | "PA"
      | "PE"
      | "PF"
      | "PG"
      | "PH"
      | "PK"
      | "PL"
      | "PM"
      | "PN"
      | "PR"
      | "PS"
      | "PT"
      | "PW"
      | "PY"
      | "QA"
      | "RE"
      | "RO"
      | "RS"
      | "RW"
      | "SA"
      | "SB"
      | "SC"
      | "SD"
      | "SE"
      | "SG"
      | "SH"
      | "SI"
      | "SJ"
      | "SK"
      | "SL"
      | "SM"
      | "SN"
      | "SO"
      | "SR"
      | "SS"
      | "ST"
      | "SV"
      | "SX"
      | "SZ"
      | "TC"
      | "TD"
      | "TF"
      | "TG"
      | "TH"
      | "TJ"
      | "TK"
      | "TL"
      | "TM"
      | "TN"
      | "TO"
      | "TR"
      | "TT"
      | "TV"
      | "TW"
      | "TZ"
      | "UA"
      | "UG"
      | "UM"
      | "US"
      | "UY"
      | "UZ"
      | "VA"
      | "VC"
      | "VE"
      | "VG"
      | "VI"
      | "VN"
      | "VU"
      | "WF"
      | "WS"
      | "YE"
      | "YT"
      | "ZA"
      | "ZM"
      | "ZW"
      | null
    feature_settings?: ApiOrganizationFeatureSettingsUpdate
    subscription_settings?: ApiOrganizationSubscriptionSettings_Input
    customer_email_settings?: ApiOrganizationCustomerEmailSettings
    customer_portal_settings?: ApiOrganizationCustomerPortalSettings
    dispute_settings?: ApiOrganizationDisputeSettingsUpdate
    default_presentment_currency?: ApiPresentmentCurrency
    default_tax_behavior?: ApiTaxBehaviorOption
    sso_enforced?: boolean
  }
  type ApiPagination = {
    total_count: number
    max_page: number
  }
  type ApiPayment = ApiCardPayment | ApiKrCardPayment | ApiGenericPayment
  type ApiPaymentMethod =
    ApiCustomerPaymentMethodCard | ApiCustomerPaymentMethodKrCard | ApiCustomerPaymentMethodGeneric
  type ApiPaymentMethodCardMetadata = {
    brand: string
    last4: string
    exp_month: number
    exp_year: number
    wallet?: string | null
  }
  type ApiPaymentMethodKrCardMetadata = {
    brand: string | null
    last4: string | null
  }
  type ApiPaymentProcessor = "stripe"
  type ApiPaymentSortProperty =
    "created_at" | "-created_at" | "status" | "-status" | "amount" | "-amount" | "method" | "-method"
  type ApiPaymentStatus = "pending" | "succeeded" | "failed"
  type ApiPaymentTrigger =
    | "purchase"
    | "subscription_cycle"
    | "retry_dunning"
    | "retry_customer"
    | "retry_payment_method_update"
    | "retry_admin"
    | "retry_payment_alert"
  type ApiPendingSubscriptionUpdate = {
    created_at: string
    modified_at: string | null
    id: string
    applies_at: string
    product_id: string | null
    seats: number | null
    units: number | null
    discount_id: string | null
    discount_unset: boolean
    catalog_migration_id: string | null
  }
  type ApiPresentmentCurrency =
    | "aed"
    | "all"
    | "amd"
    | "aoa"
    | "ars"
    | "aud"
    | "awg"
    | "azn"
    | "bam"
    | "bbd"
    | "bdt"
    | "bif"
    | "bmd"
    | "bnd"
    | "bob"
    | "brl"
    | "bsd"
    | "bwp"
    | "bzd"
    | "cad"
    | "cdf"
    | "chf"
    | "clp"
    | "cny"
    | "cop"
    | "crc"
    | "cve"
    | "czk"
    | "djf"
    | "dkk"
    | "dop"
    | "dzd"
    | "egp"
    | "etb"
    | "eur"
    | "fjd"
    | "fkp"
    | "gbp"
    | "gel"
    | "gip"
    | "gmd"
    | "gnf"
    | "gtq"
    | "gyd"
    | "hkd"
    | "hnl"
    | "htg"
    | "huf"
    | "idr"
    | "ils"
    | "inr"
    | "isk"
    | "jmd"
    | "jpy"
    | "kes"
    | "kgs"
    | "khr"
    | "kmf"
    | "krw"
    | "kyd"
    | "kzt"
    | "lak"
    | "lkr"
    | "lrd"
    | "lsl"
    | "mad"
    | "mdl"
    | "mga"
    | "mkd"
    | "mnt"
    | "mop"
    | "mur"
    | "mvr"
    | "mwk"
    | "mxn"
    | "myr"
    | "mzn"
    | "nad"
    | "ngn"
    | "nio"
    | "nok"
    | "npr"
    | "nzd"
    | "pab"
    | "pen"
    | "pgk"
    | "php"
    | "pkr"
    | "pln"
    | "pyg"
    | "qar"
    | "ron"
    | "rsd"
    | "rwf"
    | "sar"
    | "sbd"
    | "scr"
    | "sek"
    | "sgd"
    | "shp"
    | "sos"
    | "srd"
    | "szl"
    | "thb"
    | "tjs"
    | "top"
    | "try"
    | "ttd"
    | "twd"
    | "tzs"
    | "uah"
    | "ugx"
    | "usd"
    | "uyu"
    | "uzs"
    | "vnd"
    | "vuv"
    | "wst"
    | "xaf"
    | "xcd"
    | "xcg"
    | "xof"
    | "xpf"
    | "yer"
    | "zar"
    | "zmw"
  type ApiProduct = {
    id: string
    created_at: string
    modified_at: string | null
    trial_interval: ApiTrialInterval | null
    trial_interval_count: number | null
    name: string
    description: string | null
    visibility: ApiProductVisibility
    recurring_interval: ApiRecurringInterval | null
    recurring_interval_count: number | null
    meter_interval: ApiRecurringInterval | null
    meter_interval_count: number | null
    is_recurring: boolean
    is_archived: boolean
    organization_id: string
    trial_payment_setup_required: boolean
    catalog_id: string | null
    is_current: boolean
    external_id: string | null
    metadata: ApiMetadataOutputType
    is_deletable: boolean
    prices: ApiProductPrice[]
    benefits: ApiBenefit[]
    medias: ApiProductMediaFileRead[]
    attached_custom_fields: ApiAttachedCustomField[]
  }
  type ApiProductBenefitsUpdate = {
    benefits: string[]
  }
  type ApiProductBillingType = "one_time" | "recurring"
  type ApiProductCreate = ApiProductCreateRecurring | ApiProductCreateOneTime
  type ApiProductCreateOneTime = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    name: string
    description?: string | null
    visibility?: ApiProductVisibility
    prices: (
      | ApiProductPriceFixedCreate
      | ApiProductPriceCustomCreate
      | ApiProductPriceSeatBasedCreate
      | ApiProductPriceUnitBasedCreate
      | ApiProductPriceMeteredUnitCreate
      | ApiProductPriceMeteredTiersCreate
    )[]
    medias?: string[] | null
    attached_custom_fields?: ApiAttachedCustomFieldCreate[]
    organization_id?: string | null
    recurring_interval?: null
    recurring_interval_count?: null
  }
  type ApiProductCreateRecurring = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    name: string
    description?: string | null
    visibility?: ApiProductVisibility
    prices: (
      | ApiProductPriceFixedCreate
      | ApiProductPriceCustomCreate
      | ApiProductPriceSeatBasedCreate
      | ApiProductPriceUnitBasedCreate
      | ApiProductPriceMeteredUnitCreate
      | ApiProductPriceMeteredTiersCreate
    )[]
    medias?: string[] | null
    attached_custom_fields?: ApiAttachedCustomFieldCreate[]
    organization_id?: string | null
    trial_interval?: ApiTrialInterval | null
    trial_interval_count?: number | null
    trial_payment_setup_required?: boolean
    recurring_interval: ApiRecurringInterval
    recurring_interval_count?: number
    meter_interval?: ApiRecurringInterval | null
    meter_interval_count?: number | null
  }
  type ApiProductMediaFileCreate = {
    organization_id?: string | null
    name: string
    mime_type: string
    size: number
    checksum_sha256_base64?: string | null
    upload: ApiS3FileCreateMultipart
    service: "product_media"
    version?: string | null
  }
  type ApiProductMediaFileRead = {
    id: string
    organization_id: string
    name: string
    path: string
    mime_type: string
    size: number
    storage_version: string | null
    checksum_etag: string | null
    checksum_sha256_base64: string | null
    checksum_sha256_hex: string | null
    last_modified_at: string | null
    version: string | null
    service: "product_media"
    is_uploaded: boolean
    created_at: string
    size_readable: string
    public_url: string
  }
  type ApiProductPrice =
    | ApiProductPriceFixed
    | ApiProductPriceCustom
    | ApiProductPriceSeatBased
    | ApiProductPriceUnitBased
    | ApiProductPriceMeteredUnit
    | ApiProductPriceMeteredTiers
  type ApiProductPriceCustom = {
    created_at: string
    modified_at: string | null
    id: string
    source: ApiProductPriceSource
    amount_type: "custom"
    price_currency: string
    tax_behavior: ApiTaxBehaviorOption | null
    is_archived: boolean
    product_id: string
    minimum_amount: number
    maximum_amount: number | null
    preset_amount: number | null
  }
  type ApiProductPriceCustomCreate = {
    amount_type: "custom"
    price_currency?: ApiPresentmentCurrency
    tax_behavior?: ApiTaxBehaviorOption | null
    minimum_amount?: number
    maximum_amount?: number | null
    preset_amount?: number | null
  }
  type ApiProductPriceFixed = {
    created_at: string
    modified_at: string | null
    id: string
    source: ApiProductPriceSource
    amount_type: "fixed"
    price_currency: string
    tax_behavior: ApiTaxBehaviorOption | null
    is_archived: boolean
    product_id: string
    price_amount: number
  }
  type ApiProductPriceFixedCreate = {
    amount_type: "fixed"
    price_currency?: ApiPresentmentCurrency
    tax_behavior?: ApiTaxBehaviorOption | null
    price_amount: number
  }
  type ApiProductPriceMeter = {
    id: string
    name: string
    unit: ApiMeterUnit
    custom_label: string | null
    custom_multiplier: number | null
  }
  type ApiProductPriceMeteredTiers = {
    created_at: string
    modified_at: string | null
    id: string
    source: ApiProductPriceSource
    amount_type: "metered_tiers"
    price_currency: string
    tax_behavior: ApiTaxBehaviorOption | null
    is_archived: boolean
    product_id: string
    cap_amount: number | null
    meter_id: string
    meter: ApiProductPriceMeter
    tiers: ApiTiers
  }
  type ApiProductPriceMeteredTiersCreate = {
    amount_type: "metered_tiers"
    price_currency?: ApiPresentmentCurrency
    tax_behavior?: ApiTaxBehaviorOption | null
    meter_id: string
    tiers: ApiTiersInput
    cap_amount?: number | null
  }
  type ApiProductPriceMeteredUnit = {
    created_at: string
    modified_at: string | null
    id: string
    source: ApiProductPriceSource
    amount_type: "metered_unit"
    price_currency: string
    tax_behavior: ApiTaxBehaviorOption | null
    is_archived: boolean
    product_id: string
    cap_amount: number | null
    meter_id: string
    meter: ApiProductPriceMeter
    unit_amount: string
  }
  type ApiProductPriceMeteredUnitCreate = {
    amount_type: "metered_unit"
    price_currency?: ApiPresentmentCurrency
    tax_behavior?: ApiTaxBehaviorOption | null
    meter_id: string
    unit_amount: number | string
    cap_amount?: number | null
  }
  type ApiProductPriceSeatBased = {
    created_at: string
    modified_at: string | null
    id: string
    source: ApiProductPriceSource
    amount_type: "seat_based"
    price_currency: string
    tax_behavior: ApiTaxBehaviorOption | null
    is_archived: boolean
    product_id: string
    tiers: ApiTiers
    minimum_units: number | null
    maximum_units: number | null
  }
  type ApiProductPriceSeatBasedCreate = {
    amount_type: "seat_based"
    price_currency?: ApiPresentmentCurrency
    tax_behavior?: ApiTaxBehaviorOption | null
    tiers: ApiTiersInput
    minimum_units?: number | null
  }
  type ApiProductPriceSource = "catalog" | "ad_hoc"
  type ApiProductPriceUnitBased = {
    created_at: string
    modified_at: string | null
    id: string
    source: ApiProductPriceSource
    amount_type: "unit_based"
    price_currency: string
    tax_behavior: ApiTaxBehaviorOption | null
    is_archived: boolean
    product_id: string
    tiers: ApiTiers
    minimum_units: number | null
    unit_label: {
      [key: string]: {
        [key: string]: string
      }
    } | null
    maximum_units: number | null
  }
  type ApiProductPriceUnitBasedCreate = {
    amount_type: "unit_based"
    price_currency?: ApiPresentmentCurrency
    tax_behavior?: ApiTaxBehaviorOption | null
    tiers: ApiTiersInput
    minimum_units?: number | null
    unit_label?: {
      [key: string]: {
        [key: string]: string
      }
    } | null
  }
  type ApiProductSortProperty =
    | "created_at"
    | "-created_at"
    | "name"
    | "-name"
    | "price_amount_type"
    | "-price_amount_type"
    | "price_amount"
    | "-price_amount"
  type ApiProductUpdate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    trial_interval?: ApiTrialInterval | null
    trial_interval_count?: number | null
    name?: string
    description?: string | null
    is_archived?: boolean
    visibility?: ApiProductVisibility
    prices?: (
      | ApiExistingProductPrice
      | ApiProductPriceFixedCreate
      | ApiProductPriceCustomCreate
      | ApiProductPriceSeatBasedCreate
      | ApiProductPriceUnitBasedCreate
      | ApiProductPriceMeteredUnitCreate
      | ApiProductPriceMeteredTiersCreate
    )[]
    medias?: string[]
    attached_custom_fields?: ApiAttachedCustomFieldCreate[]
    trial_payment_setup_required?: boolean
  }
  type ApiProductVisibility = "draft" | "private" | "public"
  type ApiPropertyAggregation = {
    func: "sum" | "max" | "min" | "avg"
    property: string
  }
  type ApiRecurringInterval = "day" | "week" | "month" | "year"
  type ApiRefund = {
    created_at: string
    modified_at: string | null
    id: string
    metadata: ApiMetadataOutputType
    status: ApiRefundStatus
    reason: ApiRefundReason
    amount: number
    tax_amount: number
    currency: string
    organization_id: string
    order_id: string
    subscription_id: string | null
    customer_id: string
    revoke_benefits: boolean
    dispute: ApiRefundDispute | null
  }
  type ApiRefundCreate = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    order_id: string
    reason: "duplicate" | "fraudulent" | "customer_request" | "service_disruption" | "satisfaction_guarantee" | "other"
    amount: number
    comment?: string | null
    revoke_benefits?: boolean
  }
  type ApiRefundDispute = {
    created_at: string
    modified_at: string | null
    id: string
    status: ApiDisputeStatus
    resolved: boolean
    closed: boolean
    amount: number
    tax_amount: number
    currency: string
    reason: string | null
    evidence_due_by: string | null
    past_due: boolean
    order_id: string
    payment_id: string
  }
  type ApiRefundReason =
    | "duplicate"
    | "fraudulent"
    | "customer_request"
    | "service_disruption"
    | "satisfaction_guarantee"
    | "dispute_prevention"
    | "tax_refund"
    | "vat_reverse_charge_correction"
    | "other"
  type ApiRefundSortProperty = "created_at" | "-created_at" | "amount" | "-amount"
  type ApiRefundStatus = "pending" | "succeeded" | "failed" | "canceled"
  type ApiRotatedLicenseKey = {
    id: string
    created_at: string
    modified_at: string | null
    organization_id: string
    customer_id: string
    customer: ApiLicenseKeyCustomer
    member_id: string | null
    member: ApiLicenseKeyMember | null
    benefit_id: string
    key: string
    display_key: string
    status: "granted" | "disabled"
    limit_activations: number | null
    usage: number
    limit_usage: number | null
    validations: number
    last_validated_at: string | null
    expires_at: string | null
  }
  type ApiS3FileCreateMultipart = {
    parts: ApiS3FileCreatePart[]
  }
  type ApiS3FileCreatePart = {
    number: number
    chunk_start: number
    chunk_end: number
    checksum_sha256_base64?: string | null
  }
  type ApiS3FileUploadCompletedPart = {
    number: number
    checksum_etag: string
    checksum_sha256_base64: string | null
  }
  type ApiS3FileUploadMultipart = {
    id: string
    path: string
    parts: ApiS3FileUploadPart[]
  }
  type ApiS3FileUploadPart = {
    number: number
    chunk_start: number
    chunk_end: number
    checksum_sha256_base64?: string | null
    url: string
    expires_at: string
    headers?: {
      [key: string]: string
    }
  }
  type ApiSeatAssign = {
    subscription_id?: string | null
    order_id?: string | null
    email?: string | null
    external_customer_id?: string | null
    customer_id?: string | null
    external_member_id?: string | null
    member_id?: string | null
    metadata?: {
      [key: string]: unknown
    } | null
    immediate_claim?: boolean
  }
  type ApiSeatStatus = "pending" | "claimed" | "revoked"
  type ApiSeatsList = {
    seats: ApiCustomerSeat[]
    available_seats: number
    total_seats: number
  }
  type ApiSubscription = {
    created_at: string
    modified_at: string | null
    id: string
    amount: number
    currency: string
    recurring_interval: ApiRecurringInterval
    recurring_interval_count: number
    status: ApiSubscriptionStatus
    current_period_start: string
    current_period_end: string
    current_meter_period_start: string | null
    current_meter_period_end: string | null
    trial_start: string | null
    trial_end: string | null
    cancel_at_period_end: boolean
    canceled_at: string | null
    started_at: string
    ends_at: string | null
    ended_at: string | null
    past_due_at?: string | null
    pause_at_period_end: boolean
    paused_at: string | null
    resumes_at: string | null
    customer_id: string
    product_id: string
    discount_id: string | null
    checkout_id: string | null
    seats?: number | null
    units: number | null
    customer_cancellation_reason: ApiCustomerCancellationReason | null
    customer_cancellation_comment: string | null
    metadata: ApiMetadataOutputType
    custom_field_data?: {
      [key: string]: string | number | boolean | null
    }
    customer: ApiSubscriptionCustomer
    product: ApiProduct
    discount:
      | ApiDiscountFixedOnceForeverDurationBase
      | ApiDiscountFixedRepeatDurationBase
      | ApiDiscountPercentageOnceForeverDurationBase
      | ApiDiscountPercentageRepeatDurationBase
      | null
    prices: ApiProductPrice[]
    meters: ApiSubscriptionMeter[]
    pending_update: ApiPendingSubscriptionUpdate | null
  }
  type ApiSubscriptionBillingPeriodUpdatedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.billing_period_updated"
    metadata: ApiSubscriptionBillingPeriodUpdatedMetadata
  }
  type ApiSubscriptionBillingPeriodUpdatedMetadata = {
    subscription_id: string
    old_period_end: string
    new_period_end: string
  }
  type ApiSubscriptionCancel = {
    customer_cancellation_reason?: ApiCustomerCancellationReason | null
    customer_cancellation_comment?: string | null
    cancel_at_period_end: boolean
  }
  type ApiSubscriptionCanceledEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.canceled"
    metadata: ApiSubscriptionCanceledMetadata
  }
  type ApiSubscriptionCanceledMetadata = {
    subscription_id: string
    product_id?: string
    amount: number
    currency: string
    recurring_interval: string
    recurring_interval_count: number
    customer_cancellation_reason?: string
    customer_cancellation_comment?: string
    canceled_at: string
    ends_at?: string
    cancel_at_period_end?: boolean
  }
  type ApiSubscriptionCreateCustomer = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    product_id: string
    currency?: ApiPresentmentCurrency
    customer_id: string
  }
  type ApiSubscriptionCreateExternal = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    external_customer_id: string
    external_product_id: string
    organization_id?: string | null
    currency?: ApiPresentmentCurrency
  }
  type ApiSubscriptionCreateExternalCustomer = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    product_id: string
    currency?: ApiPresentmentCurrency
    external_customer_id: string
  }
  type ApiSubscriptionCreatedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.created"
    metadata: ApiSubscriptionCreatedMetadata
  }
  type ApiSubscriptionCreatedMetadata = {
    subscription_id: string
    product_id: string
    amount: number
    currency: string
    recurring_interval: string
    recurring_interval_count: number
    started_at: string
  }
  type ApiSubscriptionCustomer = {
    id: string
    created_at: string
    modified_at: string | null
    metadata: ApiMetadataOutputType
    external_id?: string | null
    email?: string | null
    email_verified: boolean
    type: ApiCustomerType
    name: string | null
    billing_name: string | null
    billing_address: ApiAddress | null
    tax_id: [string, ApiTaxIDFormat] | null
    locale?: string | null
    organization_id: string
    default_payment_method_id?: string | null
    deleted_at: string | null
    first_user_event_at: string | null
    avatar_url: string | null
  }
  type ApiSubscriptionCycledEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.cycled"
    metadata: ApiSubscriptionCycledMetadata
  }
  type ApiSubscriptionCycledMetadata = {
    subscription_id: string
    product_id?: string
    amount?: number
    currency?: string
    recurring_interval?: string
    recurring_interval_count?: number
  }
  type ApiSubscriptionMeter = {
    created_at: string
    modified_at: string | null
    id: string
    consumed_units: number
    credited_units: number
    amount: number
    meter_id: string
    meter: ApiMeter
  }
  type ApiSubscriptionMigratedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.migrated"
    metadata: ApiSubscriptionMigratedMetadata
  }
  type ApiSubscriptionMigratedMetadata = {
    subscription_id: string
    provider: string
    provider_subscription_id: string
    product_id: string
  }
  type ApiSubscriptionPastDueEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.past_due"
    metadata: ApiSubscriptionPastDueMetadata
  }
  type ApiSubscriptionPastDueMetadata = {
    subscription_id: string
    product_id?: string
    past_due_at: string
    amount?: number
    currency?: string
    recurring_interval?: string
    recurring_interval_count?: number
  }
  type ApiSubscriptionPause = {
    pause_at_period_end: boolean
    resumes_at?: string | null
  }
  type ApiSubscriptionPausedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.paused"
    metadata: ApiSubscriptionPausedMetadata
  }
  type ApiSubscriptionPausedMetadata = {
    subscription_id: string
    product_id?: string
    amount?: number
    currency?: string
    recurring_interval?: string
    recurring_interval_count?: number
    paused_at: string
    resumes_at?: string
  }
  type ApiSubscriptionPendingUpdateScope = "all" | "migration" | "changes"
  type ApiSubscriptionProductUpdatedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.product_updated"
    metadata: ApiSubscriptionProductUpdatedMetadata
  }
  type ApiSubscriptionProductUpdatedMetadata = {
    subscription_id: string
    old_product_id: string
    new_product_id: string
  }
  type ApiSubscriptionProrationBehavior = "invoice" | "prorate" | "next_period" | "reset"
  type ApiSubscriptionReactivatedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.reactivated"
    metadata: ApiSubscriptionReactivatedMetadata
  }
  type ApiSubscriptionReactivatedMetadata = {
    subscription_id: string
    product_id?: string
    amount?: number
    currency?: string
    recurring_interval?: string
    recurring_interval_count?: number
  }
  type ApiSubscriptionReinstatedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.reinstated"
    metadata: ApiSubscriptionReinstatedMetadata
  }
  type ApiSubscriptionReinstatedMetadata = {
    subscription_id: string
    product_id?: string
    amount?: number
    currency?: string
    recurring_interval?: string
    recurring_interval_count?: number
  }
  type ApiSubscriptionResume = {
    resume: true
  }
  type ApiSubscriptionResumedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.resumed"
    metadata: ApiSubscriptionResumedMetadata
  }
  type ApiSubscriptionResumedMetadata = {
    subscription_id: string
    product_id?: string
    amount?: number
    currency?: string
    recurring_interval?: string
    recurring_interval_count?: number
  }
  type ApiSubscriptionRevoke = {
    customer_cancellation_reason?: ApiCustomerCancellationReason | null
    customer_cancellation_comment?: string | null
    revoke: true
  }
  type ApiSubscriptionRevokedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.revoked"
    metadata: ApiSubscriptionRevokedMetadata
  }
  type ApiSubscriptionRevokedMetadata = {
    subscription_id: string
    product_id?: string
    amount?: number
    currency?: string
    recurring_interval?: string
    recurring_interval_count?: number
  }
  type ApiSubscriptionSeatsUpdatedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.seats_updated"
    metadata: ApiSubscriptionSeatsUpdatedMetadata
  }
  type ApiSubscriptionSeatsUpdatedMetadata = {
    subscription_id: string
    old_seats: number
    new_seats: number
    proration_behavior: string
  }
  type ApiSubscriptionSortProperty =
    | "customer"
    | "-customer"
    | "status"
    | "-status"
    | "started_at"
    | "-started_at"
    | "current_period_end"
    | "-current_period_end"
    | "ended_at"
    | "-ended_at"
    | "ends_at"
    | "-ends_at"
    | "amount"
    | "-amount"
    | "product"
    | "-product"
    | "discount"
    | "-discount"
  type ApiSubscriptionStatus =
    | "incomplete"
    | "incomplete_expired"
    | "trialing"
    | "active"
    | "past_due"
    | "canceled"
    | "unpaid"
    | "paused"
    | "trial_ended"
  type ApiSubscriptionUncanceledEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.uncanceled"
    metadata: ApiSubscriptionUncanceledMetadata
  }
  type ApiSubscriptionUncanceledMetadata = {
    subscription_id: string
    product_id: string
    amount: number
    currency: string
    recurring_interval: string
    recurring_interval_count: number
  }
  type ApiSubscriptionUnitsUpdatedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.units_updated"
    metadata: ApiSubscriptionUnitsUpdatedMetadata
  }
  type ApiSubscriptionUnitsUpdatedMetadata = {
    subscription_id: string
    old_units: number
    new_units: number
    proration_behavior: string
  }
  type ApiSubscriptionUpdate =
    | ApiSubscriptionUpdateBase
    | ApiSubscriptionUpdateSeats
    | ApiSubscriptionUpdateUnits
    | ApiSubscriptionUpdateBillingPeriod
    | ApiSubscriptionCancel
    | ApiSubscriptionRevoke
    | ApiSubscriptionPause
    | ApiSubscriptionResume
    | ApiSubscriptionUpdateClear
  type ApiSubscriptionUpdateBase = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    product_id?: string
    external_product_id?: string
    proration_behavior?: ApiSubscriptionProrationBehavior | "auto"
    discount_id?: string | null
    trial_end?: string | "now"
  }
  type ApiSubscriptionUpdateBillingPeriod = {
    current_billing_period_end: string
  }
  type ApiSubscriptionUpdateClear = {
    pending_update: null
    scope?: ApiSubscriptionPendingUpdateScope
  }
  type ApiSubscriptionUpdateClearedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.update_cleared"
    metadata: ApiSubscriptionUpdateClearedMetadata
  }
  type ApiSubscriptionUpdateClearedMetadata = {
    subscription_id: string
  }
  type ApiSubscriptionUpdateSeats = {
    seats: number
    proration_behavior?: ApiSubscriptionProrationBehavior | "auto"
  }
  type ApiSubscriptionUpdateUnits = {
    units: number
    proration_behavior?: ApiSubscriptionProrationBehavior | "auto"
  }
  type ApiSubscriptionUpdatedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.updated"
    metadata: ApiSubscriptionUpdatedMetadata
  }
  type ApiSubscriptionUpdatedMetadata = {
    product_id?: string
    proration_behavior?: ApiSubscriptionProrationBehavior
    discount_id?: string | null
    trial_end?: string
    seats?: number
    units?: number
    billing_period_end?: string
    subscription_id: string
  }
  type ApiSupportCaseAttachmentFileCreate = {
    organization_id?: string | null
    name: string
    mime_type: string
    size: number
    checksum_sha256_base64?: string | null
    upload: ApiS3FileCreateMultipart
    service: "support_case_attachment"
    version?: string | null
  }
  type ApiSupportCaseAttachmentFileRead = {
    id: string
    organization_id: string
    name: string
    path: string
    mime_type: string
    size: number
    storage_version: string | null
    checksum_etag: string | null
    checksum_sha256_base64: string | null
    checksum_sha256_hex: string | null
    last_modified_at: string | null
    version: string | null
    service: "support_case_attachment"
    is_uploaded: boolean
    created_at: string
    size_readable: string
  }
  type ApiSystemEvent =
    | ApiMeterCreditEvent
    | ApiMeterResetEvent
    | ApiBenefitGrantedEvent
    | ApiBenefitCycledEvent
    | ApiBenefitUpdatedEvent
    | ApiBenefitRevokedEvent
    | ApiBenefitManuallyGrantedEvent
    | ApiBenefitManuallyRevokedEvent
    | ApiBenefitUnrevokedEvent
    | ApiSubscriptionCreatedEvent
    | ApiSubscriptionUpdatedEvent
    | ApiSubscriptionCycledEvent
    | ApiSubscriptionCanceledEvent
    | ApiSubscriptionRevokedEvent
    | ApiSubscriptionPastDueEvent
    | ApiSubscriptionReactivatedEvent
    | ApiSubscriptionReinstatedEvent
    | ApiSubscriptionPausedEvent
    | ApiSubscriptionResumedEvent
    | ApiSubscriptionMigratedEvent
    | ApiSubscriptionUncanceledEvent
    | ApiSubscriptionProductUpdatedEvent
    | ApiSubscriptionSeatsUpdatedEvent
    | ApiSubscriptionUnitsUpdatedEvent
    | ApiSubscriptionBillingPeriodUpdatedEvent
    | ApiSubscriptionUpdateClearedEvent
    | ApiOrderPaidEvent
    | ApiOrderRefundedEvent
    | ApiOrderVoidedEvent
    | ApiOrderUnvoidedEvent
    | ApiCheckoutCreatedEvent
    | ApiCustomerCreatedEvent
    | ApiCustomerUpdatedEvent
    | ApiCustomerDeletedEvent
    | ApiBalanceOrderEvent
    | ApiBalanceCreditOrderEvent
    | ApiBalanceRefundEvent
    | ApiBalanceRefundReversalEvent
    | ApiBalanceDisputeEvent
    | ApiBalanceDisputeReversalEvent
  type ApiTaxBehavior = "inclusive" | "exclusive"
  type ApiTaxBehaviorOption = "location" | "inclusive" | "exclusive"
  type ApiTaxIDFormat =
    | "ad_nrt"
    | "ae_trn"
    | "ar_cuit"
    | "au_abn"
    | "au_arn"
    | "bg_uic"
    | "bh_vat"
    | "bo_tin"
    | "br_cnpj"
    | "br_cpf"
    | "ca_bn"
    | "ca_gst_hst"
    | "ca_pst_bc"
    | "ca_pst_mb"
    | "ca_pst_sk"
    | "ca_qst"
    | "ch_uid"
    | "ch_vat"
    | "cl_tin"
    | "cn_tin"
    | "co_nit"
    | "cr_tin"
    | "de_stn"
    | "do_rcn"
    | "ec_ruc"
    | "eg_tin"
    | "es_cif"
    | "eu_oss_vat"
    | "eu_vat"
    | "gb_vat"
    | "ge_vat"
    | "hk_br"
    | "hr_oib"
    | "hu_tin"
    | "id_npwp"
    | "il_vat"
    | "in_gst"
    | "is_vat"
    | "jp_cn"
    | "jp_rn"
    | "jp_trn"
    | "ke_pin"
    | "kr_brn"
    | "kz_bin"
    | "li_uid"
    | "mk_vat"
    | "mx_rfc"
    | "my_frp"
    | "my_itn"
    | "my_sst"
    | "ng_tin"
    | "no_vat"
    | "no_voec"
    | "nz_gst"
    | "om_vat"
    | "pe_ruc"
    | "ph_tin"
    | "ro_tin"
    | "rs_pib"
    | "ru_inn"
    | "ru_kpp"
    | "sa_vat"
    | "sg_gst"
    | "sg_uen"
    | "si_tin"
    | "sv_nit"
    | "th_vat"
    | "tr_tin"
    | "tw_vat"
    | "ua_vat"
    | "us_ein"
    | "uy_ruc"
    | "ve_rif"
    | "vn_tin"
    | "za_vat"
    | "mu_tan"
  type ApiTier = {
    bound?: number | null
    unit_amount: string
  }
  type ApiTierInput = {
    bound?: number | null
    unit_amount: number | string
  }
  type ApiTierType = "volume" | "graduated"
  type ApiTiers = {
    type: ApiTierType
    tiers: ApiTier[]
  }
  type ApiTiersInput = {
    type: ApiTierType
    tiers: ApiTierInput[]
  }
  type ApiTimeInterval = "year" | "month" | "week" | "day" | "hour"
  type ApiTrialInterval = "day" | "week" | "month" | "year"
  type ApiUniqueAggregation = {
    func?: "unique"
    property: string
  }
  type ApiUserEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    name: string
    source: "user"
    metadata: ApiEventMetadataOutput
  }
  type ApiValidatedLicenseKey = {
    id: string
    created_at: string
    modified_at: string | null
    organization_id: string
    customer_id: string
    customer: ApiLicenseKeyCustomer
    member_id: string | null
    member: ApiLicenseKeyMember | null
    benefit_id: string
    key: string
    display_key: string
    status: "granted"
    limit_activations: number | null
    usage: number
    limit_usage: number | null
    validations: number
    last_validated_at: string | null
    expires_at: string | null
    subscription_id: string | null
    subscription: ApiLicenseKeySubscription | null
    order_id: string | null
    order: ApiLicenseKeyOrder | null
    activation?: ApiLicenseKeyActivationBase | null
  }
  type ApiWebhookDelivery = {
    created_at: string
    modified_at: string | null
    id: string
    succeeded: boolean
    http_code: number | null
    response: string | null
    webhook_event: ApiWebhookEvent
  }
  type ApiWebhookEndpoint = {
    external_id: string | null
    created_at: string
    modified_at: string | null
    id: string
    url: string
    name?: string | null
    api_version: string
    format: ApiWebhookFormat
    organization_id: string
    events: ApiWebhookEventType[]
    enabled: boolean
    uses_standard_webhook_signature: boolean
  }
  type ApiWebhookEndpointCreate = {
    url: string
    name?: string | null
    api_version?: "2026-04" | "2026-10" | "2027-01"
    format: "raw" | "discord" | "slack"
    events: ApiWebhookEventType[]
    organization_id?: string | null
  }
  type ApiWebhookEndpointUpdate = {
    url?: string
    name?: string | null
    api_version?: "2026-04" | "2026-10" | "2027-01"
    format?: "raw" | "discord" | "slack"
    events?: ApiWebhookEventType[]
    enabled?: boolean
  }
  type ApiWebhookEndpointWithSecret = {
    external_id: string | null
    created_at: string
    modified_at: string | null
    id: string
    url: string
    name?: string | null
    api_version: string
    format: ApiWebhookFormat
    secret: string
    organization_id: string
    events: ApiWebhookEventType[]
    enabled: boolean
    uses_standard_webhook_signature: boolean
  }
  type ApiWebhookEvent = {
    created_at: string
    modified_at: string | null
    id: string
    last_http_code?: number | null
    succeeded?: boolean | null
    skipped: boolean
    api_version: string
    payload: string | null
    type: ApiWebhookEventType
    is_archived: boolean
  }
  type ApiWebhookEventType =
    | "checkout.created"
    | "checkout.updated"
    | "checkout.expired"
    | "customer.created"
    | "customer.updated"
    | "customer.deleted"
    | "customer.state_changed"
    | "customer_seat.assigned"
    | "customer_seat.claimed"
    | "customer_seat.revoked"
    | "member.created"
    | "member.updated"
    | "member.deleted"
    | "order.created"
    | "order.updated"
    | "order.paid"
    | "order.refunded"
    | "subscription.created"
    | "subscription.updated"
    | "subscription.active"
    | "subscription.canceled"
    | "subscription.uncanceled"
    | "subscription.cycled"
    | "subscription.revoked"
    | "subscription.past_due"
    | "subscription.paused"
    | "subscription.resumed"
    | "subscription.migrated"
    | "refund.created"
    | "refund.updated"
    | "dispute.created"
    | "dispute.updated"
    | "product.created"
    | "product.updated"
    | "discount.created"
    | "discount.updated"
    | "discount.deleted"
    | "benefit.created"
    | "benefit.updated"
    | "benefit_grant.created"
    | "benefit_grant.cycled"
    | "benefit_grant.updated"
    | "benefit_grant.revoked"
    | "organization.updated"
  type ApiWebhookFormat = "raw" | "discord" | "slack" | "mcp"
  type BenefitName = NameOf<"benefit">
  export interface Billing {
    access: BenefitName[]
    subscriptions: Array<{
      id: string
      product: ProductName | null
      status: "active" | "trialing"
      quantity: number | null
      amount: number
      currency: string
      interval: PolarInterval
      intervalCount: number | null
      renewsAt: string | null
      endsAt: string | null
      trialEndsAt: string | null
    }>
    meters: Partial<
      Record<
        MeterName,
        {
          used: number
          included: number
          balance: number
        }
      >
    >
    activating: ProductName[]
  }
  export type CancelFailure = {
    reason: "none" | "several" | "busy"
  }
  export type CancelReason =
    | "customer_service"
    | "low_quality"
    | "missing_features"
    | "switched_service"
    | "too_complex"
    | "too_expensive"
    | "unused"
    | "other"
  export type CheckoutFailure =
    | QuantityProblem
    | {
        reason: "subscribed" | "unpaid"
        product: ProductName
      }
    | {
        reason: "elsewhere" | "owned" | "busy" | "discount"
      }
    | {
        reason: "email"
        problem: "missing" | "unverified" | "refused" | "taken"
      }
  export interface CheckoutOptions {
    to?: string
    back?: string
    trial?: false
    discount?: string
    metadata?: Record<string, string | number | boolean>
    additional?: boolean | "elsewhere"
    guest?: boolean
    seat?: false
    quantity?: number
  }
  export interface ClaimOptions {
    verifiedEmail: string
    adopt?: (externalId: string) => boolean | Promise<boolean>
  }
  export type ClaimResult = "claimed" | "none" | "taken"
  type DisputeStatus = "early_warning" | "prevented" | "needs_response" | "under_review" | "won" | "lost"
  interface HamurPolar {}
  type MeterName = NameOf<"meter">
  type NameOf<K extends string> = HamurPolar extends Record<K, infer Name extends string> ? Name : string
  export interface Order {
    id: string
    number: string | null
    product: ProductName
    title: string
    status: (typeof statuses)[number]
    reason: string
    amount: number
    tax: number
    currency: string
    refunded: number
    dispute: DisputeStatus | null
    refundable: number
    quantity: number | null
    subscription: string | null
    createdAt: string
    invoice: string | null
  }
  type Paths = {
    [M in keyof PolarApi]: keyof PolarApi[M]
  }[keyof PolarApi]
  export type PauseFailure = {
    reason: CancelFailure["reason"] | "cancelled" | "trial" | "paused" | "until"
  }
  export interface PlanFailure {
    reason: "none" | "unpaid" | "several" | "cancelled" | "busy" | "payment" | "quantity"
  }
  interface PolarApi {
    DELETE: {
      "/v1/benefit-grants/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiBenefitGrant
      }
      "/v1/benefits/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: undefined
      }
      "/v1/checkout-links/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: undefined
      }
      "/v1/custom-fields/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: undefined
      }
      "/v1/customer-seats/{seat_id}": {
        args: [
          options: {
            params: {
              seat_id: string
            }
          },
        ]
        result: ApiCustomerSeat
      }
      "/v1/customers/external/{external_id}": {
        args: [
          options: {
            params: {
              external_id: string
            }
            query?: {
              anonymize?: boolean
            }
          },
        ]
        result: undefined
      }
      "/v1/customers/external/{external_id}/members/{member_external_id}": {
        args: [
          options: {
            params: {
              external_id: string
              member_external_id: string
            }
          },
        ]
        result: undefined
      }
      "/v1/customers/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            query?: {
              anonymize?: boolean
            }
          },
        ]
        result: undefined
      }
      "/v1/customers/{id}/members/{member_id}": {
        args: [
          options: {
            params: {
              id: string
              member_id: string
            }
          },
        ]
        result: undefined
      }
      "/v1/discounts/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: undefined
      }
      "/v1/files/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: undefined
      }
      "/v1/organizations/{id}/domains/{domain_id}": {
        args: [
          options: {
            params: {
              domain_id: string
              id: string
            }
          },
        ]
        result: undefined
      }
      "/v1/organizations/{id}/embed-hosts": {
        args: [
          options: {
            params: {
              id: string
            }
            query: {
              host: string
            }
          },
        ]
        result: ApiOrganizationEmbedHosts
      }
      "/v1/products/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: undefined
      }
      "/v1/subscriptions/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiSubscription
      }
      "/v1/webhooks/endpoints/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: undefined
      }
    }
    GET: {
      "/v1/benefit-grants/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              customer_id?: string | string[] | null
              external_customer_id?: string | string[] | null
              benefit_id?: string | string[] | null
              external_benefit_id?: string | string[] | null
              member_id?: string | string[] | null
              external_member_id?: string | string[] | null
              is_granted?: boolean | null
              page?: number
              limit?: number
              sorting?: ApiBenefitGrantSortProperty[] | null
            }
          },
        ]
        result: ApiListResource_BenefitGrant_
      }
      "/v1/benefits/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              type?: ApiBenefitType | ApiBenefitType[] | null
              id?: string | string[] | null
              external_id?: string | string[] | null
              exclude_id?: string | string[] | null
              catalog_id?: string | string[] | null
              catalog_status?: ApiCatalogStatus | ApiCatalogStatus[] | null
              query?: string | null
              page?: number
              limit?: number
              sorting?: ApiBenefitSortProperty[] | null
              metadata?: ApiMetadataQuery
            }
          },
        ]
        result: ApiListResource_Benefit_
      }
      "/v1/benefits/external/{external_id}": {
        args: [
          options: {
            params: {
              external_id: string
            }
          },
        ]
        result: ApiBenefit
      }
      "/v1/benefits/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiBenefit
      }
      "/v1/benefits/{id}/files": {
        args: [
          options: {
            params: {
              id: string
            }
            query?: {
              page?: number
              limit?: number
            }
          },
        ]
        result: ApiListResource_BenefitDownloadableFile_
      }
      "/v1/benefits/{id}/grants": {
        args: [
          options: {
            params: {
              id: string
            }
            query?: {
              is_granted?: boolean | null
              customer_id?: string | string[] | null
              member_id?: string | string[] | null
              page?: number
              limit?: number
            }
          },
        ]
        result: ApiListResource_BenefitGrant_
      }
      "/v1/checkout-links/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              product_id?: string | string[] | null
              page?: number
              limit?: number
              sorting?: ApiCheckoutLinkSortProperty[] | null
            }
          },
        ]
        result: ApiListResource_CheckoutLink_
      }
      "/v1/checkout-links/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiCheckoutLink
      }
      "/v1/checkouts/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              product_id?: string | string[] | null
              external_product_id?: string | string[] | null
              customer_id?: string | string[] | null
              external_customer_id?: string | string[] | null
              status?: ApiCheckoutStatus | ApiCheckoutStatus[] | null
              query?: string | null
              created_after?: string | null
              created_before?: string | null
              page?: number
              limit?: number
              sorting?: ApiCheckoutSortProperty[] | null
            }
          },
        ]
        result: ApiListResource_Checkout_
      }
      "/v1/checkouts/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiCheckout
      }
      "/v1/custom-fields/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              query?: string | null
              type?: ApiCustomFieldType | ApiCustomFieldType[] | null
              catalog_id?: string | string[] | null
              catalog_status?: ApiCatalogStatus | ApiCatalogStatus[] | null
              page?: number
              limit?: number
              sorting?: ApiCustomFieldSortProperty[] | null
            }
          },
        ]
        result: ApiListResource_CustomField_
      }
      "/v1/custom-fields/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiCustomField
      }
      "/v1/customer-meters/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              customer_id?: string | string[] | null
              external_customer_id?: string | string[] | null
              meter_id?: string | string[] | null
              external_meter_id?: string | string[] | null
              page?: number
              limit?: number
              sorting?: ApiCustomerMeterSortProperty[] | null
            }
          },
        ]
        result: ApiListResource_CustomerMeter_
      }
      "/v1/customer-meters/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiCustomerMeter
      }
      "/v1/customer-seats": {
        args: [
          options?: {
            query?: {
              subscription_id?: string | null
              order_id?: string | null
            }
          },
        ]
        result: ApiSeatsList
      }
      "/v1/customers/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              email?: string | null
              query?: string | null
              active?: boolean | null
              page?: number
              limit?: number
              sorting?: ApiCustomerSortProperty[] | null
              metadata?: ApiMetadataQuery
            }
          },
        ]
        result: ApiListResource_Customer_
      }
      "/v1/customers/external/{external_id}": {
        args: [
          options: {
            params: {
              external_id: string
            }
          },
        ]
        result: ApiCustomer
      }
      "/v1/customers/external/{external_id}/members": {
        args: [
          options: {
            params: {
              external_id: string
            }
            query?: {
              role?: ApiMemberRole | null
              page?: number
              limit?: number
              sorting?: ApiMemberSortProperty[] | null
            }
          },
        ]
        result: ApiListResource_Member_
      }
      "/v1/customers/external/{external_id}/members/{member_external_id}": {
        args: [
          options: {
            params: {
              external_id: string
              member_external_id: string
            }
          },
        ]
        result: ApiMember
      }
      "/v1/customers/external/{external_id}/payment-methods": {
        args: [
          options: {
            params: {
              external_id: string
            }
            query?: {
              page?: number
              limit?: number
            }
          },
        ]
        result: ApiListResource_PaymentMethod_
      }
      "/v1/customers/external/{external_id}/state": {
        args: [
          options: {
            params: {
              external_id: string
            }
          },
        ]
        result: ApiCustomerState
      }
      "/v1/customers/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiCustomer
      }
      "/v1/customers/{id}/members": {
        args: [
          options: {
            params: {
              id: string
            }
            query?: {
              role?: ApiMemberRole | null
              page?: number
              limit?: number
              sorting?: ApiMemberSortProperty[] | null
            }
          },
        ]
        result: ApiListResource_Member_
      }
      "/v1/customers/{id}/members/{member_id}": {
        args: [
          options: {
            params: {
              id: string
              member_id: string
            }
          },
        ]
        result: ApiMember
      }
      "/v1/customers/{id}/payment-methods": {
        args: [
          options: {
            params: {
              id: string
            }
            query?: {
              page?: number
              limit?: number
            }
          },
        ]
        result: ApiListResource_PaymentMethod_
      }
      "/v1/customers/{id}/state": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiCustomerState
      }
      "/v1/discounts/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              query?: string | null
              page?: number
              limit?: number
              sorting?: ApiDiscountSortProperty[] | null
            }
          },
        ]
        result: ApiListResource_Discount_
      }
      "/v1/discounts/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiDiscount
      }
      "/v1/disputes/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              order_id?: string | string[] | null
              status?: ApiDisputeStatus | ApiDisputeStatus[] | null
              page?: number
              limit?: number
              sorting?: ApiDisputeSortProperty[] | null
            }
          },
        ]
        result: ApiListResource_Dispute_
      }
      "/v1/disputes/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiDispute
      }
      "/v1/event-types/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              customer_id?: string | string[] | null
              external_customer_id?: string | string[] | null
              query?: string | null
              root_events?: boolean
              parent_id?: string | null
              source?: ApiEventSource | null
              page?: number
              limit?: number
              sorting?: ApiEventTypesSortProperty[] | null
            }
          },
        ]
        result: ApiListResource_EventTypeWithStats_
      }
      "/v1/events/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              query?: string | null
              filter?: string | null
              start_timestamp?: string | null
              end_timestamp?: string | null
              customer_id?: string | string[] | null
              external_customer_id?: string | string[] | null
              meter_id?: string | null
              name?: string | string[] | null
              source?: ApiEventSource | ApiEventSource[] | null
              parent_id?: string | null
              depth?: number | null
              page?: number
              limit?: number
              sorting?: ApiEventSortProperty[] | null
              metadata?: ApiMetadataQuery
            }
          },
        ]
        result: ApiListResource_Event_ | ApiListResourceWithCursorPagination_Event_
      }
      "/v1/events/names": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              customer_id?: string | string[] | null
              external_customer_id?: string | string[] | null
              source?: ApiEventSource | ApiEventSource[] | null
              query?: string | null
              page?: number
              limit?: number
              sorting?: ApiEventNamesSortProperty[] | null
            }
          },
        ]
        result: ApiListResource_EventName_
      }
      "/v1/events/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiEvent
      }
      "/v1/files/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              ids?: string | string[] | null
              page?: number
              limit?: number
            }
          },
        ]
        result: ApiListResource_FileRead_
      }
      "/v1/license-keys/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              benefit_id?: string | string[] | null
              status?: ApiLicenseKeyStatus | ApiLicenseKeyStatus[] | null
              page?: number
              limit?: number
            }
          },
        ]
        result: ApiListResource_LicenseKeyRead_
      }
      "/v1/license-keys/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiLicenseKeyWithActivations
      }
      "/v1/license-keys/{id}/activations/{activation_id}": {
        args: [
          options: {
            params: {
              id: string
              activation_id: string
            }
          },
        ]
        result: ApiLicenseKeyActivationRead
      }
      "/v1/meters/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              external_id?: string | string[] | null
              catalog_id?: string | string[] | null
              catalog_status?: ApiCatalogStatus | ApiCatalogStatus[] | null
              query?: string | null
              is_archived?: boolean | null
              page?: number
              limit?: number
              sorting?: ApiMeterSortProperty[] | null
              metadata?: ApiMetadataQuery
            }
          },
        ]
        result: ApiListResource_Meter_
      }
      "/v1/meters/external/{external_id}": {
        args: [
          options: {
            params: {
              external_id: string
            }
          },
        ]
        result: ApiMeter
      }
      "/v1/meters/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiMeter
      }
      "/v1/meters/{id}/quantities": {
        args: [
          options: {
            params: {
              id: string
            }
            query: {
              start_timestamp: string
              end_timestamp: string
              interval: ApiTimeInterval
              timezone?:
                | "Africa/Abidjan"
                | "Africa/Accra"
                | "Africa/Addis_Ababa"
                | "Africa/Algiers"
                | "Africa/Asmara"
                | "Africa/Asmera"
                | "Africa/Bamako"
                | "Africa/Bangui"
                | "Africa/Banjul"
                | "Africa/Bissau"
                | "Africa/Blantyre"
                | "Africa/Brazzaville"
                | "Africa/Bujumbura"
                | "Africa/Cairo"
                | "Africa/Casablanca"
                | "Africa/Ceuta"
                | "Africa/Conakry"
                | "Africa/Dakar"
                | "Africa/Dar_es_Salaam"
                | "Africa/Djibouti"
                | "Africa/Douala"
                | "Africa/El_Aaiun"
                | "Africa/Freetown"
                | "Africa/Gaborone"
                | "Africa/Harare"
                | "Africa/Johannesburg"
                | "Africa/Juba"
                | "Africa/Kampala"
                | "Africa/Khartoum"
                | "Africa/Kigali"
                | "Africa/Kinshasa"
                | "Africa/Lagos"
                | "Africa/Libreville"
                | "Africa/Lome"
                | "Africa/Luanda"
                | "Africa/Lubumbashi"
                | "Africa/Lusaka"
                | "Africa/Malabo"
                | "Africa/Maputo"
                | "Africa/Maseru"
                | "Africa/Mbabane"
                | "Africa/Mogadishu"
                | "Africa/Monrovia"
                | "Africa/Nairobi"
                | "Africa/Ndjamena"
                | "Africa/Niamey"
                | "Africa/Nouakchott"
                | "Africa/Ouagadougou"
                | "Africa/Porto-Novo"
                | "Africa/Sao_Tome"
                | "Africa/Timbuktu"
                | "Africa/Tripoli"
                | "Africa/Tunis"
                | "Africa/Windhoek"
                | "America/Adak"
                | "America/Anchorage"
                | "America/Anguilla"
                | "America/Antigua"
                | "America/Araguaina"
                | "America/Argentina/Buenos_Aires"
                | "America/Argentina/Catamarca"
                | "America/Argentina/ComodRivadavia"
                | "America/Argentina/Cordoba"
                | "America/Argentina/Jujuy"
                | "America/Argentina/La_Rioja"
                | "America/Argentina/Mendoza"
                | "America/Argentina/Rio_Gallegos"
                | "America/Argentina/Salta"
                | "America/Argentina/San_Juan"
                | "America/Argentina/San_Luis"
                | "America/Argentina/Tucuman"
                | "America/Argentina/Ushuaia"
                | "America/Aruba"
                | "America/Asuncion"
                | "America/Atikokan"
                | "America/Atka"
                | "America/Bahia"
                | "America/Bahia_Banderas"
                | "America/Barbados"
                | "America/Belem"
                | "America/Belize"
                | "America/Blanc-Sablon"
                | "America/Boa_Vista"
                | "America/Bogota"
                | "America/Boise"
                | "America/Buenos_Aires"
                | "America/Cambridge_Bay"
                | "America/Campo_Grande"
                | "America/Cancun"
                | "America/Caracas"
                | "America/Catamarca"
                | "America/Cayenne"
                | "America/Cayman"
                | "America/Chicago"
                | "America/Chihuahua"
                | "America/Ciudad_Juarez"
                | "America/Coral_Harbour"
                | "America/Cordoba"
                | "America/Costa_Rica"
                | "America/Coyhaique"
                | "America/Creston"
                | "America/Cuiaba"
                | "America/Curacao"
                | "America/Danmarkshavn"
                | "America/Dawson"
                | "America/Dawson_Creek"
                | "America/Denver"
                | "America/Detroit"
                | "America/Dominica"
                | "America/Edmonton"
                | "America/Eirunepe"
                | "America/El_Salvador"
                | "America/Ensenada"
                | "America/Fort_Nelson"
                | "America/Fort_Wayne"
                | "America/Fortaleza"
                | "America/Glace_Bay"
                | "America/Godthab"
                | "America/Goose_Bay"
                | "America/Grand_Turk"
                | "America/Grenada"
                | "America/Guadeloupe"
                | "America/Guatemala"
                | "America/Guayaquil"
                | "America/Guyana"
                | "America/Halifax"
                | "America/Havana"
                | "America/Hermosillo"
                | "America/Indiana/Indianapolis"
                | "America/Indiana/Knox"
                | "America/Indiana/Marengo"
                | "America/Indiana/Petersburg"
                | "America/Indiana/Tell_City"
                | "America/Indiana/Vevay"
                | "America/Indiana/Vincennes"
                | "America/Indiana/Winamac"
                | "America/Indianapolis"
                | "America/Inuvik"
                | "America/Iqaluit"
                | "America/Jamaica"
                | "America/Jujuy"
                | "America/Juneau"
                | "America/Kentucky/Louisville"
                | "America/Kentucky/Monticello"
                | "America/Knox_IN"
                | "America/Kralendijk"
                | "America/La_Paz"
                | "America/Lima"
                | "America/Los_Angeles"
                | "America/Louisville"
                | "America/Lower_Princes"
                | "America/Maceio"
                | "America/Managua"
                | "America/Manaus"
                | "America/Marigot"
                | "America/Martinique"
                | "America/Matamoros"
                | "America/Mazatlan"
                | "America/Mendoza"
                | "America/Menominee"
                | "America/Merida"
                | "America/Metlakatla"
                | "America/Mexico_City"
                | "America/Miquelon"
                | "America/Moncton"
                | "America/Monterrey"
                | "America/Montevideo"
                | "America/Montreal"
                | "America/Montserrat"
                | "America/Nassau"
                | "America/New_York"
                | "America/Nipigon"
                | "America/Nome"
                | "America/Noronha"
                | "America/North_Dakota/Beulah"
                | "America/North_Dakota/Center"
                | "America/North_Dakota/New_Salem"
                | "America/Nuuk"
                | "America/Ojinaga"
                | "America/Panama"
                | "America/Pangnirtung"
                | "America/Paramaribo"
                | "America/Phoenix"
                | "America/Port-au-Prince"
                | "America/Port_of_Spain"
                | "America/Porto_Acre"
                | "America/Porto_Velho"
                | "America/Puerto_Rico"
                | "America/Punta_Arenas"
                | "America/Rainy_River"
                | "America/Rankin_Inlet"
                | "America/Recife"
                | "America/Regina"
                | "America/Resolute"
                | "America/Rio_Branco"
                | "America/Rosario"
                | "America/Santa_Isabel"
                | "America/Santarem"
                | "America/Santiago"
                | "America/Santo_Domingo"
                | "America/Sao_Paulo"
                | "America/Scoresbysund"
                | "America/Shiprock"
                | "America/Sitka"
                | "America/St_Barthelemy"
                | "America/St_Johns"
                | "America/St_Kitts"
                | "America/St_Lucia"
                | "America/St_Thomas"
                | "America/St_Vincent"
                | "America/Swift_Current"
                | "America/Tegucigalpa"
                | "America/Thule"
                | "America/Thunder_Bay"
                | "America/Tijuana"
                | "America/Toronto"
                | "America/Tortola"
                | "America/Vancouver"
                | "America/Virgin"
                | "America/Whitehorse"
                | "America/Winnipeg"
                | "America/Yakutat"
                | "America/Yellowknife"
                | "Antarctica/Casey"
                | "Antarctica/Davis"
                | "Antarctica/DumontDUrville"
                | "Antarctica/Macquarie"
                | "Antarctica/Mawson"
                | "Antarctica/McMurdo"
                | "Antarctica/Palmer"
                | "Antarctica/Rothera"
                | "Antarctica/South_Pole"
                | "Antarctica/Syowa"
                | "Antarctica/Troll"
                | "Antarctica/Vostok"
                | "Arctic/Longyearbyen"
                | "Asia/Aden"
                | "Asia/Almaty"
                | "Asia/Amman"
                | "Asia/Anadyr"
                | "Asia/Aqtau"
                | "Asia/Aqtobe"
                | "Asia/Ashgabat"
                | "Asia/Ashkhabad"
                | "Asia/Atyrau"
                | "Asia/Baghdad"
                | "Asia/Bahrain"
                | "Asia/Baku"
                | "Asia/Bangkok"
                | "Asia/Barnaul"
                | "Asia/Beirut"
                | "Asia/Bishkek"
                | "Asia/Brunei"
                | "Asia/Calcutta"
                | "Asia/Chita"
                | "Asia/Choibalsan"
                | "Asia/Chongqing"
                | "Asia/Chungking"
                | "Asia/Colombo"
                | "Asia/Dacca"
                | "Asia/Damascus"
                | "Asia/Dhaka"
                | "Asia/Dili"
                | "Asia/Dubai"
                | "Asia/Dushanbe"
                | "Asia/Famagusta"
                | "Asia/Gaza"
                | "Asia/Harbin"
                | "Asia/Hebron"
                | "Asia/Ho_Chi_Minh"
                | "Asia/Hong_Kong"
                | "Asia/Hovd"
                | "Asia/Irkutsk"
                | "Asia/Istanbul"
                | "Asia/Jakarta"
                | "Asia/Jayapura"
                | "Asia/Jerusalem"
                | "Asia/Kabul"
                | "Asia/Kamchatka"
                | "Asia/Karachi"
                | "Asia/Kashgar"
                | "Asia/Kathmandu"
                | "Asia/Katmandu"
                | "Asia/Khandyga"
                | "Asia/Kolkata"
                | "Asia/Krasnoyarsk"
                | "Asia/Kuala_Lumpur"
                | "Asia/Kuching"
                | "Asia/Kuwait"
                | "Asia/Macao"
                | "Asia/Macau"
                | "Asia/Magadan"
                | "Asia/Makassar"
                | "Asia/Manila"
                | "Asia/Muscat"
                | "Asia/Nicosia"
                | "Asia/Novokuznetsk"
                | "Asia/Novosibirsk"
                | "Asia/Omsk"
                | "Asia/Oral"
                | "Asia/Phnom_Penh"
                | "Asia/Pontianak"
                | "Asia/Pyongyang"
                | "Asia/Qatar"
                | "Asia/Qostanay"
                | "Asia/Qyzylorda"
                | "Asia/Rangoon"
                | "Asia/Riyadh"
                | "Asia/Saigon"
                | "Asia/Sakhalin"
                | "Asia/Samarkand"
                | "Asia/Seoul"
                | "Asia/Shanghai"
                | "Asia/Singapore"
                | "Asia/Srednekolymsk"
                | "Asia/Taipei"
                | "Asia/Tashkent"
                | "Asia/Tbilisi"
                | "Asia/Tehran"
                | "Asia/Tel_Aviv"
                | "Asia/Thimbu"
                | "Asia/Thimphu"
                | "Asia/Tokyo"
                | "Asia/Tomsk"
                | "Asia/Ujung_Pandang"
                | "Asia/Ulaanbaatar"
                | "Asia/Ulan_Bator"
                | "Asia/Urumqi"
                | "Asia/Ust-Nera"
                | "Asia/Vientiane"
                | "Asia/Vladivostok"
                | "Asia/Yakutsk"
                | "Asia/Yangon"
                | "Asia/Yekaterinburg"
                | "Asia/Yerevan"
                | "Atlantic/Azores"
                | "Atlantic/Bermuda"
                | "Atlantic/Canary"
                | "Atlantic/Cape_Verde"
                | "Atlantic/Faeroe"
                | "Atlantic/Faroe"
                | "Atlantic/Jan_Mayen"
                | "Atlantic/Madeira"
                | "Atlantic/Reykjavik"
                | "Atlantic/South_Georgia"
                | "Atlantic/St_Helena"
                | "Atlantic/Stanley"
                | "Australia/ACT"
                | "Australia/Adelaide"
                | "Australia/Brisbane"
                | "Australia/Broken_Hill"
                | "Australia/Canberra"
                | "Australia/Currie"
                | "Australia/Darwin"
                | "Australia/Eucla"
                | "Australia/Hobart"
                | "Australia/LHI"
                | "Australia/Lindeman"
                | "Australia/Lord_Howe"
                | "Australia/Melbourne"
                | "Australia/NSW"
                | "Australia/North"
                | "Australia/Perth"
                | "Australia/Queensland"
                | "Australia/South"
                | "Australia/Sydney"
                | "Australia/Tasmania"
                | "Australia/Victoria"
                | "Australia/West"
                | "Australia/Yancowinna"
                | "Brazil/Acre"
                | "Brazil/DeNoronha"
                | "Brazil/East"
                | "Brazil/West"
                | "CET"
                | "CST6CDT"
                | "Canada/Atlantic"
                | "Canada/Central"
                | "Canada/Eastern"
                | "Canada/Mountain"
                | "Canada/Newfoundland"
                | "Canada/Pacific"
                | "Canada/Saskatchewan"
                | "Canada/Yukon"
                | "Chile/Continental"
                | "Chile/EasterIsland"
                | "Cuba"
                | "EET"
                | "EST"
                | "EST5EDT"
                | "Egypt"
                | "Eire"
                | "Etc/GMT"
                | "Etc/GMT+0"
                | "Etc/GMT+1"
                | "Etc/GMT+10"
                | "Etc/GMT+11"
                | "Etc/GMT+12"
                | "Etc/GMT+2"
                | "Etc/GMT+3"
                | "Etc/GMT+4"
                | "Etc/GMT+5"
                | "Etc/GMT+6"
                | "Etc/GMT+7"
                | "Etc/GMT+8"
                | "Etc/GMT+9"
                | "Etc/GMT-0"
                | "Etc/GMT-1"
                | "Etc/GMT-10"
                | "Etc/GMT-11"
                | "Etc/GMT-12"
                | "Etc/GMT-13"
                | "Etc/GMT-14"
                | "Etc/GMT-2"
                | "Etc/GMT-3"
                | "Etc/GMT-4"
                | "Etc/GMT-5"
                | "Etc/GMT-6"
                | "Etc/GMT-7"
                | "Etc/GMT-8"
                | "Etc/GMT-9"
                | "Etc/GMT0"
                | "Etc/Greenwich"
                | "Etc/UCT"
                | "Etc/UTC"
                | "Etc/Universal"
                | "Etc/Zulu"
                | "Europe/Amsterdam"
                | "Europe/Andorra"
                | "Europe/Astrakhan"
                | "Europe/Athens"
                | "Europe/Belfast"
                | "Europe/Belgrade"
                | "Europe/Berlin"
                | "Europe/Bratislava"
                | "Europe/Brussels"
                | "Europe/Bucharest"
                | "Europe/Budapest"
                | "Europe/Busingen"
                | "Europe/Chisinau"
                | "Europe/Copenhagen"
                | "Europe/Dublin"
                | "Europe/Gibraltar"
                | "Europe/Guernsey"
                | "Europe/Helsinki"
                | "Europe/Isle_of_Man"
                | "Europe/Istanbul"
                | "Europe/Jersey"
                | "Europe/Kaliningrad"
                | "Europe/Kiev"
                | "Europe/Kirov"
                | "Europe/Kyiv"
                | "Europe/Lisbon"
                | "Europe/Ljubljana"
                | "Europe/London"
                | "Europe/Luxembourg"
                | "Europe/Madrid"
                | "Europe/Malta"
                | "Europe/Mariehamn"
                | "Europe/Minsk"
                | "Europe/Monaco"
                | "Europe/Moscow"
                | "Europe/Nicosia"
                | "Europe/Oslo"
                | "Europe/Paris"
                | "Europe/Podgorica"
                | "Europe/Prague"
                | "Europe/Riga"
                | "Europe/Rome"
                | "Europe/Samara"
                | "Europe/San_Marino"
                | "Europe/Sarajevo"
                | "Europe/Saratov"
                | "Europe/Simferopol"
                | "Europe/Skopje"
                | "Europe/Sofia"
                | "Europe/Stockholm"
                | "Europe/Tallinn"
                | "Europe/Tirane"
                | "Europe/Tiraspol"
                | "Europe/Ulyanovsk"
                | "Europe/Uzhgorod"
                | "Europe/Vaduz"
                | "Europe/Vatican"
                | "Europe/Vienna"
                | "Europe/Vilnius"
                | "Europe/Volgograd"
                | "Europe/Warsaw"
                | "Europe/Zagreb"
                | "Europe/Zaporozhye"
                | "Europe/Zurich"
                | "Factory"
                | "GB"
                | "GB-Eire"
                | "GMT"
                | "GMT+0"
                | "GMT-0"
                | "GMT0"
                | "Greenwich"
                | "HST"
                | "Hongkong"
                | "Iceland"
                | "Indian/Antananarivo"
                | "Indian/Chagos"
                | "Indian/Christmas"
                | "Indian/Cocos"
                | "Indian/Comoro"
                | "Indian/Kerguelen"
                | "Indian/Mahe"
                | "Indian/Maldives"
                | "Indian/Mauritius"
                | "Indian/Mayotte"
                | "Indian/Reunion"
                | "Iran"
                | "Israel"
                | "Jamaica"
                | "Japan"
                | "Kwajalein"
                | "Libya"
                | "MET"
                | "MST"
                | "MST7MDT"
                | "Mexico/BajaNorte"
                | "Mexico/BajaSur"
                | "Mexico/General"
                | "NZ"
                | "NZ-CHAT"
                | "Navajo"
                | "PRC"
                | "PST8PDT"
                | "Pacific/Apia"
                | "Pacific/Auckland"
                | "Pacific/Bougainville"
                | "Pacific/Chatham"
                | "Pacific/Chuuk"
                | "Pacific/Easter"
                | "Pacific/Efate"
                | "Pacific/Enderbury"
                | "Pacific/Fakaofo"
                | "Pacific/Fiji"
                | "Pacific/Funafuti"
                | "Pacific/Galapagos"
                | "Pacific/Gambier"
                | "Pacific/Guadalcanal"
                | "Pacific/Guam"
                | "Pacific/Honolulu"
                | "Pacific/Johnston"
                | "Pacific/Kanton"
                | "Pacific/Kiritimati"
                | "Pacific/Kosrae"
                | "Pacific/Kwajalein"
                | "Pacific/Majuro"
                | "Pacific/Marquesas"
                | "Pacific/Midway"
                | "Pacific/Nauru"
                | "Pacific/Niue"
                | "Pacific/Norfolk"
                | "Pacific/Noumea"
                | "Pacific/Pago_Pago"
                | "Pacific/Palau"
                | "Pacific/Pitcairn"
                | "Pacific/Pohnpei"
                | "Pacific/Ponape"
                | "Pacific/Port_Moresby"
                | "Pacific/Rarotonga"
                | "Pacific/Saipan"
                | "Pacific/Samoa"
                | "Pacific/Tahiti"
                | "Pacific/Tarawa"
                | "Pacific/Tongatapu"
                | "Pacific/Truk"
                | "Pacific/Wake"
                | "Pacific/Wallis"
                | "Pacific/Yap"
                | "Poland"
                | "Portugal"
                | "ROC"
                | "ROK"
                | "Singapore"
                | "Turkey"
                | "UCT"
                | "US/Alaska"
                | "US/Aleutian"
                | "US/Arizona"
                | "US/Central"
                | "US/East-Indiana"
                | "US/Eastern"
                | "US/Hawaii"
                | "US/Indiana-Starke"
                | "US/Michigan"
                | "US/Mountain"
                | "US/Pacific"
                | "US/Samoa"
                | "UTC"
                | "Universal"
                | "W-SU"
                | "WET"
                | "Zulu"
              customer_id?: string | string[] | null
              external_customer_id?: string | string[] | null
              customer_aggregation_function?: ApiAggregationFunction | null
              metadata?: ApiMetadataQuery
            }
          },
        ]
        result: ApiMeterQuantities
      }
      "/v1/metrics/": {
        args: [
          options: {
            query: {
              start_date: string
              end_date: string
              timezone?:
                | "Africa/Abidjan"
                | "Africa/Accra"
                | "Africa/Addis_Ababa"
                | "Africa/Algiers"
                | "Africa/Asmara"
                | "Africa/Asmera"
                | "Africa/Bamako"
                | "Africa/Bangui"
                | "Africa/Banjul"
                | "Africa/Bissau"
                | "Africa/Blantyre"
                | "Africa/Brazzaville"
                | "Africa/Bujumbura"
                | "Africa/Cairo"
                | "Africa/Casablanca"
                | "Africa/Ceuta"
                | "Africa/Conakry"
                | "Africa/Dakar"
                | "Africa/Dar_es_Salaam"
                | "Africa/Djibouti"
                | "Africa/Douala"
                | "Africa/El_Aaiun"
                | "Africa/Freetown"
                | "Africa/Gaborone"
                | "Africa/Harare"
                | "Africa/Johannesburg"
                | "Africa/Juba"
                | "Africa/Kampala"
                | "Africa/Khartoum"
                | "Africa/Kigali"
                | "Africa/Kinshasa"
                | "Africa/Lagos"
                | "Africa/Libreville"
                | "Africa/Lome"
                | "Africa/Luanda"
                | "Africa/Lubumbashi"
                | "Africa/Lusaka"
                | "Africa/Malabo"
                | "Africa/Maputo"
                | "Africa/Maseru"
                | "Africa/Mbabane"
                | "Africa/Mogadishu"
                | "Africa/Monrovia"
                | "Africa/Nairobi"
                | "Africa/Ndjamena"
                | "Africa/Niamey"
                | "Africa/Nouakchott"
                | "Africa/Ouagadougou"
                | "Africa/Porto-Novo"
                | "Africa/Sao_Tome"
                | "Africa/Timbuktu"
                | "Africa/Tripoli"
                | "Africa/Tunis"
                | "Africa/Windhoek"
                | "America/Adak"
                | "America/Anchorage"
                | "America/Anguilla"
                | "America/Antigua"
                | "America/Araguaina"
                | "America/Argentina/Buenos_Aires"
                | "America/Argentina/Catamarca"
                | "America/Argentina/ComodRivadavia"
                | "America/Argentina/Cordoba"
                | "America/Argentina/Jujuy"
                | "America/Argentina/La_Rioja"
                | "America/Argentina/Mendoza"
                | "America/Argentina/Rio_Gallegos"
                | "America/Argentina/Salta"
                | "America/Argentina/San_Juan"
                | "America/Argentina/San_Luis"
                | "America/Argentina/Tucuman"
                | "America/Argentina/Ushuaia"
                | "America/Aruba"
                | "America/Asuncion"
                | "America/Atikokan"
                | "America/Atka"
                | "America/Bahia"
                | "America/Bahia_Banderas"
                | "America/Barbados"
                | "America/Belem"
                | "America/Belize"
                | "America/Blanc-Sablon"
                | "America/Boa_Vista"
                | "America/Bogota"
                | "America/Boise"
                | "America/Buenos_Aires"
                | "America/Cambridge_Bay"
                | "America/Campo_Grande"
                | "America/Cancun"
                | "America/Caracas"
                | "America/Catamarca"
                | "America/Cayenne"
                | "America/Cayman"
                | "America/Chicago"
                | "America/Chihuahua"
                | "America/Ciudad_Juarez"
                | "America/Coral_Harbour"
                | "America/Cordoba"
                | "America/Costa_Rica"
                | "America/Coyhaique"
                | "America/Creston"
                | "America/Cuiaba"
                | "America/Curacao"
                | "America/Danmarkshavn"
                | "America/Dawson"
                | "America/Dawson_Creek"
                | "America/Denver"
                | "America/Detroit"
                | "America/Dominica"
                | "America/Edmonton"
                | "America/Eirunepe"
                | "America/El_Salvador"
                | "America/Ensenada"
                | "America/Fort_Nelson"
                | "America/Fort_Wayne"
                | "America/Fortaleza"
                | "America/Glace_Bay"
                | "America/Godthab"
                | "America/Goose_Bay"
                | "America/Grand_Turk"
                | "America/Grenada"
                | "America/Guadeloupe"
                | "America/Guatemala"
                | "America/Guayaquil"
                | "America/Guyana"
                | "America/Halifax"
                | "America/Havana"
                | "America/Hermosillo"
                | "America/Indiana/Indianapolis"
                | "America/Indiana/Knox"
                | "America/Indiana/Marengo"
                | "America/Indiana/Petersburg"
                | "America/Indiana/Tell_City"
                | "America/Indiana/Vevay"
                | "America/Indiana/Vincennes"
                | "America/Indiana/Winamac"
                | "America/Indianapolis"
                | "America/Inuvik"
                | "America/Iqaluit"
                | "America/Jamaica"
                | "America/Jujuy"
                | "America/Juneau"
                | "America/Kentucky/Louisville"
                | "America/Kentucky/Monticello"
                | "America/Knox_IN"
                | "America/Kralendijk"
                | "America/La_Paz"
                | "America/Lima"
                | "America/Los_Angeles"
                | "America/Louisville"
                | "America/Lower_Princes"
                | "America/Maceio"
                | "America/Managua"
                | "America/Manaus"
                | "America/Marigot"
                | "America/Martinique"
                | "America/Matamoros"
                | "America/Mazatlan"
                | "America/Mendoza"
                | "America/Menominee"
                | "America/Merida"
                | "America/Metlakatla"
                | "America/Mexico_City"
                | "America/Miquelon"
                | "America/Moncton"
                | "America/Monterrey"
                | "America/Montevideo"
                | "America/Montreal"
                | "America/Montserrat"
                | "America/Nassau"
                | "America/New_York"
                | "America/Nipigon"
                | "America/Nome"
                | "America/Noronha"
                | "America/North_Dakota/Beulah"
                | "America/North_Dakota/Center"
                | "America/North_Dakota/New_Salem"
                | "America/Nuuk"
                | "America/Ojinaga"
                | "America/Panama"
                | "America/Pangnirtung"
                | "America/Paramaribo"
                | "America/Phoenix"
                | "America/Port-au-Prince"
                | "America/Port_of_Spain"
                | "America/Porto_Acre"
                | "America/Porto_Velho"
                | "America/Puerto_Rico"
                | "America/Punta_Arenas"
                | "America/Rainy_River"
                | "America/Rankin_Inlet"
                | "America/Recife"
                | "America/Regina"
                | "America/Resolute"
                | "America/Rio_Branco"
                | "America/Rosario"
                | "America/Santa_Isabel"
                | "America/Santarem"
                | "America/Santiago"
                | "America/Santo_Domingo"
                | "America/Sao_Paulo"
                | "America/Scoresbysund"
                | "America/Shiprock"
                | "America/Sitka"
                | "America/St_Barthelemy"
                | "America/St_Johns"
                | "America/St_Kitts"
                | "America/St_Lucia"
                | "America/St_Thomas"
                | "America/St_Vincent"
                | "America/Swift_Current"
                | "America/Tegucigalpa"
                | "America/Thule"
                | "America/Thunder_Bay"
                | "America/Tijuana"
                | "America/Toronto"
                | "America/Tortola"
                | "America/Vancouver"
                | "America/Virgin"
                | "America/Whitehorse"
                | "America/Winnipeg"
                | "America/Yakutat"
                | "America/Yellowknife"
                | "Antarctica/Casey"
                | "Antarctica/Davis"
                | "Antarctica/DumontDUrville"
                | "Antarctica/Macquarie"
                | "Antarctica/Mawson"
                | "Antarctica/McMurdo"
                | "Antarctica/Palmer"
                | "Antarctica/Rothera"
                | "Antarctica/South_Pole"
                | "Antarctica/Syowa"
                | "Antarctica/Troll"
                | "Antarctica/Vostok"
                | "Arctic/Longyearbyen"
                | "Asia/Aden"
                | "Asia/Almaty"
                | "Asia/Amman"
                | "Asia/Anadyr"
                | "Asia/Aqtau"
                | "Asia/Aqtobe"
                | "Asia/Ashgabat"
                | "Asia/Ashkhabad"
                | "Asia/Atyrau"
                | "Asia/Baghdad"
                | "Asia/Bahrain"
                | "Asia/Baku"
                | "Asia/Bangkok"
                | "Asia/Barnaul"
                | "Asia/Beirut"
                | "Asia/Bishkek"
                | "Asia/Brunei"
                | "Asia/Calcutta"
                | "Asia/Chita"
                | "Asia/Choibalsan"
                | "Asia/Chongqing"
                | "Asia/Chungking"
                | "Asia/Colombo"
                | "Asia/Dacca"
                | "Asia/Damascus"
                | "Asia/Dhaka"
                | "Asia/Dili"
                | "Asia/Dubai"
                | "Asia/Dushanbe"
                | "Asia/Famagusta"
                | "Asia/Gaza"
                | "Asia/Harbin"
                | "Asia/Hebron"
                | "Asia/Ho_Chi_Minh"
                | "Asia/Hong_Kong"
                | "Asia/Hovd"
                | "Asia/Irkutsk"
                | "Asia/Istanbul"
                | "Asia/Jakarta"
                | "Asia/Jayapura"
                | "Asia/Jerusalem"
                | "Asia/Kabul"
                | "Asia/Kamchatka"
                | "Asia/Karachi"
                | "Asia/Kashgar"
                | "Asia/Kathmandu"
                | "Asia/Katmandu"
                | "Asia/Khandyga"
                | "Asia/Kolkata"
                | "Asia/Krasnoyarsk"
                | "Asia/Kuala_Lumpur"
                | "Asia/Kuching"
                | "Asia/Kuwait"
                | "Asia/Macao"
                | "Asia/Macau"
                | "Asia/Magadan"
                | "Asia/Makassar"
                | "Asia/Manila"
                | "Asia/Muscat"
                | "Asia/Nicosia"
                | "Asia/Novokuznetsk"
                | "Asia/Novosibirsk"
                | "Asia/Omsk"
                | "Asia/Oral"
                | "Asia/Phnom_Penh"
                | "Asia/Pontianak"
                | "Asia/Pyongyang"
                | "Asia/Qatar"
                | "Asia/Qostanay"
                | "Asia/Qyzylorda"
                | "Asia/Rangoon"
                | "Asia/Riyadh"
                | "Asia/Saigon"
                | "Asia/Sakhalin"
                | "Asia/Samarkand"
                | "Asia/Seoul"
                | "Asia/Shanghai"
                | "Asia/Singapore"
                | "Asia/Srednekolymsk"
                | "Asia/Taipei"
                | "Asia/Tashkent"
                | "Asia/Tbilisi"
                | "Asia/Tehran"
                | "Asia/Tel_Aviv"
                | "Asia/Thimbu"
                | "Asia/Thimphu"
                | "Asia/Tokyo"
                | "Asia/Tomsk"
                | "Asia/Ujung_Pandang"
                | "Asia/Ulaanbaatar"
                | "Asia/Ulan_Bator"
                | "Asia/Urumqi"
                | "Asia/Ust-Nera"
                | "Asia/Vientiane"
                | "Asia/Vladivostok"
                | "Asia/Yakutsk"
                | "Asia/Yangon"
                | "Asia/Yekaterinburg"
                | "Asia/Yerevan"
                | "Atlantic/Azores"
                | "Atlantic/Bermuda"
                | "Atlantic/Canary"
                | "Atlantic/Cape_Verde"
                | "Atlantic/Faeroe"
                | "Atlantic/Faroe"
                | "Atlantic/Jan_Mayen"
                | "Atlantic/Madeira"
                | "Atlantic/Reykjavik"
                | "Atlantic/South_Georgia"
                | "Atlantic/St_Helena"
                | "Atlantic/Stanley"
                | "Australia/ACT"
                | "Australia/Adelaide"
                | "Australia/Brisbane"
                | "Australia/Broken_Hill"
                | "Australia/Canberra"
                | "Australia/Currie"
                | "Australia/Darwin"
                | "Australia/Eucla"
                | "Australia/Hobart"
                | "Australia/LHI"
                | "Australia/Lindeman"
                | "Australia/Lord_Howe"
                | "Australia/Melbourne"
                | "Australia/NSW"
                | "Australia/North"
                | "Australia/Perth"
                | "Australia/Queensland"
                | "Australia/South"
                | "Australia/Sydney"
                | "Australia/Tasmania"
                | "Australia/Victoria"
                | "Australia/West"
                | "Australia/Yancowinna"
                | "Brazil/Acre"
                | "Brazil/DeNoronha"
                | "Brazil/East"
                | "Brazil/West"
                | "CET"
                | "CST6CDT"
                | "Canada/Atlantic"
                | "Canada/Central"
                | "Canada/Eastern"
                | "Canada/Mountain"
                | "Canada/Newfoundland"
                | "Canada/Pacific"
                | "Canada/Saskatchewan"
                | "Canada/Yukon"
                | "Chile/Continental"
                | "Chile/EasterIsland"
                | "Cuba"
                | "EET"
                | "EST"
                | "EST5EDT"
                | "Egypt"
                | "Eire"
                | "Etc/GMT"
                | "Etc/GMT+0"
                | "Etc/GMT+1"
                | "Etc/GMT+10"
                | "Etc/GMT+11"
                | "Etc/GMT+12"
                | "Etc/GMT+2"
                | "Etc/GMT+3"
                | "Etc/GMT+4"
                | "Etc/GMT+5"
                | "Etc/GMT+6"
                | "Etc/GMT+7"
                | "Etc/GMT+8"
                | "Etc/GMT+9"
                | "Etc/GMT-0"
                | "Etc/GMT-1"
                | "Etc/GMT-10"
                | "Etc/GMT-11"
                | "Etc/GMT-12"
                | "Etc/GMT-13"
                | "Etc/GMT-14"
                | "Etc/GMT-2"
                | "Etc/GMT-3"
                | "Etc/GMT-4"
                | "Etc/GMT-5"
                | "Etc/GMT-6"
                | "Etc/GMT-7"
                | "Etc/GMT-8"
                | "Etc/GMT-9"
                | "Etc/GMT0"
                | "Etc/Greenwich"
                | "Etc/UCT"
                | "Etc/UTC"
                | "Etc/Universal"
                | "Etc/Zulu"
                | "Europe/Amsterdam"
                | "Europe/Andorra"
                | "Europe/Astrakhan"
                | "Europe/Athens"
                | "Europe/Belfast"
                | "Europe/Belgrade"
                | "Europe/Berlin"
                | "Europe/Bratislava"
                | "Europe/Brussels"
                | "Europe/Bucharest"
                | "Europe/Budapest"
                | "Europe/Busingen"
                | "Europe/Chisinau"
                | "Europe/Copenhagen"
                | "Europe/Dublin"
                | "Europe/Gibraltar"
                | "Europe/Guernsey"
                | "Europe/Helsinki"
                | "Europe/Isle_of_Man"
                | "Europe/Istanbul"
                | "Europe/Jersey"
                | "Europe/Kaliningrad"
                | "Europe/Kiev"
                | "Europe/Kirov"
                | "Europe/Kyiv"
                | "Europe/Lisbon"
                | "Europe/Ljubljana"
                | "Europe/London"
                | "Europe/Luxembourg"
                | "Europe/Madrid"
                | "Europe/Malta"
                | "Europe/Mariehamn"
                | "Europe/Minsk"
                | "Europe/Monaco"
                | "Europe/Moscow"
                | "Europe/Nicosia"
                | "Europe/Oslo"
                | "Europe/Paris"
                | "Europe/Podgorica"
                | "Europe/Prague"
                | "Europe/Riga"
                | "Europe/Rome"
                | "Europe/Samara"
                | "Europe/San_Marino"
                | "Europe/Sarajevo"
                | "Europe/Saratov"
                | "Europe/Simferopol"
                | "Europe/Skopje"
                | "Europe/Sofia"
                | "Europe/Stockholm"
                | "Europe/Tallinn"
                | "Europe/Tirane"
                | "Europe/Tiraspol"
                | "Europe/Ulyanovsk"
                | "Europe/Uzhgorod"
                | "Europe/Vaduz"
                | "Europe/Vatican"
                | "Europe/Vienna"
                | "Europe/Vilnius"
                | "Europe/Volgograd"
                | "Europe/Warsaw"
                | "Europe/Zagreb"
                | "Europe/Zaporozhye"
                | "Europe/Zurich"
                | "Factory"
                | "GB"
                | "GB-Eire"
                | "GMT"
                | "GMT+0"
                | "GMT-0"
                | "GMT0"
                | "Greenwich"
                | "HST"
                | "Hongkong"
                | "Iceland"
                | "Indian/Antananarivo"
                | "Indian/Chagos"
                | "Indian/Christmas"
                | "Indian/Cocos"
                | "Indian/Comoro"
                | "Indian/Kerguelen"
                | "Indian/Mahe"
                | "Indian/Maldives"
                | "Indian/Mauritius"
                | "Indian/Mayotte"
                | "Indian/Reunion"
                | "Iran"
                | "Israel"
                | "Jamaica"
                | "Japan"
                | "Kwajalein"
                | "Libya"
                | "MET"
                | "MST"
                | "MST7MDT"
                | "Mexico/BajaNorte"
                | "Mexico/BajaSur"
                | "Mexico/General"
                | "NZ"
                | "NZ-CHAT"
                | "Navajo"
                | "PRC"
                | "PST8PDT"
                | "Pacific/Apia"
                | "Pacific/Auckland"
                | "Pacific/Bougainville"
                | "Pacific/Chatham"
                | "Pacific/Chuuk"
                | "Pacific/Easter"
                | "Pacific/Efate"
                | "Pacific/Enderbury"
                | "Pacific/Fakaofo"
                | "Pacific/Fiji"
                | "Pacific/Funafuti"
                | "Pacific/Galapagos"
                | "Pacific/Gambier"
                | "Pacific/Guadalcanal"
                | "Pacific/Guam"
                | "Pacific/Honolulu"
                | "Pacific/Johnston"
                | "Pacific/Kanton"
                | "Pacific/Kiritimati"
                | "Pacific/Kosrae"
                | "Pacific/Kwajalein"
                | "Pacific/Majuro"
                | "Pacific/Marquesas"
                | "Pacific/Midway"
                | "Pacific/Nauru"
                | "Pacific/Niue"
                | "Pacific/Norfolk"
                | "Pacific/Noumea"
                | "Pacific/Pago_Pago"
                | "Pacific/Palau"
                | "Pacific/Pitcairn"
                | "Pacific/Pohnpei"
                | "Pacific/Ponape"
                | "Pacific/Port_Moresby"
                | "Pacific/Rarotonga"
                | "Pacific/Saipan"
                | "Pacific/Samoa"
                | "Pacific/Tahiti"
                | "Pacific/Tarawa"
                | "Pacific/Tongatapu"
                | "Pacific/Truk"
                | "Pacific/Wake"
                | "Pacific/Wallis"
                | "Pacific/Yap"
                | "Poland"
                | "Portugal"
                | "ROC"
                | "ROK"
                | "Singapore"
                | "Turkey"
                | "UCT"
                | "US/Alaska"
                | "US/Aleutian"
                | "US/Arizona"
                | "US/Central"
                | "US/East-Indiana"
                | "US/Eastern"
                | "US/Hawaii"
                | "US/Indiana-Starke"
                | "US/Michigan"
                | "US/Mountain"
                | "US/Pacific"
                | "US/Samoa"
                | "UTC"
                | "Universal"
                | "W-SU"
                | "WET"
                | "Zulu"
              interval: ApiTimeInterval
              organization_id?: string | string[] | null
              product_id?: string | string[] | null
              external_product_id?: string | string[] | null
              billing_type?: ApiProductBillingType | ApiProductBillingType[] | null
              customer_id?: string | string[] | null
              metrics?: string[] | null
            }
          },
        ]
        result: ApiMetricsResponse
      }
      "/v1/metrics/limits": {
        args: []
        result: ApiMetricsLimits
      }
      "/v1/orders/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              product_id?: string | string[] | null
              external_product_id?: string | string[] | null
              product_billing_type?: ApiProductBillingType | ApiProductBillingType[] | null
              discount_id?: string | string[] | null
              customer_id?: string | string[] | null
              external_customer_id?: string | string[] | null
              checkout_id?: string | string[] | null
              subscription_id?: string | string[] | null
              status?: ApiOrderStatus | ApiOrderStatus[] | null
              billing_reason?: ApiOrderBillingReason | ApiOrderBillingReason[] | null
              custom_field_slug?: string | string[] | null
              query?: string | null
              created_after?: string | null
              created_before?: string | null
              page?: number
              limit?: number
              sorting?: ApiOrderSortProperty[] | null
              metadata?: ApiMetadataQuery
            }
          },
        ]
        result: ApiListResource_Order_
      }
      "/v1/orders/export": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              product_id?: string | string[] | null
              external_product_id?: string | string[] | null
              status?: ApiOrderStatus | ApiOrderStatus[] | null
              created_after?: string | null
              created_before?: string | null
              timezone?: string
              columns?: ApiOrderExportColumn | ApiOrderExportColumn[] | null
            }
          },
        ]
        result: string
      }
      "/v1/orders/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiOrder
      }
      "/v1/orders/{id}/invoice": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiOrderInvoice
      }
      "/v1/orders/{id}/receipt": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiOrderReceipt | undefined
      }
      "/v1/organizations/": {
        args: [
          options?: {
            query?: {
              slug?: string | null
              external_id?: string | string[] | null
              page?: number
              limit?: number
              sorting?: ApiOrganizationSortProperty[] | null
            }
          },
        ]
        result: ApiListResource_Organization_
      }
      "/v1/organizations/external/{external_id}": {
        args: [
          options: {
            params: {
              external_id: string
            }
          },
        ]
        result: ApiOrganization
      }
      "/v1/organizations/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiOrganization
      }
      "/v1/organizations/{id}/domains/": {
        args: [
          options: {
            params: {
              id: string
            }
            query?: {
              page?: number
              limit?: number
            }
          },
        ]
        result: ApiListResource_OrganizationDomain_
      }
      "/v1/organizations/{id}/embed-hosts": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiOrganizationEmbedHosts
      }
      "/v1/payments/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              checkout_id?: string | string[] | null
              order_id?: string | string[] | null
              customer_id?: string | string[] | null
              status?: ApiPaymentStatus | ApiPaymentStatus[] | null
              method?: string | string[] | null
              customer_email?: string | string[] | null
              page?: number
              limit?: number
              sorting?: ApiPaymentSortProperty[] | null
            }
          },
        ]
        result: ApiListResource_Payment_
      }
      "/v1/payments/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiPayment
      }
      "/v1/products/": {
        args: [
          options?: {
            query?: {
              id?: string | string[] | null
              external_id?: string | string[] | null
              organization_id?: string | string[] | null
              catalog_id?: string | string[] | null
              catalog_status?: ApiCatalogStatus | ApiCatalogStatus[] | null
              query?: string | null
              is_archived?: boolean | null
              is_recurring?: boolean | null
              benefit_id?: string | string[] | null
              visibility?: ApiProductVisibility[] | null
              meter_id?: string | string[] | null
              custom_field_slug?: string | string[] | null
              page?: number
              limit?: number
              sorting?: ApiProductSortProperty[] | null
              metadata?: ApiMetadataQuery
            }
          },
        ]
        result: ApiListResource_Product_
      }
      "/v1/products/external/{external_id}": {
        args: [
          options: {
            params: {
              external_id: string
            }
          },
        ]
        result: ApiProduct
      }
      "/v1/products/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiProduct
      }
      "/v1/refunds/": {
        args: [
          options?: {
            query?: {
              id?: string | string[] | null
              organization_id?: string | string[] | null
              order_id?: string | string[] | null
              subscription_id?: string | string[] | null
              customer_id?: string | string[] | null
              external_customer_id?: string | string[] | null
              succeeded?: boolean | null
              page?: number
              limit?: number
              sorting?: ApiRefundSortProperty[] | null
            }
          },
        ]
        result: ApiListResource_Refund_
      }
      "/v1/subscriptions/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              product_id?: string | string[] | null
              external_product_id?: string | string[] | null
              customer_id?: string | string[] | null
              external_customer_id?: string | string[] | null
              discount_id?: string | string[] | null
              active?: boolean | null
              status?: ApiSubscriptionStatus | ApiSubscriptionStatus[] | null
              cancel_at_period_end?: boolean | null
              customer_cancellation_reason?: ApiCustomerCancellationReason | ApiCustomerCancellationReason[] | null
              canceled_at_after?: string | null
              canceled_at_before?: string | null
              started_after?: string | null
              started_before?: string | null
              query?: string | null
              catalog_migration_id?: string | string[] | null
              page?: number
              limit?: number
              sorting?: ApiSubscriptionSortProperty[] | null
              metadata?: ApiMetadataQuery
            }
          },
        ]
        result: ApiListResource_Subscription_
      }
      "/v1/subscriptions/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiSubscription
      }
      "/v1/webhooks/deliveries": {
        args: [
          options?: {
            query?: {
              endpoint_id?: string | string[] | null
              start_timestamp?: string | null
              end_timestamp?: string | null
              succeeded?: boolean | null
              query?: string | null
              http_code_class?: "2xx" | "3xx" | "4xx" | "5xx" | null
              event_type?: ApiWebhookEventType | ApiWebhookEventType[] | null
              page?: number
              limit?: number
            }
          },
        ]
        result: ApiListResource_WebhookDelivery_
      }
      "/v1/webhooks/endpoints": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              format?: ApiWebhookFormat | ApiWebhookFormat[] | null
              page?: number
              limit?: number
            }
          },
        ]
        result: ApiListResource_WebhookEndpoint_
      }
      "/v1/webhooks/endpoints/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiWebhookEndpoint
      }
    }
    PATCH: {
      "/v1/benefit-grants/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiBenefitGrantUpdate
          },
        ]
        result: ApiBenefitGrant
      }
      "/v1/benefits/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body:
              | ApiBenefitCustomUpdate
              | ApiBenefitDiscordUpdate
              | ApiBenefitGitHubRepositoryUpdate
              | ApiBenefitDownloadablesUpdate
              | ApiBenefitLicenseKeysUpdate
              | ApiBenefitMeterCreditUpdate
              | ApiBenefitFeatureFlagUpdate
              | ApiBenefitSlackSharedChannelUpdate
          },
        ]
        result: ApiBenefit
      }
      "/v1/checkout-links/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiCheckoutLinkUpdate
          },
        ]
        result: ApiCheckoutLink
      }
      "/v1/checkouts/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiCheckoutUpdate
          },
        ]
        result: ApiCheckout
      }
      "/v1/custom-fields/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiCustomFieldUpdate
          },
        ]
        result: ApiCustomField
      }
      "/v1/customers/external/{external_id}": {
        args: [
          options: {
            params: {
              external_id: string
            }
            body: ApiCustomerUpdateExternalID
          },
        ]
        result: ApiCustomer
      }
      "/v1/customers/external/{external_id}/members/{member_external_id}": {
        args: [
          options: {
            params: {
              external_id: string
              member_external_id: string
            }
            body: ApiMemberUpdate
          },
        ]
        result: ApiMember
      }
      "/v1/customers/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiCustomerUpdate
          },
        ]
        result: ApiCustomer
      }
      "/v1/customers/{id}/members/{member_id}": {
        args: [
          options: {
            params: {
              id: string
              member_id: string
            }
            body: ApiMemberUpdate
          },
        ]
        result: ApiMember
      }
      "/v1/discounts/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiDiscountUpdate
          },
        ]
        result: ApiDiscount
      }
      "/v1/event-types/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiEventTypeUpdate
          },
        ]
        result: ApiEventType
      }
      "/v1/files/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiFilePatch
          },
        ]
        result: ApiFileRead
      }
      "/v1/license-keys/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiLicenseKeyUpdate
          },
        ]
        result: ApiLicenseKeyRead
      }
      "/v1/meters/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiMeterUpdate
          },
        ]
        result: ApiMeter
      }
      "/v1/orders/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiOrderUpdate
          },
        ]
        result: ApiOrder
      }
      "/v1/organizations/external/{external_id}": {
        args: [
          options: {
            params: {
              external_id: string
            }
            body: ApiOrganizationUpdate
          },
        ]
        result: ApiOrganization
      }
      "/v1/organizations/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiOrganizationUpdate
          },
        ]
        result: ApiOrganization
      }
      "/v1/products/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiProductUpdate
          },
        ]
        result: ApiProduct
      }
      "/v1/subscriptions/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiSubscriptionUpdate
          },
        ]
        result: ApiSubscription
      }
      "/v1/webhooks/endpoints/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiWebhookEndpointUpdate
          },
        ]
        result: ApiWebhookEndpoint
      }
      "/v1/webhooks/endpoints/{id}/secret": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiWebhookEndpointWithSecret
      }
    }
    POST: {
      "/v1/benefit-grants/": {
        args: [
          options: {
            body: ApiBenefitGrantCreate | ApiBenefitGrantCreateExternal
          },
        ]
        result: ApiBenefitGrant
      }
      "/v1/benefits/": {
        args: [
          options: {
            body: ApiBenefitCreate
          },
        ]
        result: ApiBenefit
      }
      "/v1/checkout-links/": {
        args: [
          options: {
            body: ApiCheckoutLinkCreateProducts
          },
        ]
        result: ApiCheckoutLink
      }
      "/v1/checkouts/": {
        args: [
          options: {
            body: ApiCheckoutCreate
          },
        ]
        result: ApiCheckout
      }
      "/v1/custom-fields/": {
        args: [
          options: {
            body: ApiCustomFieldCreate
          },
        ]
        result: ApiCustomField
      }
      "/v1/customer-meters/credits": {
        args: [
          options: {
            body: ApiCustomerMeterCreditsIDCreate | ApiCustomerMeterCreditsExternalIDCreate
          },
        ]
        result: ApiMeterCreditEvent
      }
      "/v1/customer-meters/credits/{id}/reverse": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiMeterCreditEvent
      }
      "/v1/customer-seats": {
        args: [
          options: {
            body: ApiSeatAssign
          },
        ]
        result: ApiCustomerSeat
      }
      "/v1/customer-seats/{seat_id}/resend": {
        args: [
          options: {
            params: {
              seat_id: string
            }
          },
        ]
        result: ApiCustomerSeat
      }
      "/v1/customer-sessions/": {
        args: [
          options: {
            body: ApiCustomerSessionCustomerIDCreate | ApiCustomerSessionCustomerExternalIDCreate
          },
        ]
        result: ApiCustomerSession
      }
      "/v1/customers/": {
        args: [
          options: {
            body: ApiCustomerCreate
          },
        ]
        result: ApiCustomer
      }
      "/v1/customers/external/{external_id}/members": {
        args: [
          options: {
            params: {
              external_id: string
            }
            body: ApiMemberCreateFromCustomer
          },
        ]
        result: ApiMember
      }
      "/v1/customers/{id}/members": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiMemberCreateFromCustomer
          },
        ]
        result: ApiMember
      }
      "/v1/discounts/": {
        args: [
          options: {
            body: ApiDiscountCreate
          },
        ]
        result: ApiDiscount
      }
      "/v1/disputes/{id}/accept": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiDispute
      }
      "/v1/events/ingest": {
        args: [
          options: {
            body: ApiEventsIngest
          },
        ]
        result: ApiEventsIngestResponse
      }
      "/v1/files/": {
        args: [
          options: {
            body: ApiFileCreate
          },
        ]
        result: ApiFileUpload
      }
      "/v1/files/{id}/uploaded": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiFileUploadCompleted
          },
        ]
        result: ApiFileRead
      }
      "/v1/license-keys/activate": {
        args: [
          options: {
            body: ApiLicenseKeyActivate
          },
        ]
        result: ApiLicenseKeyActivationCreated
      }
      "/v1/license-keys/deactivate": {
        args: [
          options: {
            body: ApiLicenseKeyDeactivate
          },
        ]
        result: undefined
      }
      "/v1/license-keys/validate": {
        args: [
          options: {
            body: ApiLicenseKeyValidate
          },
        ]
        result: ApiValidatedLicenseKey
      }
      "/v1/license-keys/{id}/rotate": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiRotatedLicenseKey
      }
      "/v1/meters/": {
        args: [
          options: {
            body: ApiMeterCreate
          },
        ]
        result: ApiMeter
      }
      "/v1/orders/": {
        args: [
          options: {
            body:
              ApiOrderCreate | ApiOrderCreateExternalCustomer | ApiOrderCreateExternalProduct | ApiOrderCreateExternal
          },
        ]
        result: ApiOrder
      }
      "/v1/orders/{id}/finalize": {
        args: [
          options: {
            params: {
              id: string
            }
            body?: ApiOrderFinalize
          },
        ]
        result: ApiOrder
      }
      "/v1/orders/{id}/invoice": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: unknown
      }
      "/v1/organizations/{id}/domains/": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiOrganizationDomainCreate
          },
        ]
        result: ApiOrganizationDomain
      }
      "/v1/organizations/{id}/domains/{domain_id}/verify": {
        args: [
          options: {
            params: {
              domain_id: string
              id: string
            }
          },
        ]
        result: ApiOrganizationDomain
      }
      "/v1/organizations/{id}/embed-hosts": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiOrganizationEmbedHostsAdd
          },
        ]
        result: ApiOrganizationEmbedHosts
      }
      "/v1/products/": {
        args: [
          options: {
            body: ApiProductCreate
          },
        ]
        result: ApiProduct
      }
      "/v1/products/{id}/benefits": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiProductBenefitsUpdate
          },
        ]
        result: ApiProduct
      }
      "/v1/refunds/": {
        args: [
          options: {
            body: ApiRefundCreate
          },
        ]
        result: ApiRefund
      }
      "/v1/subscriptions/": {
        args: [
          options: {
            body: ApiSubscriptionCreateCustomer | ApiSubscriptionCreateExternalCustomer | ApiSubscriptionCreateExternal
          },
        ]
        result: ApiSubscription
      }
      "/v1/webhooks/endpoints": {
        args: [
          options: {
            body: ApiWebhookEndpointCreate
          },
        ]
        result: ApiWebhookEndpointWithSecret
      }
      "/v1/webhooks/events/{id}/redeliver": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: unknown
      }
    }
  }
  type PolarInterval = "day" | "week" | "month" | "year"
  type PolarMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE"
  export class PolarRefusedError extends Error {
    readonly status: number
    readonly type: string | undefined
    readonly detail: unknown
    constructor(request: string, status: number, type: string | undefined, detail: unknown)
  }
  interface PolarRequestOptions {
    params?: Record<string, string>
    body?: unknown
    query?: Record<
      string,
      QueryValue | readonly QueryValue[] | Record<string, QueryValue | readonly QueryValue[]> | null | undefined
    >
  }
  export interface PortalFailure {
    reason: "none"
  }
  export interface Product {
    name: ProductName
    title: string
    description: string | null
    interval: PolarInterval | null
    intervalCount: number | null
    trialDays: number | null
    prices: {
      amount: number
      currency: string
    }[]
    per: "seat" | "unit" | null
    least: number | null
    most: number | null
    tiering: "volume" | "graduated" | null
    tiers: {
      upTo: number | null
      amount: number
    }[]
    tierCurrency: string | null
    price: {
      amount: number
      currency: string
    } | null
  }
  type ProductName = NameOf<"product">
  export type QuantityFailure =
    | {
        reason: "none" | "unpaid" | "several" | "cancelled" | "busy" | "payment"
      }
    | QuantityProblem
  type QuantityProblem = {
    reason: "quantity"
    least: number
    most: number | null
  }
  type QueryValue = string | number | boolean
  export interface Refund {
    id: string | null
    status: "pending" | "succeeded"
    amount: number
    tax: number
    currency: string
    revoked: boolean
  }
  export type RefundFailure =
    | {
        reason: "none" | "unpaid" | "refunded" | "disputed" | "busy" | "failed"
      }
    | {
        reason: "amount"
        refundable: number
      }
  export type RefundOptions = {
    reason: RefundReason
    comment?: string
    revoke?: boolean
  } & (
    | {
        amount?: undefined
        id?: string
      }
    | {
        amount: number
        id: string
      }
  )
  export type RefundReason =
    "duplicate" | "fraudulent" | "customer_request" | "service_disruption" | "satisfaction_guarantee" | "other"
  export type ResumeFailure = {
    reason: CancelFailure["reason"] | "unpaid" | "paused"
  }
  export interface Seat {
    id: string
    user: string | null
    email: string
    status: "pending" | "claimed"
  }
  export type SeatFailure =
    | {
        reason: "none" | "unpaid" | "full" | "email"
      }
    | {
        reason: "wait"
        seconds: number
      }
  export interface SeatGroup {
    id: string
    product: ProductName
    total: number
    free: number
    seats: Seat[]
  }
  export interface Subscription {
    id: string
    product: ProductName
    status: "active" | "trialing" | "past_due" | "unpaid" | "paused" | "trial_ended"
    amount: number
    currency: string
    interval: PolarInterval
    intervalCount: number
    quantity: number | null
    renewsAt: string | null
    endsAt: string | null
    pausesAt: string | null
    resumesAt: string | null
    next: {
      product: ProductName | null
      quantity: number | null
      at: string
    } | null
  }
  export interface TrackOptions {
    id?: string
    amount?: number
    at?: Date
  }
  export type Who =
    | HamurEvent
    | {
        customer: string
        member?: string
      }
  export function assignSeat(
    event: HamurEvent,
    product: ProductName,
    person: {
      id?: string
      email: string
    },
    options?: {
      invite?: true
    },
  ): Promise<Seat | ActionFailure<SeatFailure>>
  export function cancelPlan(
    event: HamurEvent,
    product: ProductName,
    options?: {
      reason?: CancelReason
      comment?: string
    },
  ): Promise<HamurRedirect | ActionFailure<CancelFailure>>
  export function changePlan(
    event: HamurEvent,
    product: ProductName,
    options?: {
      from: ProductName
    },
  ): Promise<HamurRedirect | ActionFailure<PlanFailure>>
  export function changeQuantity(
    event: HamurEvent,
    product: ProductName,
    quantity: number,
  ): Promise<HamurRedirect | ActionFailure<QuantityFailure>>
  export function claimPurchases(event: HamurEvent, options: ClaimOptions): Promise<ClaimResult>
  export function deleteCustomer(id: string | number): Promise<void>
  export function getBilling(who: Who): Promise<Billing>
  export function getOrders(
    who: Who,
    options?: {
      page?: number
      perPage?: number
    },
  ): Promise<{
    items: Order[]
    page: number
    perPage: number
    total: number
    pages: number
  }>
  export function getProducts(): Promise<Product[]>
  export function getSeats(event: HamurEvent): Promise<SeatGroup[]>
  export function getSubscriptions(who: Who): Promise<Subscription[]>
  export function hasAccess(who: Who, benefit: BenefitName): Promise<boolean>
  export function openPortal(event: HamurEvent): Promise<HamurRedirect | ActionFailure<PortalFailure>>
  export function pausePlan(
    event: HamurEvent,
    product: ProductName,
    options?: {
      until?: Date | string
    },
  ): Promise<HamurRedirect | ActionFailure<PauseFailure>>
  export function polarRequest<M extends keyof PolarApi, P extends keyof PolarApi[M] & string>(
    method: M,
    path: P,
    ...options: PolarApi[M][P] extends {
      args: infer Args extends [options?: PolarRequestOptions]
    }
      ? Args
      : never
  ): Promise<
    PolarApi[M][P] extends {
      result: infer Data
    }
      ? Data
      : never
  >
  export function polarRequest<const P extends string>(
    method: PolarMethod,
    path: P extends Paths ? never : P,
    options?: PolarRequestOptions,
  ): Promise<unknown>
  export function refreshBilling(who: Who): Promise<Billing>
  export function refundOrder(order: string, options: RefundOptions): Promise<Refund | ActionFailure<RefundFailure>>
  export function resumePlan(
    event: HamurEvent,
    product: ProductName,
    options?: {
      charge?: true
    },
  ): Promise<HamurRedirect | ActionFailure<ResumeFailure>>
  export function revokeSeat(event: HamurEvent, seat: string): Promise<void>
  export function startCheckout(
    event: HamurEvent,
    product: ProductName,
    options?: CheckoutOptions,
  ): Promise<HamurRedirect | ActionFailure<CheckoutFailure>>
  const statuses: readonly ["paid", "pending", "partially_refunded", "refunded", "void"]
  export function trackUsage(who: Who, meter: MeterName, options?: TrackOptions): Promise<void>
}

// @hamur/polar/middleware
declare module "@hamur/polar/middleware" {
  type BenefitName = NameOf<"benefit">
  interface HamurPolar {}
  type NameOf<K extends string> = HamurPolar extends Record<K, infer Name extends string> ? Name : string
  export function requireAccess(benefit: BenefitName): FunctionMiddleware
}

// @hamur/polar/test
declare module "@hamur/polar/test" {
  type ApiAddress = {
    line1?: string | null
    line2?: string | null
    postal_code?: string | null
    city?: string | null
    state?: string | null
    country:
      | "AD"
      | "AE"
      | "AF"
      | "AG"
      | "AI"
      | "AL"
      | "AM"
      | "AO"
      | "AQ"
      | "AR"
      | "AS"
      | "AT"
      | "AU"
      | "AW"
      | "AX"
      | "AZ"
      | "BA"
      | "BB"
      | "BD"
      | "BE"
      | "BF"
      | "BG"
      | "BH"
      | "BI"
      | "BJ"
      | "BL"
      | "BM"
      | "BN"
      | "BO"
      | "BQ"
      | "BR"
      | "BS"
      | "BT"
      | "BV"
      | "BW"
      | "BY"
      | "BZ"
      | "CA"
      | "CC"
      | "CD"
      | "CF"
      | "CG"
      | "CH"
      | "CI"
      | "CK"
      | "CL"
      | "CM"
      | "CN"
      | "CO"
      | "CR"
      | "CU"
      | "CV"
      | "CW"
      | "CX"
      | "CY"
      | "CZ"
      | "DE"
      | "DJ"
      | "DK"
      | "DM"
      | "DO"
      | "DZ"
      | "EC"
      | "EE"
      | "EG"
      | "EH"
      | "ER"
      | "ES"
      | "ET"
      | "FI"
      | "FJ"
      | "FK"
      | "FM"
      | "FO"
      | "FR"
      | "GA"
      | "GB"
      | "GD"
      | "GE"
      | "GF"
      | "GG"
      | "GH"
      | "GI"
      | "GL"
      | "GM"
      | "GN"
      | "GP"
      | "GQ"
      | "GR"
      | "GS"
      | "GT"
      | "GU"
      | "GW"
      | "GY"
      | "HK"
      | "HM"
      | "HN"
      | "HR"
      | "HT"
      | "HU"
      | "ID"
      | "IE"
      | "IL"
      | "IM"
      | "IN"
      | "IO"
      | "IQ"
      | "IR"
      | "IS"
      | "IT"
      | "JE"
      | "JM"
      | "JO"
      | "JP"
      | "KE"
      | "KG"
      | "KH"
      | "KI"
      | "KM"
      | "KN"
      | "KP"
      | "KR"
      | "KW"
      | "KY"
      | "KZ"
      | "LA"
      | "LB"
      | "LC"
      | "LI"
      | "LK"
      | "LR"
      | "LS"
      | "LT"
      | "LU"
      | "LV"
      | "LY"
      | "MA"
      | "MC"
      | "MD"
      | "ME"
      | "MF"
      | "MG"
      | "MH"
      | "MK"
      | "ML"
      | "MM"
      | "MN"
      | "MO"
      | "MP"
      | "MQ"
      | "MR"
      | "MS"
      | "MT"
      | "MU"
      | "MV"
      | "MW"
      | "MX"
      | "MY"
      | "MZ"
      | "NA"
      | "NC"
      | "NE"
      | "NF"
      | "NG"
      | "NI"
      | "NL"
      | "NO"
      | "NP"
      | "NR"
      | "NU"
      | "NZ"
      | "OM"
      | "PA"
      | "PE"
      | "PF"
      | "PG"
      | "PH"
      | "PK"
      | "PL"
      | "PM"
      | "PN"
      | "PR"
      | "PS"
      | "PT"
      | "PW"
      | "PY"
      | "QA"
      | "RE"
      | "RO"
      | "RS"
      | "RU"
      | "RW"
      | "SA"
      | "SB"
      | "SC"
      | "SD"
      | "SE"
      | "SG"
      | "SH"
      | "SI"
      | "SJ"
      | "SK"
      | "SL"
      | "SM"
      | "SN"
      | "SO"
      | "SR"
      | "SS"
      | "ST"
      | "SV"
      | "SX"
      | "SY"
      | "SZ"
      | "TC"
      | "TD"
      | "TF"
      | "TG"
      | "TH"
      | "TJ"
      | "TK"
      | "TL"
      | "TM"
      | "TN"
      | "TO"
      | "TR"
      | "TT"
      | "TV"
      | "TW"
      | "TZ"
      | "UA"
      | "UG"
      | "UM"
      | "US"
      | "UY"
      | "UZ"
      | "VA"
      | "VC"
      | "VE"
      | "VG"
      | "VI"
      | "VN"
      | "VU"
      | "WF"
      | "WS"
      | "YE"
      | "YT"
      | "ZA"
      | "ZM"
      | "ZW"
  }
  type ApiAddressDict = {
    line1?: string
    line2?: string
    postal_code?: string
    city?: string
    state?: string
    country: string
  }
  type ApiAddressInput = {
    line1?: string | null
    line2?: string | null
    postal_code?: string | null
    city?: string | null
    state?: string | null
    country:
      | "AD"
      | "AE"
      | "AF"
      | "AG"
      | "AI"
      | "AL"
      | "AM"
      | "AO"
      | "AQ"
      | "AR"
      | "AS"
      | "AT"
      | "AU"
      | "AW"
      | "AX"
      | "AZ"
      | "BA"
      | "BB"
      | "BD"
      | "BE"
      | "BF"
      | "BG"
      | "BH"
      | "BI"
      | "BJ"
      | "BL"
      | "BM"
      | "BN"
      | "BO"
      | "BQ"
      | "BR"
      | "BS"
      | "BT"
      | "BV"
      | "BW"
      | "BY"
      | "BZ"
      | "CA"
      | "CC"
      | "CD"
      | "CF"
      | "CG"
      | "CH"
      | "CI"
      | "CK"
      | "CL"
      | "CM"
      | "CN"
      | "CO"
      | "CR"
      | "CV"
      | "CW"
      | "CX"
      | "CY"
      | "CZ"
      | "DE"
      | "DJ"
      | "DK"
      | "DM"
      | "DO"
      | "DZ"
      | "EC"
      | "EE"
      | "EG"
      | "EH"
      | "ER"
      | "ES"
      | "ET"
      | "FI"
      | "FJ"
      | "FK"
      | "FM"
      | "FO"
      | "FR"
      | "GA"
      | "GB"
      | "GD"
      | "GE"
      | "GF"
      | "GG"
      | "GH"
      | "GI"
      | "GL"
      | "GM"
      | "GN"
      | "GP"
      | "GQ"
      | "GR"
      | "GS"
      | "GT"
      | "GU"
      | "GW"
      | "GY"
      | "HK"
      | "HM"
      | "HN"
      | "HR"
      | "HT"
      | "HU"
      | "ID"
      | "IE"
      | "IL"
      | "IM"
      | "IN"
      | "IO"
      | "IQ"
      | "IS"
      | "IT"
      | "JE"
      | "JM"
      | "JO"
      | "JP"
      | "KE"
      | "KG"
      | "KH"
      | "KI"
      | "KM"
      | "KN"
      | "KR"
      | "KW"
      | "KY"
      | "KZ"
      | "LA"
      | "LB"
      | "LC"
      | "LI"
      | "LK"
      | "LR"
      | "LS"
      | "LT"
      | "LU"
      | "LV"
      | "LY"
      | "MA"
      | "MC"
      | "MD"
      | "ME"
      | "MF"
      | "MG"
      | "MH"
      | "MK"
      | "ML"
      | "MM"
      | "MN"
      | "MO"
      | "MP"
      | "MQ"
      | "MR"
      | "MS"
      | "MT"
      | "MU"
      | "MV"
      | "MW"
      | "MX"
      | "MY"
      | "MZ"
      | "NA"
      | "NC"
      | "NE"
      | "NF"
      | "NG"
      | "NI"
      | "NL"
      | "NO"
      | "NP"
      | "NR"
      | "NU"
      | "NZ"
      | "OM"
      | "PA"
      | "PE"
      | "PF"
      | "PG"
      | "PH"
      | "PK"
      | "PL"
      | "PM"
      | "PN"
      | "PR"
      | "PS"
      | "PT"
      | "PW"
      | "PY"
      | "QA"
      | "RE"
      | "RO"
      | "RS"
      | "RW"
      | "SA"
      | "SB"
      | "SC"
      | "SD"
      | "SE"
      | "SG"
      | "SH"
      | "SI"
      | "SJ"
      | "SK"
      | "SL"
      | "SM"
      | "SN"
      | "SO"
      | "SR"
      | "SS"
      | "ST"
      | "SV"
      | "SX"
      | "SZ"
      | "TC"
      | "TD"
      | "TF"
      | "TG"
      | "TH"
      | "TJ"
      | "TK"
      | "TL"
      | "TM"
      | "TN"
      | "TO"
      | "TR"
      | "TT"
      | "TV"
      | "TW"
      | "TZ"
      | "UA"
      | "UG"
      | "UM"
      | "US"
      | "UY"
      | "UZ"
      | "VA"
      | "VC"
      | "VE"
      | "VG"
      | "VI"
      | "VN"
      | "VU"
      | "WF"
      | "WS"
      | "YE"
      | "YT"
      | "ZA"
      | "ZM"
      | "ZW"
  }
  type ApiAggregationFunction = "count" | "sum" | "max" | "min" | "avg" | "unique"
  type ApiAttachedCustomField = {
    custom_field_id: string
    custom_field: ApiCustomField
    order: number
    required: boolean
  }
  type ApiAttachedCustomFieldCreate = {
    custom_field_id: string
    required: boolean
  }
  type ApiBalanceCreditOrderEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "balance.credit_order"
    metadata: ApiBalanceCreditOrderMetadata
  }
  type ApiBalanceCreditOrderMetadata = {
    order_id: string
    product_id?: string
    subscription_id?: string
    amount: number
    currency: string
    tax_amount: number
    tax_state?: string | null
    tax_country?: string | null
    fee: number
    exchange_rate?: number
  }
  type ApiBalanceDisputeEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "balance.dispute"
    metadata: ApiBalanceDisputeMetadata
  }
  type ApiBalanceDisputeMetadata = {
    transaction_id: string
    dispute_id: string
    order_id?: string
    order_created_at?: string
    product_id?: string
    subscription_id?: string
    amount: number
    currency: string
    presentment_amount: number
    presentment_currency: string
    tax_amount: number
    tax_state?: string | null
    tax_country?: string | null
    fee: number
    exchange_rate?: number
  }
  type ApiBalanceDisputeReversalEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "balance.dispute_reversal"
    metadata: ApiBalanceDisputeMetadata
  }
  type ApiBalanceOrderEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "balance.order"
    metadata: ApiBalanceOrderMetadata
  }
  type ApiBalanceOrderMetadata = {
    transaction_id: string
    order_id: string
    product_id?: string
    subscription_id?: string
    amount: number
    net_amount?: number
    currency: string
    presentment_amount: number
    presentment_currency: string
    tax_amount: number
    tax_state?: string | null
    tax_country?: string | null
    fee: number
    exchange_rate?: number
  }
  type ApiBalanceRefundEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "balance.refund"
    metadata: ApiBalanceRefundMetadata
  }
  type ApiBalanceRefundMetadata = {
    transaction_id: string
    refund_id: string
    order_id?: string
    order_created_at?: string
    product_id?: string
    subscription_id?: string
    amount: number
    currency: string
    presentment_amount: number
    presentment_currency: string
    refundable_amount?: number
    tax_amount: number
    tax_state?: string | null
    tax_country?: string | null
    fee: number
    exchange_rate?: number
  }
  type ApiBalanceRefundReversalEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "balance.refund_reversal"
    metadata: ApiBalanceRefundMetadata
  }
  type ApiBenefit =
    | ApiBenefitCustom
    | ApiBenefitDiscord
    | ApiBenefitGitHubRepository
    | ApiBenefitDownloadables
    | ApiBenefitLicenseKeys
    | ApiBenefitMeterCredit
    | ApiBenefitFeatureFlag
    | ApiBenefitSlackSharedChannel
  type ApiBenefitCreate =
    | ApiBenefitCustomCreate
    | ApiBenefitDiscordCreate
    | ApiBenefitGitHubRepositoryCreate
    | ApiBenefitDownloadablesCreate
    | ApiBenefitLicenseKeysCreate
    | ApiBenefitMeterCreditCreate
    | ApiBenefitFeatureFlagCreate
    | ApiBenefitSlackSharedChannelCreate
  type ApiBenefitCustom = {
    id: string
    created_at: string
    modified_at: string | null
    type: "custom"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
    external_id: string | null
    metadata: ApiMetadataOutputType
    visibility: ApiBenefitVisibility
    catalog_id: string | null
    is_current: boolean
    properties: ApiBenefitCustomProperties
    visibility_configurable: boolean
  }
  type ApiBenefitCustomCreate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    type: "custom"
    description: string
    organization_id?: string | null
    visibility?: ApiBenefitVisibility | null
    properties: ApiBenefitCustomCreateProperties
  }
  type ApiBenefitCustomCreateProperties = {
    note?: string | null | null
  }
  type ApiBenefitCustomProperties = {
    note: string | null | null
  }
  type ApiBenefitCustomPublic = {
    id: string
    created_at: string
    modified_at: string | null
    type: "custom"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
  }
  type ApiBenefitCustomUpdate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    description?: string
    visibility?: ApiBenefitVisibility | null
    type: "custom"
    properties?: ApiBenefitCustomProperties
  }
  type ApiBenefitCycledEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "benefit.cycled"
    metadata: ApiBenefitGrantMetadata
  }
  type ApiBenefitDiscord = {
    id: string
    created_at: string
    modified_at: string | null
    type: "discord"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
    external_id: string | null
    metadata: ApiMetadataOutputType
    visibility: ApiBenefitVisibility
    catalog_id: string | null
    is_current: boolean
    properties: ApiBenefitDiscordProperties
    visibility_configurable: boolean
  }
  type ApiBenefitDiscordCreate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    type: "discord"
    description: string
    organization_id?: string | null
    visibility?: ApiBenefitVisibility | null
    properties: ApiBenefitDiscordCreateProperties
  }
  type ApiBenefitDiscordCreateProperties = {
    guild_id: string
    role_id: string
    kick_member: boolean
  }
  type ApiBenefitDiscordProperties = {
    guild_id: string
    role_id: string
    kick_member: boolean
  }
  type ApiBenefitDiscordPublic = {
    id: string
    created_at: string
    modified_at: string | null
    type: "discord"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
  }
  type ApiBenefitDiscordUpdate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    description?: string
    type: "discord"
    properties?: ApiBenefitDiscordCreateProperties
  }
  type ApiBenefitDownloadableFile = {
    id: string
    organization_id: string
    name: string
    path: string
    mime_type: string
    size: number
    storage_version: string | null
    checksum_etag: string | null
    checksum_sha256_base64: string | null
    checksum_sha256_hex: string | null
    last_modified_at: string | null
    version: string | null
    service: "downloadable"
    is_uploaded: boolean
    created_at: string
    flagged_malicious_at: string | null
    downloaders: number
    downloads: number
    size_readable: string
  }
  type ApiBenefitDownloadables = {
    id: string
    created_at: string
    modified_at: string | null
    type: "downloadables"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
    external_id: string | null
    metadata: ApiMetadataOutputType
    visibility: ApiBenefitVisibility
    catalog_id: string | null
    is_current: boolean
    properties: ApiBenefitDownloadablesProperties
    visibility_configurable: boolean
  }
  type ApiBenefitDownloadablesCreate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    type: "downloadables"
    description: string
    organization_id?: string | null
    visibility?: ApiBenefitVisibility | null
    properties: ApiBenefitDownloadablesCreateProperties
  }
  type ApiBenefitDownloadablesCreateProperties = {
    archived?: {
      [key: string]: boolean
    }
    files: string[]
  }
  type ApiBenefitDownloadablesProperties = {
    archived: {
      [key: string]: boolean
    }
    files: string[]
  }
  type ApiBenefitDownloadablesPublic = {
    id: string
    created_at: string
    modified_at: string | null
    type: "downloadables"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
  }
  type ApiBenefitDownloadablesUpdate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    description?: string
    type: "downloadables"
    properties?: ApiBenefitDownloadablesCreateProperties
  }
  type ApiBenefitFeatureFlag = {
    id: string
    created_at: string
    modified_at: string | null
    type: "feature_flag"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
    external_id: string | null
    metadata: ApiMetadataOutputType
    visibility: ApiBenefitVisibility
    catalog_id: string | null
    is_current: boolean
    properties: ApiBenefitFeatureFlagProperties
    visibility_configurable: boolean
  }
  type ApiBenefitFeatureFlagCreate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    type: "feature_flag"
    description: string
    organization_id?: string | null
    visibility?: ApiBenefitVisibility | null
    properties: ApiBenefitFeatureFlagCreateProperties
  }
  type ApiBenefitFeatureFlagCreateProperties = {
    [key: string]: unknown
  }
  type ApiBenefitFeatureFlagProperties = {
    [key: string]: unknown
  }
  type ApiBenefitFeatureFlagPublic = {
    id: string
    created_at: string
    modified_at: string | null
    type: "feature_flag"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
  }
  type ApiBenefitFeatureFlagUpdate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    description?: string
    visibility?: ApiBenefitVisibility | null
    type: "feature_flag"
    properties?: ApiBenefitFeatureFlagProperties
  }
  type ApiBenefitGitHubRepository = {
    id: string
    created_at: string
    modified_at: string | null
    type: "github_repository"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
    external_id: string | null
    metadata: ApiMetadataOutputType
    visibility: ApiBenefitVisibility
    catalog_id: string | null
    is_current: boolean
    properties: ApiBenefitGitHubRepositoryProperties
    visibility_configurable: boolean
  }
  type ApiBenefitGitHubRepositoryCreate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    type: "github_repository"
    description: string
    organization_id?: string | null
    visibility?: ApiBenefitVisibility | null
    properties: ApiBenefitGitHubRepositoryCreateProperties
  }
  type ApiBenefitGitHubRepositoryCreateProperties = {
    repository_owner: string
    repository_name: string
    permission: "pull" | "triage" | "push" | "maintain" | "admin"
  }
  type ApiBenefitGitHubRepositoryProperties = {
    repository_owner: string
    repository_name: string
    permission: "pull" | "triage" | "push" | "maintain" | "admin"
  }
  type ApiBenefitGitHubRepositoryPublic = {
    id: string
    created_at: string
    modified_at: string | null
    type: "github_repository"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
  }
  type ApiBenefitGitHubRepositoryUpdate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    description?: string
    type: "github_repository"
    properties?: ApiBenefitGitHubRepositoryCreateProperties
  }
  type ApiBenefitGrant = {
    manually_granted_at: string | null
    manually_revoked_at: string | null
    created_at: string
    modified_at: string | null
    id: string
    granted_at?: string | null
    is_granted: boolean
    revoked_at?: string | null
    is_revoked: boolean
    subscription_id: string | null
    order_id: string | null
    customer_id: string
    member_id?: string | null
    benefit_id: string
    error?: ApiBenefitGrantError | null
    customer: ApiCustomer
    member?: ApiMember | null
    benefit: ApiBenefit
    properties:
      | ApiBenefitGrantDiscordProperties
      | ApiBenefitGrantGitHubRepositoryProperties
      | ApiBenefitGrantDownloadablesProperties
      | ApiBenefitGrantLicenseKeysProperties
      | ApiBenefitGrantCustomProperties
      | ApiBenefitGrantFeatureFlagProperties
      | ApiBenefitGrantSlackSharedChannelProperties
  }
  type ApiBenefitGrantCreate = {
    customer_id: string
    benefit_id: string
    member_id?: string | null
  }
  type ApiBenefitGrantCreateExternal = {
    external_customer_id: string
    external_benefit_id: string
    external_member_id?: string | null
    organization_id?: string | null
  }
  type ApiBenefitGrantCustomProperties = {
    [key: string]: unknown
  }
  type ApiBenefitGrantDiscordProperties = {
    account_id?: string | null
    guild_id?: string
    role_id?: string
    granted_account_id?: string
  }
  type ApiBenefitGrantDownloadablesProperties = {
    files?: string[]
  }
  type ApiBenefitGrantError = {
    message: string
    type: string
    timestamp: string
  }
  type ApiBenefitGrantFeatureFlagProperties = {
    [key: string]: unknown
  }
  type ApiBenefitGrantGitHubRepositoryProperties = {
    account_id?: string | null
    repository_owner?: string
    repository_name?: string
    permission?: "pull" | "triage" | "push" | "maintain" | "admin"
    granted_account_id?: string
  }
  type ApiBenefitGrantLicenseKeysProperties = {
    user_provided_key?: string
    license_key_id?: string
    display_key?: string
  }
  type ApiBenefitGrantMetadata = {
    benefit_id: string
    benefit_grant_id: string
    benefit_type: ApiBenefitType
    member_id?: string
  }
  type ApiBenefitGrantSlackSharedChannelProperties = {
    invited_email?: string
    channel_id?: string
    channel_name?: string
    invite_id?: string
    invite_url?: string
    connected_team_id?: string
  }
  type ApiBenefitGrantSortProperty =
    "created_at" | "-created_at" | "granted_at" | "-granted_at" | "revoked_at" | "-revoked_at"
  type ApiBenefitGrantUpdate = {
    manually_revoked_at?: null
  }
  type ApiBenefitGrantedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "benefit.granted"
    metadata: ApiBenefitGrantMetadata
  }
  type ApiBenefitLicenseKeyActivationCreateProperties = {
    limit: number
    enable_customer_admin: boolean
  }
  type ApiBenefitLicenseKeyActivationProperties = {
    limit: number
    enable_customer_admin: boolean
  }
  type ApiBenefitLicenseKeyExpirationProperties = {
    ttl: number
    timeframe: "year" | "month" | "day"
  }
  type ApiBenefitLicenseKeys = {
    id: string
    created_at: string
    modified_at: string | null
    type: "license_keys"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
    external_id: string | null
    metadata: ApiMetadataOutputType
    visibility: ApiBenefitVisibility
    catalog_id: string | null
    is_current: boolean
    properties: ApiBenefitLicenseKeysProperties
    visibility_configurable: boolean
  }
  type ApiBenefitLicenseKeysCreate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    type: "license_keys"
    description: string
    organization_id?: string | null
    visibility?: ApiBenefitVisibility | null
    properties: ApiBenefitLicenseKeysCreateProperties
  }
  type ApiBenefitLicenseKeysCreateProperties = {
    prefix?: string | null
    expires?: ApiBenefitLicenseKeyExpirationProperties | null
    activations?: ApiBenefitLicenseKeyActivationCreateProperties | null
    limit_usage?: number | null
  }
  type ApiBenefitLicenseKeysProperties = {
    prefix: string | null
    expires: ApiBenefitLicenseKeyExpirationProperties | null
    activations: ApiBenefitLicenseKeyActivationProperties | null
    limit_usage: number | null
  }
  type ApiBenefitLicenseKeysPublic = {
    id: string
    created_at: string
    modified_at: string | null
    type: "license_keys"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
  }
  type ApiBenefitLicenseKeysUpdate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    description?: string
    visibility?: ApiBenefitVisibility | null
    type: "license_keys"
    properties?: ApiBenefitLicenseKeysCreateProperties
  }
  type ApiBenefitManuallyGrantedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "benefit.manually_granted"
    metadata: ApiBenefitGrantMetadata
  }
  type ApiBenefitManuallyRevokedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "benefit.manually_revoked"
    metadata: ApiBenefitGrantMetadata
  }
  type ApiBenefitMeterCredit = {
    id: string
    created_at: string
    modified_at: string | null
    type: "meter_credit"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
    external_id: string | null
    metadata: ApiMetadataOutputType
    visibility: ApiBenefitVisibility
    catalog_id: string | null
    is_current: boolean
    properties: ApiBenefitMeterCreditProperties
    visibility_configurable: boolean
  }
  type ApiBenefitMeterCreditCreate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    type: "meter_credit"
    description: string
    organization_id?: string | null
    visibility?: ApiBenefitVisibility | null
    properties: ApiBenefitMeterCreditCreateProperties
  }
  type ApiBenefitMeterCreditCreateProperties = {
    units: number
    rollover: boolean
    prorate?: boolean
    meter_id: string
  }
  type ApiBenefitMeterCreditProperties = {
    units: number
    rollover: boolean
    prorate?: boolean
    meter_id: string
  }
  type ApiBenefitMeterCreditPublic = {
    id: string
    created_at: string
    modified_at: string | null
    type: "meter_credit"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
    properties: ApiBenefitMeterCreditPublicProperties
  }
  type ApiBenefitMeterCreditPublicProperties = {
    units: number
    meter_id: string
  }
  type ApiBenefitMeterCreditUpdate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    description?: string
    visibility?: ApiBenefitVisibility | null
    type: "meter_credit"
    properties?: ApiBenefitMeterCreditCreateProperties
  }
  type ApiBenefitPublic =
    | ApiBenefitCustomPublic
    | ApiBenefitDiscordPublic
    | ApiBenefitGitHubRepositoryPublic
    | ApiBenefitDownloadablesPublic
    | ApiBenefitLicenseKeysPublic
    | ApiBenefitFeatureFlagPublic
    | ApiBenefitSlackSharedChannelPublic
    | ApiBenefitMeterCreditPublic
  type ApiBenefitRevokedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "benefit.revoked"
    metadata: ApiBenefitGrantMetadata
  }
  type ApiBenefitSlackSharedChannel = {
    id: string
    created_at: string
    modified_at: string | null
    type: "slack_shared_channel"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
    external_id: string | null
    metadata: ApiMetadataOutputType
    visibility: ApiBenefitVisibility
    catalog_id: string | null
    is_current: boolean
    properties: ApiBenefitSlackSharedChannelProperties
    visibility_configurable: boolean
  }
  type ApiBenefitSlackSharedChannelCreate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    type: "slack_shared_channel"
    description: string
    organization_id?: string | null
    visibility?: ApiBenefitVisibility | null
    properties: ApiBenefitSlackSharedChannelCreateProperties
  }
  type ApiBenefitSlackSharedChannelCreateProperties = {
    slack_integration_id: string
    channel_name_template: string
    private?: boolean
    welcome_message?: string | null
    archive_on_revoke?: boolean
    team_invitees?: string[]
  }
  type ApiBenefitSlackSharedChannelProperties = {
    slack_integration_id: string
    channel_name_template: string
    private?: boolean
    welcome_message?: string | null
    archive_on_revoke?: boolean
    team_invitees?: string[]
  }
  type ApiBenefitSlackSharedChannelPublic = {
    id: string
    created_at: string
    modified_at: string | null
    type: "slack_shared_channel"
    description: string
    selectable: boolean
    deletable: boolean
    is_deleted: boolean
    organization_id: string
  }
  type ApiBenefitSlackSharedChannelUpdate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    description?: string
    type: "slack_shared_channel"
    properties?: ApiBenefitSlackSharedChannelCreateProperties
  }
  type ApiBenefitSortProperty =
    "created_at" | "-created_at" | "description" | "-description" | "type" | "-type" | "user_order" | "-user_order"
  type ApiBenefitType =
    | "custom"
    | "discord"
    | "github_repository"
    | "downloadables"
    | "license_keys"
    | "meter_credit"
    | "feature_flag"
    | "slack_shared_channel"
  type ApiBenefitUnrevokedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "benefit.unrevoked"
    metadata: ApiBenefitGrantMetadata
  }
  type ApiBenefitUpdatedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "benefit.updated"
    metadata: ApiBenefitGrantMetadata
  }
  type ApiBenefitVisibility = "draft" | "private" | "public"
  type ApiBillingAddressFieldMode = "required" | "optional" | "disabled"
  type ApiCardPayment = {
    created_at: string
    modified_at: string | null
    id: string
    processor: ApiPaymentProcessor
    status: ApiPaymentStatus
    amount: number
    currency: string
    method: "card"
    trigger: ApiPaymentTrigger | null
    decline_reason: string | null
    decline_message: string | null
    organization_id: string
    checkout_id: string | null
    order_id: string | null
    processor_metadata?: {
      [key: string]: unknown
    }
    method_metadata: ApiCardPaymentMetadata
  }
  type ApiCardPaymentMetadata = {
    brand: string
    last4: string
    wallet: string | null
  }
  type ApiCatalogStatus = "draft" | "live" | "archived"
  type ApiCheckout = {
    id: string
    created_at: string
    modified_at: string | null
    custom_field_data?: {
      [key: string]: string | number | boolean | null
    }
    payment_processor: ApiPaymentProcessor
    status: ApiCheckoutStatus
    client_secret: string
    url: string
    expires_at: string
    success_url: string
    return_url: string | null
    embed_origin: string | null
    amount: number
    seats?: number | null
    min_seats?: number | null
    max_seats?: number | null
    units: number | null
    min_units: number | null
    max_units: number | null
    discount_amount: number
    net_amount: number
    tax_amount: number | null
    tax_behavior: ApiTaxBehavior | null
    total_amount: number
    currency: string
    allow_trial: boolean | null
    active_trial_interval: ApiTrialInterval | null
    active_trial_interval_count: number | null
    trial_end: string | null
    organization_id: string
    product_id: string | null
    discount_id: string | null
    allow_discount_codes: boolean
    require_billing_address: boolean
    is_discount_applicable: boolean
    is_free_product_price: boolean
    is_payment_required: boolean
    is_payment_setup_required: boolean
    is_payment_form_required: boolean
    customer_id: string | null
    is_business_customer: boolean
    customer_name: string | null
    customer_email: string | null
    customer_ip_address: string | null
    customer_billing_name: string | null
    customer_billing_address: ApiAddress | null
    customer_tax_id: string | null
    locale?: string | null
    payment_method_type: string | null
    payment_processor_metadata: {
      [key: string]: string
    }
    billing_address_fields: ApiCheckoutBillingAddressFields
    trial_interval: ApiTrialInterval | null
    trial_interval_count: number | null
    metadata: ApiMetadataOutputType
    external_customer_id: string | null
    products: ApiCheckoutProduct[]
    product: ApiCheckoutProduct | null
    product_price: ApiProductPrice | null
    prices: {
      [key: string]: ApiProductPrice[]
    } | null
    discount:
      | ApiCheckoutDiscountFixedOnceForeverDuration
      | ApiCheckoutDiscountFixedRepeatDuration
      | ApiCheckoutDiscountPercentageOnceForeverDuration
      | ApiCheckoutDiscountPercentageRepeatDuration
      | null
    subscription_id: string | null
    attached_custom_fields: ApiAttachedCustomField[] | null
    customer_metadata: {
      [key: string]: string | number | boolean
    }
  }
  type ApiCheckoutBillingAddressFields = {
    country: ApiBillingAddressFieldMode
    state: ApiBillingAddressFieldMode
    city: ApiBillingAddressFieldMode
    postal_code: ApiBillingAddressFieldMode
    line1: ApiBillingAddressFieldMode
    line2: ApiBillingAddressFieldMode
  }
  type ApiCheckoutCreate = ApiCheckoutProductsCreate | ApiCheckoutProductsExternalCreate
  type ApiCheckoutCreatedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "checkout.created"
    metadata: ApiCheckoutCreatedMetadata
  }
  type ApiCheckoutCreatedMetadata = {
    checkout_id: string
    checkout_status: string
    product_id?: string
  }
  type ApiCheckoutDiscountFixedOnceForeverDuration = {
    duration: ApiDiscountDuration
    type: ApiDiscountType
    amounts: {
      [key: string]: number
    }
    id: string
    name: string
    code: string | null
  }
  type ApiCheckoutDiscountFixedRepeatDuration = {
    duration: ApiDiscountDuration
    duration_in_months: number
    type: ApiDiscountType
    amounts: {
      [key: string]: number
    }
    id: string
    name: string
    code: string | null
  }
  type ApiCheckoutDiscountPercentageOnceForeverDuration = {
    duration: ApiDiscountDuration
    type: ApiDiscountType
    basis_points: number
    id: string
    name: string
    code: string | null
  }
  type ApiCheckoutDiscountPercentageRepeatDuration = {
    duration: ApiDiscountDuration
    duration_in_months: number
    type: ApiDiscountType
    basis_points: number
    id: string
    name: string
    code: string | null
  }
  type ApiCheckoutLink = {
    id: string
    created_at: string
    modified_at: string | null
    trial_interval: ApiTrialInterval | null
    trial_interval_count: number | null
    metadata: ApiMetadataOutputType
    payment_processor: ApiPaymentProcessor
    trial_payment_setup_required: boolean | null
    client_secret: string
    success_url: string | null
    return_url: string | null
    label: string | null
    allow_discount_codes: boolean
    require_billing_address: boolean
    discount_id: string | null
    seats: number | null
    units: number | null
    organization_id: string
    products: ApiCheckoutLinkProduct[]
    discount:
      | ApiDiscountFixedOnceForeverDurationBase
      | ApiDiscountFixedRepeatDurationBase
      | ApiDiscountPercentageOnceForeverDurationBase
      | ApiDiscountPercentageRepeatDurationBase
      | null
    url: string
  }
  type ApiCheckoutLinkCreateProducts = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    trial_interval?: ApiTrialInterval | null
    trial_interval_count?: number | null
    trial_payment_setup_required?: boolean | null
    payment_processor: "stripe"
    label?: string | null
    allow_discount_codes?: boolean
    require_billing_address?: boolean
    discount_id?: string | null
    seats?: number | null
    units?: number | null
    success_url?: string | null
    return_url?: string | null
    products: string[]
  }
  type ApiCheckoutLinkProduct = {
    metadata: ApiMetadataOutputType
    id: string
    created_at: string
    modified_at: string | null
    trial_interval: ApiTrialInterval | null
    trial_interval_count: number | null
    name: string
    description: string | null
    visibility: ApiProductVisibility
    recurring_interval: ApiRecurringInterval | null
    recurring_interval_count: number | null
    meter_interval: ApiRecurringInterval | null
    meter_interval_count: number | null
    is_recurring: boolean
    is_archived: boolean
    organization_id: string
    prices: ApiProductPrice[]
    benefits: ApiBenefitPublic[]
    medias: ApiProductMediaFileRead[]
  }
  type ApiCheckoutLinkSortProperty =
    | "created_at"
    | "-created_at"
    | "label"
    | "-label"
    | "success_url"
    | "-success_url"
    | "allow_discount_codes"
    | "-allow_discount_codes"
  type ApiCheckoutLinkUpdate = {
    trial_interval?: ApiTrialInterval | null
    trial_interval_count?: number | null
    metadata?: {
      [key: string]: string | number | boolean
    }
    trial_payment_setup_required?: boolean | null
    products?: string[]
    label?: string | null
    allow_discount_codes?: boolean
    require_billing_address?: boolean
    discount_id?: string | null
    seats?: number | null
    units?: number | null
    success_url?: string | null
    return_url?: string | null
  }
  type ApiCheckoutProduct = {
    id: string
    created_at: string
    modified_at: string | null
    trial_interval: ApiTrialInterval | null
    trial_interval_count: number | null
    name: string
    description: string | null
    visibility: ApiProductVisibility
    recurring_interval: ApiRecurringInterval | null
    recurring_interval_count: number | null
    meter_interval: ApiRecurringInterval | null
    meter_interval_count: number | null
    is_recurring: boolean
    is_archived: boolean
    organization_id: string
    catalog_id: string | null
    is_current: boolean
    prices: ApiProductPrice[]
    benefits: ApiBenefitPublic[]
    medias: ApiProductMediaFileRead[]
  }
  type ApiCheckoutProductsCreate = {
    trial_interval?: ApiTrialInterval | null
    trial_interval_count?: number | null
    metadata?: {
      [key: string]: string | number | boolean
    }
    custom_field_data?: {
      [key: string]: string | number | boolean | null
    }
    discount_id?: string | null
    allow_discount_codes?: boolean
    require_billing_address?: boolean
    amount?: number | null
    seats?: number | null
    min_seats?: number | null
    max_seats?: number | null
    units?: number | null
    min_units?: number | null
    max_units?: number | null
    allow_trial?: boolean
    customer_id?: string | null
    is_business_customer?: boolean
    external_customer_id?: string | null
    customer_name?: string | null
    customer_email?: string | null
    customer_ip_address?: string | null
    customer_billing_name?: string | null
    customer_billing_address?: ApiAddressInput | null
    customer_tax_id?: string | null
    customer_metadata?: {
      [key: string]: string | number | boolean
    }
    subscription_id?: string | null
    success_url?: string | null
    return_url?: string | null
    embed_origin?: string | null
    locale?: string | null
    currency?: ApiPresentmentCurrency | null
    products: string[]
    prices?: {
      [key: string]: (
        | ApiProductPriceFixedCreate
        | ApiProductPriceCustomCreate
        | ApiProductPriceSeatBasedCreate
        | ApiProductPriceUnitBasedCreate
        | ApiProductPriceMeteredUnitCreate
        | ApiProductPriceMeteredTiersCreate
      )[]
    } | null
  }
  type ApiCheckoutProductsExternalCreate = {
    trial_interval?: ApiTrialInterval | null
    trial_interval_count?: number | null
    metadata?: {
      [key: string]: string | number | boolean
    }
    custom_field_data?: {
      [key: string]: string | number | boolean | null
    }
    discount_id?: string | null
    allow_discount_codes?: boolean
    require_billing_address?: boolean
    amount?: number | null
    seats?: number | null
    min_seats?: number | null
    max_seats?: number | null
    units?: number | null
    min_units?: number | null
    max_units?: number | null
    allow_trial?: boolean
    customer_id?: string | null
    is_business_customer?: boolean
    external_customer_id?: string | null
    customer_name?: string | null
    customer_email?: string | null
    customer_ip_address?: string | null
    customer_billing_name?: string | null
    customer_billing_address?: ApiAddressInput | null
    customer_tax_id?: string | null
    customer_metadata?: {
      [key: string]: string | number | boolean
    }
    subscription_id?: string | null
    success_url?: string | null
    return_url?: string | null
    embed_origin?: string | null
    locale?: string | null
    currency?: ApiPresentmentCurrency | null
    external_products: string[]
    prices?: {
      [key: string]: (
        | ApiProductPriceFixedCreate
        | ApiProductPriceCustomCreate
        | ApiProductPriceSeatBasedCreate
        | ApiProductPriceUnitBasedCreate
        | ApiProductPriceMeteredUnitCreate
        | ApiProductPriceMeteredTiersCreate
      )[]
    } | null
  }
  type ApiCheckoutSortProperty = "created_at" | "-created_at" | "expires_at" | "-expires_at" | "status" | "-status"
  type ApiCheckoutStatus = "open" | "expired" | "confirmed" | "succeeded" | "failed"
  type ApiCheckoutUpdate = {
    custom_field_data?: {
      [key: string]: string | number | boolean | null
    }
    product_id?: string
    amount?: number
    seats?: number
    units?: number
    is_business_customer?: boolean
    customer_name?: string | null
    customer_email?: string | null
    customer_billing_name?: string | null
    customer_billing_address?: ApiAddressInput
    customer_tax_id?: string | null
    locale?: string | null
    trial_interval?: ApiTrialInterval | null
    trial_interval_count?: number | null
    metadata?: {
      [key: string]: string | number | boolean
    }
    external_product_id?: string
    currency?: ApiPresentmentCurrency
    discount_id?: string | null
    allow_discount_codes?: boolean
    require_billing_address?: boolean
    allow_trial?: boolean
    customer_ip_address?: string | null
    customer_metadata?: {
      [key: string]: string | number | boolean
    }
    success_url?: string | null
    return_url?: string | null
    embed_origin?: string | null
  }
  type ApiCostMetadata_Input = {
    amount: number | string
    currency: string
  }
  type ApiCostMetadata_Output = {
    amount: string
    currency: string
  }
  type ApiCountAggregation = {
    func?: "count"
  }
  type ApiCursorPagination = {
    has_next_page: boolean
  }
  type ApiCustomField =
    ApiCustomFieldText | ApiCustomFieldNumber | ApiCustomFieldDate | ApiCustomFieldCheckbox | ApiCustomFieldSelect
  type ApiCustomFieldCheckbox = {
    created_at: string
    modified_at: string | null
    id: string
    metadata: ApiMetadataOutputType
    type: "checkbox"
    slug: string
    name: string
    organization_id: string
    catalog_id: string | null
    is_current: boolean
    properties: ApiCustomFieldCheckboxProperties
  }
  type ApiCustomFieldCheckboxProperties = {
    form_label?: string
    form_help_text?: string
    form_placeholder?: string
  }
  type ApiCustomFieldCreate =
    | ApiCustomFieldCreateText
    | ApiCustomFieldCreateNumber
    | ApiCustomFieldCreateDate
    | ApiCustomFieldCreateCheckbox
    | ApiCustomFieldCreateSelect
  type ApiCustomFieldCreateCheckbox = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    type: "checkbox"
    slug: string
    name: string
    organization_id?: string | null
    properties: ApiCustomFieldCheckboxProperties
  }
  type ApiCustomFieldCreateDate = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    type: "date"
    slug: string
    name: string
    organization_id?: string | null
    properties: ApiCustomFieldDateProperties
  }
  type ApiCustomFieldCreateNumber = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    type: "number"
    slug: string
    name: string
    organization_id?: string | null
    properties: ApiCustomFieldNumberProperties
  }
  type ApiCustomFieldCreateSelect = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    type: "select"
    slug: string
    name: string
    organization_id?: string | null
    properties: ApiCustomFieldSelectProperties
  }
  type ApiCustomFieldCreateText = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    type: "text"
    slug: string
    name: string
    organization_id?: string | null
    properties: ApiCustomFieldTextProperties
  }
  type ApiCustomFieldDate = {
    created_at: string
    modified_at: string | null
    id: string
    metadata: ApiMetadataOutputType
    type: "date"
    slug: string
    name: string
    organization_id: string
    catalog_id: string | null
    is_current: boolean
    properties: ApiCustomFieldDateProperties
  }
  type ApiCustomFieldDateProperties = {
    form_label?: string
    form_help_text?: string
    form_placeholder?: string
    ge?: number
    le?: number
  }
  type ApiCustomFieldNumber = {
    created_at: string
    modified_at: string | null
    id: string
    metadata: ApiMetadataOutputType
    type: "number"
    slug: string
    name: string
    organization_id: string
    catalog_id: string | null
    is_current: boolean
    properties: ApiCustomFieldNumberProperties
  }
  type ApiCustomFieldNumberProperties = {
    form_label?: string
    form_help_text?: string
    form_placeholder?: string
    ge?: number
    le?: number
  }
  type ApiCustomFieldSelect = {
    created_at: string
    modified_at: string | null
    id: string
    metadata: ApiMetadataOutputType
    type: "select"
    slug: string
    name: string
    organization_id: string
    catalog_id: string | null
    is_current: boolean
    properties: ApiCustomFieldSelectProperties
  }
  type ApiCustomFieldSelectOption = {
    value: string
    label: string
  }
  type ApiCustomFieldSelectProperties = {
    form_label?: string
    form_help_text?: string
    form_placeholder?: string
    options: ApiCustomFieldSelectOption[]
  }
  type ApiCustomFieldSortProperty =
    "created_at" | "-created_at" | "slug" | "-slug" | "name" | "-name" | "type" | "-type"
  type ApiCustomFieldText = {
    created_at: string
    modified_at: string | null
    id: string
    metadata: ApiMetadataOutputType
    type: "text"
    slug: string
    name: string
    organization_id: string
    catalog_id: string | null
    is_current: boolean
    properties: ApiCustomFieldTextProperties
  }
  type ApiCustomFieldTextProperties = {
    form_label?: string
    form_help_text?: string
    form_placeholder?: string
    textarea?: boolean
    min_length?: number
    max_length?: number
  }
  type ApiCustomFieldType = "text" | "number" | "date" | "checkbox" | "select"
  type ApiCustomFieldUpdate =
    | ApiCustomFieldUpdateText
    | ApiCustomFieldUpdateNumber
    | ApiCustomFieldUpdateDate
    | ApiCustomFieldUpdateCheckbox
    | ApiCustomFieldUpdateSelect
  type ApiCustomFieldUpdateCheckbox = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    name?: string
    slug?: string
    type: "checkbox"
    properties?: ApiCustomFieldCheckboxProperties
  }
  type ApiCustomFieldUpdateDate = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    name?: string
    slug?: string
    type: "date"
    properties?: ApiCustomFieldDateProperties
  }
  type ApiCustomFieldUpdateNumber = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    name?: string
    slug?: string
    type: "number"
    properties?: ApiCustomFieldNumberProperties
  }
  type ApiCustomFieldUpdateSelect = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    name?: string
    slug?: string
    type: "select"
    properties?: ApiCustomFieldSelectProperties
  }
  type ApiCustomFieldUpdateText = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    name?: string
    slug?: string
    type: "text"
    properties?: ApiCustomFieldTextProperties
  }
  type ApiCustomer = ApiCustomerIndividual | ApiCustomerTeam
  type ApiCustomerCancellationReason =
    | "customer_service"
    | "low_quality"
    | "missing_features"
    | "switched_service"
    | "too_complex"
    | "too_expensive"
    | "unused"
    | "other"
  type ApiCustomerCreate = ApiCustomerIndividualCreate | ApiCustomerTeamCreate
  type ApiCustomerCreatedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "customer.created"
    metadata: ApiCustomerCreatedMetadata
  }
  type ApiCustomerCreatedMetadata = {
    customer_id: string
    customer_email: string | null
    customer_name: string | null
    customer_external_id: string | null
  }
  type ApiCustomerDeletedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "customer.deleted"
    metadata: ApiCustomerDeletedMetadata
  }
  type ApiCustomerDeletedMetadata = {
    customer_id: string
    customer_email: string | null
    customer_name: string | null
    customer_external_id: string | null
  }
  type ApiCustomerIndividual = {
    id: string
    created_at: string
    modified_at: string | null
    metadata: ApiMetadataOutputType
    external_id?: string | null
    email: string
    email_verified: boolean
    type: "individual"
    name: string | null
    billing_name: string | null
    billing_address: ApiAddress | null
    tax_id: [string, ApiTaxIDFormat] | null
    locale?: string | null
    organization_id: string
    default_payment_method_id?: string | null
    deleted_at: string | null
    first_user_event_at: string | null
    avatar_url: string | null
  }
  type ApiCustomerIndividualCreate = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    external_id?: string | null
    name?: string | null
    billing_name?: string | null
    billing_address?: ApiAddressInput | null
    tax_id?: string | null
    locale?: string | null
    organization_id?: string | null
    owner?: ApiMemberOwnerCreate | null
    type?: "individual"
    email: string
  }
  type ApiCustomerMeter = {
    id: string
    created_at: string
    modified_at: string | null
    customer_id: string
    meter_id: string
    consumed_units: number
    credited_units: number
    balance: number
    customer: ApiCustomer
    meter: ApiMeter
  }
  type ApiCustomerMeterCreditsExternalIDCreate = {
    units: number
    rollover?: boolean
    external_id?: string | null
    external_customer_id: string
    external_meter_id: string
  }
  type ApiCustomerMeterCreditsIDCreate = {
    units: number
    rollover?: boolean
    external_id?: string | null
    customer_id: string
    meter_id: string
  }
  type ApiCustomerMeterSortProperty =
    | "created_at"
    | "-created_at"
    | "modified_at"
    | "-modified_at"
    | "customer_id"
    | "-customer_id"
    | "customer_name"
    | "-customer_name"
    | "meter_id"
    | "-meter_id"
    | "meter_name"
    | "-meter_name"
    | "consumed_units"
    | "-consumed_units"
    | "credited_units"
    | "-credited_units"
    | "balance"
    | "-balance"
  type ApiCustomerPaymentMethodCard = {
    id: string
    created_at: string
    modified_at: string | null
    processor: ApiPaymentProcessor
    customer_id: string
    type: "card"
    method_metadata: ApiPaymentMethodCardMetadata
    is_default: boolean
  }
  type ApiCustomerPaymentMethodGeneric = {
    id: string
    created_at: string
    modified_at: string | null
    processor: ApiPaymentProcessor
    customer_id: string
    type: string
    is_default: boolean
  }
  type ApiCustomerPaymentMethodKrCard = {
    id: string
    created_at: string
    modified_at: string | null
    processor: ApiPaymentProcessor
    customer_id: string
    type: "kr_card"
    method_metadata: ApiPaymentMethodKrCardMetadata
    is_default: boolean
  }
  type ApiCustomerPortalCustomerSettings = {
    allow_email_change?: boolean
  }
  type ApiCustomerPortalSubscriptionSettings = {
    update_seats: boolean
    update_plan: boolean
    update_units?: boolean
    pause?: boolean
  }
  type ApiCustomerPortalUsageSettings = {
    show: boolean
  }
  type ApiCustomerSeat = {
    created_at: string
    modified_at: string | null
    id: string
    subscription_id: string | null
    order_id: string | null
    status: ApiSeatStatus
    customer_id: string | null
    member_id: string | null
    member: ApiMember | null
    email: string | null
    customer_email: string | null
    invitation_token_expires_at: string | null
    claimed_at: string | null
    revoked_at: string | null
    seat_metadata: {
      [key: string]: unknown
    } | null
  }
  type ApiCustomerSession = {
    created_at: string
    modified_at: string | null
    id: string
    token: string
    expires_at: string
    return_url: string | null
    customer_portal_url: string
    customer_id: string
    customer: ApiCustomer
  }
  type ApiCustomerSessionCustomerExternalIDCreate = {
    member_id?: string | null
    external_member_id?: string | null
    return_url?: string | null
    external_customer_id: string
  }
  type ApiCustomerSessionCustomerIDCreate = {
    member_id?: string | null
    external_member_id?: string | null
    return_url?: string | null
    customer_id: string
  }
  type ApiCustomerSortProperty = "created_at" | "-created_at" | "email" | "-email" | "name" | "-name"
  type ApiCustomerState = ApiCustomerStateIndividual | ApiCustomerStateTeam
  type ApiCustomerStateBenefitGrant = {
    id: string
    created_at: string
    modified_at: string | null
    granted_at: string
    benefit_id: string
    external_benefit_id: string | null
    member_id: string | null
    external_member_id: string | null
    benefit_type: ApiBenefitType
    benefit_metadata: ApiMetadataOutputType
    properties:
      | ApiBenefitGrantDiscordProperties
      | ApiBenefitGrantGitHubRepositoryProperties
      | ApiBenefitGrantDownloadablesProperties
      | ApiBenefitGrantLicenseKeysProperties
      | ApiBenefitGrantCustomProperties
      | ApiBenefitGrantFeatureFlagProperties
      | ApiBenefitGrantSlackSharedChannelProperties
  }
  type ApiCustomerStateIndividual = {
    id: string
    created_at: string
    modified_at: string | null
    metadata: ApiMetadataOutputType
    external_id?: string | null
    email: string
    email_verified: boolean
    type: "individual"
    name: string | null
    billing_name: string | null
    billing_address: ApiAddress | null
    tax_id: [string, ApiTaxIDFormat] | null
    locale?: string | null
    organization_id: string
    default_payment_method_id?: string | null
    deleted_at: string | null
    first_user_event_at: string | null
    avatar_url: string | null
    active_subscriptions: ApiCustomerStateSubscription[]
    granted_benefits: ApiCustomerStateBenefitGrant[]
    active_meters: ApiCustomerStateMeter[]
  }
  type ApiCustomerStateMeter = {
    id: string
    created_at: string
    modified_at: string | null
    meter_id: string
    external_meter_id: string | null
    consumed_units: number
    credited_units: number
    balance: number
  }
  type ApiCustomerStateSubscription = {
    id: string
    created_at: string
    modified_at: string | null
    custom_field_data?: {
      [key: string]: string | number | boolean | null
    }
    metadata: ApiMetadataOutputType
    status: "active" | "trialing"
    amount: number
    currency: string
    recurring_interval: ApiRecurringInterval
    current_period_start: string
    current_period_end: string
    trial_start: string | null
    trial_end: string | null
    cancel_at_period_end: boolean
    canceled_at: string | null
    started_at: string
    ends_at: string | null
    product_id: string
    external_product_id: string | null
    discount_id: string | null
    seats: number | null
    units: number | null
    meters: ApiCustomerStateSubscriptionMeter[]
  }
  type ApiCustomerStateSubscriptionMeter = {
    created_at: string
    modified_at: string | null
    id: string
    consumed_units: number
    credited_units: number
    amount: number
    meter_id: string
  }
  type ApiCustomerStateTeam = {
    id: string
    created_at: string
    modified_at: string | null
    metadata: ApiMetadataOutputType
    external_id?: string | null
    email?: string | null
    email_verified: boolean
    type: "team"
    name: string | null
    billing_name: string | null
    billing_address: ApiAddress | null
    tax_id: [string, ApiTaxIDFormat] | null
    locale?: string | null
    organization_id: string
    default_payment_method_id?: string | null
    deleted_at: string | null
    first_user_event_at: string | null
    avatar_url: string | null
    active_subscriptions: ApiCustomerStateSubscription[]
    granted_benefits: ApiCustomerStateBenefitGrant[]
    active_meters: ApiCustomerStateMeter[]
  }
  type ApiCustomerTeam = {
    id: string
    created_at: string
    modified_at: string | null
    metadata: ApiMetadataOutputType
    external_id?: string | null
    email?: string | null
    email_verified: boolean
    type: "team"
    name: string | null
    billing_name: string | null
    billing_address: ApiAddress | null
    tax_id: [string, ApiTaxIDFormat] | null
    locale?: string | null
    organization_id: string
    default_payment_method_id?: string | null
    deleted_at: string | null
    first_user_event_at: string | null
    avatar_url: string | null
  }
  type ApiCustomerTeamCreate = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    external_id?: string | null
    name?: string | null
    billing_name?: string | null
    billing_address?: ApiAddressInput | null
    tax_id?: string | null
    locale?: string | null
    organization_id?: string | null
    owner?: ApiMemberOwnerCreate | null
    type: "team"
    email?: string | null
  }
  type ApiCustomerType = "individual" | "team"
  type ApiCustomerUpdate = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    email?: string
    name?: string | null
    billing_name?: string | null
    billing_address?: ApiAddressInput
    tax_id?: string | null
    locale?: string | null
    external_id?: string
    type?: ApiCustomerType
  }
  type ApiCustomerUpdateExternalID = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    email?: string
    name?: string | null
    billing_name?: string | null
    billing_address?: ApiAddressInput
    tax_id?: string | null
    locale?: string | null
  }
  type ApiCustomerUpdatedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "customer.updated"
    metadata: ApiCustomerUpdatedMetadata
  }
  type ApiCustomerUpdatedFields = {
    name?: string | null
    billing_name?: string | null
    email?: string | null
    billing_address?: ApiAddressDict | null
    tax_id?: string | null
    metadata?: {
      [key: string]: string | number | boolean
    } | null
  }
  type ApiCustomerUpdatedMetadata = {
    customer_id: string
    customer_email: string | null
    customer_name: string | null
    customer_external_id: string | null
    updated_fields: ApiCustomerUpdatedFields
  }
  type ApiDiscount =
    | ApiDiscountFixedOnceForeverDuration
    | ApiDiscountFixedRepeatDuration
    | ApiDiscountPercentageOnceForeverDuration
    | ApiDiscountPercentageRepeatDuration
  type ApiDiscountCreate = ApiDiscountFixedCreate | ApiDiscountPercentageCreate
  type ApiDiscountDuration = "once" | "forever" | "repeating"
  type ApiDiscountFixedCreate = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    name: string
    code?: string | null
    starts_at?: string | null
    ends_at?: string | null
    max_redemptions?: number | null
    max_redemptions_per_customer?: number | null
    products?: string[] | null
    organization_id?: string | null
    type?: "fixed"
    duration: ApiDiscountDuration
    duration_in_months?: number | null
    amounts: {
      [key: string]: number
    }
  }
  type ApiDiscountFixedOnceForeverDuration = {
    duration: ApiDiscountDuration
    type: ApiDiscountType
    amounts: {
      [key: string]: number
    }
    created_at: string
    modified_at: string | null
    id: string
    metadata: ApiMetadataOutputType
    name: string
    code: string | null
    starts_at: string | null
    ends_at: string | null
    max_redemptions: number | null
    max_redemptions_per_customer: number | null
    redemptions_count: number
    organization_id: string
    products: ApiDiscountProduct[]
  }
  type ApiDiscountFixedOnceForeverDurationBase = {
    duration: ApiDiscountDuration
    type: ApiDiscountType
    amounts: {
      [key: string]: number
    }
    created_at: string
    modified_at: string | null
    id: string
    metadata: ApiMetadataOutputType
    name: string
    code: string | null
    starts_at: string | null
    ends_at: string | null
    max_redemptions: number | null
    max_redemptions_per_customer: number | null
    redemptions_count: number
    organization_id: string
  }
  type ApiDiscountFixedRepeatDuration = {
    duration: ApiDiscountDuration
    duration_in_months: number
    type: ApiDiscountType
    amounts: {
      [key: string]: number
    }
    created_at: string
    modified_at: string | null
    id: string
    metadata: ApiMetadataOutputType
    name: string
    code: string | null
    starts_at: string | null
    ends_at: string | null
    max_redemptions: number | null
    max_redemptions_per_customer: number | null
    redemptions_count: number
    organization_id: string
    products: ApiDiscountProduct[]
  }
  type ApiDiscountFixedRepeatDurationBase = {
    duration: ApiDiscountDuration
    duration_in_months: number
    type: ApiDiscountType
    amounts: {
      [key: string]: number
    }
    created_at: string
    modified_at: string | null
    id: string
    metadata: ApiMetadataOutputType
    name: string
    code: string | null
    starts_at: string | null
    ends_at: string | null
    max_redemptions: number | null
    max_redemptions_per_customer: number | null
    redemptions_count: number
    organization_id: string
  }
  type ApiDiscountPercentageCreate = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    name: string
    code?: string | null
    starts_at?: string | null
    ends_at?: string | null
    max_redemptions?: number | null
    max_redemptions_per_customer?: number | null
    products?: string[] | null
    organization_id?: string | null
    type?: "percentage"
    duration: ApiDiscountDuration
    duration_in_months?: number | null
    basis_points: number
  }
  type ApiDiscountPercentageOnceForeverDuration = {
    duration: ApiDiscountDuration
    type: ApiDiscountType
    basis_points: number
    created_at: string
    modified_at: string | null
    id: string
    metadata: ApiMetadataOutputType
    name: string
    code: string | null
    starts_at: string | null
    ends_at: string | null
    max_redemptions: number | null
    max_redemptions_per_customer: number | null
    redemptions_count: number
    organization_id: string
    products: ApiDiscountProduct[]
  }
  type ApiDiscountPercentageOnceForeverDurationBase = {
    duration: ApiDiscountDuration
    type: ApiDiscountType
    basis_points: number
    created_at: string
    modified_at: string | null
    id: string
    metadata: ApiMetadataOutputType
    name: string
    code: string | null
    starts_at: string | null
    ends_at: string | null
    max_redemptions: number | null
    max_redemptions_per_customer: number | null
    redemptions_count: number
    organization_id: string
  }
  type ApiDiscountPercentageRepeatDuration = {
    duration: ApiDiscountDuration
    duration_in_months: number
    type: ApiDiscountType
    basis_points: number
    created_at: string
    modified_at: string | null
    id: string
    metadata: ApiMetadataOutputType
    name: string
    code: string | null
    starts_at: string | null
    ends_at: string | null
    max_redemptions: number | null
    max_redemptions_per_customer: number | null
    redemptions_count: number
    organization_id: string
    products: ApiDiscountProduct[]
  }
  type ApiDiscountPercentageRepeatDurationBase = {
    duration: ApiDiscountDuration
    duration_in_months: number
    type: ApiDiscountType
    basis_points: number
    created_at: string
    modified_at: string | null
    id: string
    metadata: ApiMetadataOutputType
    name: string
    code: string | null
    starts_at: string | null
    ends_at: string | null
    max_redemptions: number | null
    max_redemptions_per_customer: number | null
    redemptions_count: number
    organization_id: string
  }
  type ApiDiscountProduct = {
    metadata: ApiMetadataOutputType
    id: string
    created_at: string
    modified_at: string | null
    trial_interval: ApiTrialInterval | null
    trial_interval_count: number | null
    name: string
    description: string | null
    visibility: ApiProductVisibility
    recurring_interval: ApiRecurringInterval | null
    recurring_interval_count: number | null
    meter_interval: ApiRecurringInterval | null
    meter_interval_count: number | null
    is_recurring: boolean
    is_archived: boolean
    organization_id: string
  }
  type ApiDiscountSortProperty =
    | "created_at"
    | "-created_at"
    | "name"
    | "-name"
    | "code"
    | "-code"
    | "redemptions_count"
    | "-redemptions_count"
    | "ends_at"
    | "-ends_at"
  type ApiDiscountType = "fixed" | "percentage"
  type ApiDiscountUpdate = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    name?: string
    code?: string | null
    starts_at?: string | null
    ends_at?: string | null
    max_redemptions?: number | null
    max_redemptions_per_customer?: number | null
    duration?: ApiDiscountDuration
    duration_in_months?: number
    type?: ApiDiscountType
    amounts?: {
      [key: string]: number
    }
    basis_points?: number
    products?: string[]
  }
  type ApiDispute = {
    created_at: string
    modified_at: string | null
    id: string
    status: ApiDisputeStatus
    resolved: boolean
    closed: boolean
    amount: number
    tax_amount: number
    currency: string
    reason: string | null
    evidence_due_by: string | null
    past_due: boolean
    order_id: string
    payment_id: string
    customer: ApiDisputeCustomer
    case_id: string | null
    evidence_requirements: ApiDisputeEvidenceRequirement[]
  }
  type ApiDisputeCustomer = {
    id: string
    created_at: string
    modified_at: string | null
    metadata: ApiMetadataOutputType
    external_id?: string | null
    email?: string | null
    email_verified: boolean
    type: ApiCustomerType
    name: string | null
    billing_name: string | null
    billing_address: ApiAddress | null
    tax_id: [string, ApiTaxIDFormat] | null
    locale?: string | null
    organization_id: string
    default_payment_method_id?: string | null
    deleted_at: string | null
    first_user_event_at: string | null
    avatar_url: string | null
  }
  type ApiDisputeEvidenceField =
    | "access_activity_log"
    | "cancellation_policy"
    | "cancellation_policy_disclosure"
    | "cancellation_rebuttal"
    | "customer_communication"
    | "customer_email_address"
    | "customer_name"
    | "customer_purchase_ip"
    | "duplicate_charge_documentation"
    | "duplicate_charge_explanation"
    | "product_description"
    | "refund_policy"
    | "refund_policy_disclosure"
    | "refund_refusal_explanation"
    | "uncategorized_file"
    | "uncategorized_text"
  type ApiDisputeEvidenceKind = "text" | "file"
  type ApiDisputeEvidenceRequirement = {
    field: ApiDisputeEvidenceField
    kind: ApiDisputeEvidenceKind
    source: ApiDisputeEvidenceSource
  }
  type ApiDisputeEvidenceSource = "merchant" | "platform"
  type ApiDisputeSortProperty = "created_at" | "-created_at" | "amount" | "-amount"
  type ApiDisputeStatus = "prevented" | "early_warning" | "needs_response" | "under_review" | "lost" | "won"
  type ApiDownloadableFileCreate = {
    organization_id?: string | null
    name: string
    mime_type: string
    size: number
    checksum_sha256_base64?: string | null
    upload: ApiS3FileCreateMultipart
    service: "downloadable"
    version?: string | null
  }
  type ApiDownloadableFileRead = {
    id: string
    organization_id: string
    name: string
    path: string
    mime_type: string
    size: number
    storage_version: string | null
    checksum_etag: string | null
    checksum_sha256_base64: string | null
    checksum_sha256_hex: string | null
    last_modified_at: string | null
    version: string | null
    service: "downloadable"
    is_uploaded: boolean
    created_at: string
    flagged_malicious_at: string | null
    size_readable: string
  }
  type ApiEvent = ApiSystemEvent | ApiUserEvent
  type ApiEventCreateCustomer = {
    timestamp?: string
    name: string
    organization_id?: string | null
    external_id?: string | null
    parent_id?: string | null
    metadata?: ApiEventMetadataInput
    customer_id: string
    member_id?: string | null
  }
  type ApiEventCreateExternalCustomer = {
    timestamp?: string
    name: string
    organization_id?: string | null
    external_id?: string | null
    parent_id?: string | null
    metadata?: ApiEventMetadataInput
    external_customer_id: string
    external_member_id?: string | null
  }
  type ApiEventMetadataInput = {
    _cost?: ApiCostMetadata_Input
    _llm?: ApiLLMMetadata
    [key: string]: string | number | boolean | ApiCostMetadata_Input | ApiLLMMetadata | undefined
  }
  type ApiEventMetadataOutput = {
    _cost?: ApiCostMetadata_Output
    _llm?: ApiLLMMetadata
    [key: string]: string | number | boolean | ApiCostMetadata_Output | ApiLLMMetadata | undefined
  }
  type ApiEventName = {
    name: string
    label: string
    source: ApiEventSource
    occurrences: number
    first_seen: string
    last_seen: string
  }
  type ApiEventNamesSortProperty =
    "name" | "-name" | "occurrences" | "-occurrences" | "first_seen" | "-first_seen" | "last_seen" | "-last_seen"
  type ApiEventSortProperty = "timestamp" | "-timestamp"
  type ApiEventSource = "system" | "user"
  type ApiEventType = {
    created_at: string
    modified_at: string | null
    id: string
    name: string
    label: string
    label_property_selector?: string | null
    organization_id: string
  }
  type ApiEventTypeUpdate = {
    label: string
    label_property_selector?: string | null
  }
  type ApiEventTypeWithStats = {
    id?: string | null
    created_at?: string | null
    modified_at?: string | null
    name: string
    label: string
    label_property_selector?: string | null
    organization_id: string
    source: ApiEventSource
    occurrences: number
    first_seen: string
    last_seen: string
  }
  type ApiEventTypesSortProperty =
    | "name"
    | "-name"
    | "label"
    | "-label"
    | "occurrences"
    | "-occurrences"
    | "first_seen"
    | "-first_seen"
    | "last_seen"
    | "-last_seen"
  type ApiEventsIngest = {
    events: (ApiEventCreateCustomer | ApiEventCreateExternalCustomer)[]
  }
  type ApiEventsIngestResponse = {
    inserted: number
    duplicates?: number
  }
  type ApiExistingProductPrice = {
    id: string
  }
  type ApiFileCreate =
    | ApiDownloadableFileCreate
    | ApiProductMediaFileCreate
    | ApiOrganizationAvatarFileCreate
    | ApiSupportCaseAttachmentFileCreate
  type ApiFilePatch = {
    name?: string
    version?: string
  }
  type ApiFileRead =
    ApiDownloadableFileRead | ApiProductMediaFileRead | ApiOrganizationAvatarFileRead | ApiSupportCaseAttachmentFileRead
  type ApiFileServiceTypes = "downloadable" | "product_media" | "organization_avatar" | "support_case_attachment"
  type ApiFileUpload = {
    id: string
    organization_id: string
    name: string
    path: string
    mime_type: string
    size: number
    storage_version: string | null
    checksum_etag: string | null
    checksum_sha256_base64: string | null
    checksum_sha256_hex: string | null
    last_modified_at: string | null
    upload: ApiS3FileUploadMultipart
    version: string | null
    is_uploaded?: boolean
    service: ApiFileServiceTypes
    size_readable: string
  }
  type ApiFileUploadCompleted = {
    id: string
    path: string
    parts: ApiS3FileUploadCompletedPart[]
  }
  type ApiFilter = {
    conjunction: ApiFilterConjunction
    clauses: (ApiFilterClause | ApiFilter)[]
  }
  type ApiFilterClause = {
    property: string
    operator: ApiFilterOperator
    value: string | number | boolean
  }
  type ApiFilterConjunction = "and" | "or"
  type ApiFilterOperator = "eq" | "ne" | "gt" | "gte" | "lt" | "lte" | "like" | "not_like"
  type ApiGenericPayment = {
    created_at: string
    modified_at: string | null
    id: string
    processor: ApiPaymentProcessor
    status: ApiPaymentStatus
    amount: number
    currency: string
    method: string
    trigger: ApiPaymentTrigger | null
    decline_reason: string | null
    decline_message: string | null
    organization_id: string
    checkout_id: string | null
    order_id: string | null
    processor_metadata?: {
      [key: string]: unknown
    }
  }
  type ApiGrantedLicenseKey = {
    id: string
    created_at: string
    modified_at: string | null
    organization_id: string
    customer_id: string
    customer: ApiLicenseKeyCustomer
    member_id: string | null
    member: ApiLicenseKeyMember | null
    benefit_id: string
    key: string
    display_key: string
    status: "granted"
    limit_activations: number | null
    usage: number
    limit_usage: number | null
    validations: number
    last_validated_at: string | null
    expires_at: string | null
    subscription_id: string | null
    subscription: ApiLicenseKeySubscription | null
    order_id: string | null
    order: ApiLicenseKeyOrder | null
  }
  type ApiKrCardPayment = {
    created_at: string
    modified_at: string | null
    id: string
    processor: ApiPaymentProcessor
    status: ApiPaymentStatus
    amount: number
    currency: string
    method: "kr_card"
    trigger: ApiPaymentTrigger | null
    decline_reason: string | null
    decline_message: string | null
    organization_id: string
    checkout_id: string | null
    order_id: string | null
    processor_metadata?: {
      [key: string]: unknown
    }
    method_metadata: ApiKrCardPaymentMetadata
  }
  type ApiKrCardPaymentMetadata = {
    brand: string | null
    last4: string | null
  }
  type ApiLLMMetadata = {
    vendor: string
    model: string
    prompt?: string | null
    response?: string | null
    input_tokens: number
    uncached_input_tokens?: number
    cache_read_input_tokens?: number
    cache_write_input_tokens?: number
    cache_write_1h_input_tokens?: number
    cached_input_tokens?: number
    output_tokens: number
    reasoning_output_tokens?: number
    total_tokens: number
  }
  type ApiLicenseKeyActivate = {
    key: string
    organization_id: string
    label: string
    conditions?: {
      [key: string]: string | number | boolean
    }
    meta?: {
      [key: string]: string | number | boolean
    }
  }
  type ApiLicenseKeyActivationBase = {
    id: string
    license_key_id: string
    label: string
    meta: {
      [key: string]: string | number | boolean
    }
    created_at: string
    modified_at: string | null
  }
  type ApiLicenseKeyActivationCreated = {
    id: string
    license_key_id: string
    label: string
    meta: {
      [key: string]: string | number | boolean
    }
    created_at: string
    modified_at: string | null
    license_key: ApiGrantedLicenseKey
  }
  type ApiLicenseKeyActivationRead = {
    id: string
    license_key_id: string
    label: string
    meta: {
      [key: string]: string | number | boolean
    }
    created_at: string
    modified_at: string | null
    license_key: ApiLicenseKeyRead
  }
  type ApiLicenseKeyCustomer = {
    id: string
    created_at: string
    modified_at: string | null
    metadata: ApiMetadataOutputType
    external_id?: string | null
    email?: string | null
    email_verified: boolean
    type: ApiCustomerType
    name: string | null
    billing_name: string | null
    billing_address: ApiAddress | null
    tax_id: [string, ApiTaxIDFormat] | null
    locale?: string | null
    organization_id: string
    default_payment_method_id?: string | null
    deleted_at: string | null
    first_user_event_at: string | null
    avatar_url: string | null
  }
  type ApiLicenseKeyDeactivate = {
    key: string
    organization_id: string
    activation_id: string
  }
  type ApiLicenseKeyMember = {
    id: string
    email: string
    external_id: string | null
  }
  type ApiLicenseKeyOrder = {
    id: string
    created_at: string
    status: ApiOrderStatus
    paid: boolean
  }
  type ApiLicenseKeyRead = {
    id: string
    created_at: string
    modified_at: string | null
    organization_id: string
    customer_id: string
    customer: ApiLicenseKeyCustomer
    member_id: string | null
    member: ApiLicenseKeyMember | null
    benefit_id: string
    key: string
    display_key: string
    status: ApiLicenseKeyStatus
    limit_activations: number | null
    usage: number
    limit_usage: number | null
    validations: number
    last_validated_at: string | null
    expires_at: string | null
  }
  type ApiLicenseKeyStatus = "granted" | "revoked" | "disabled"
  type ApiLicenseKeySubscription = {
    id: string
    status: ApiSubscriptionStatus
    current_period_start: string
    current_period_end: string
    cancel_at_period_end: boolean
    ends_at: string | null
  }
  type ApiLicenseKeyUpdate = {
    status?: ApiLicenseKeyStatus
    usage?: number
    limit_activations?: number | null
    limit_usage?: number | null
    expires_at?: string | null
  }
  type ApiLicenseKeyValidate = {
    key: string
    organization_id: string
    activation_id?: string
    benefit_id?: string
    external_benefit_id?: string
    customer_id?: string
    external_customer_id?: string
    increment_usage?: number
    conditions?: {
      [key: string]: string | number | boolean
    }
  }
  type ApiLicenseKeyWithActivations = {
    id: string
    created_at: string
    modified_at: string | null
    organization_id: string
    customer_id: string
    customer: ApiLicenseKeyCustomer
    member_id: string | null
    member: ApiLicenseKeyMember | null
    benefit_id: string
    key: string
    display_key: string
    status: ApiLicenseKeyStatus
    limit_activations: number | null
    usage: number
    limit_usage: number | null
    validations: number
    last_validated_at: string | null
    expires_at: string | null
    activations: ApiLicenseKeyActivationBase[]
  }
  type ApiListResourceWithCursorPagination_Event_ = {
    items: ApiEvent[]
    pagination: ApiCursorPagination
  }
  type ApiListResource_BenefitDownloadableFile_ = {
    items: ApiBenefitDownloadableFile[]
    pagination: ApiPagination
  }
  type ApiListResource_BenefitGrant_ = {
    items: ApiBenefitGrant[]
    pagination: ApiPagination
  }
  type ApiListResource_Benefit_ = {
    items: ApiBenefit[]
    pagination: ApiPagination
  }
  type ApiListResource_CheckoutLink_ = {
    items: ApiCheckoutLink[]
    pagination: ApiPagination
  }
  type ApiListResource_Checkout_ = {
    items: ApiCheckout[]
    pagination: ApiPagination
  }
  type ApiListResource_CustomField_ = {
    items: ApiCustomField[]
    pagination: ApiPagination
  }
  type ApiListResource_CustomerMeter_ = {
    items: ApiCustomerMeter[]
    pagination: ApiPagination
  }
  type ApiListResource_Customer_ = {
    items: ApiCustomer[]
    pagination: ApiPagination
  }
  type ApiListResource_Discount_ = {
    items: ApiDiscount[]
    pagination: ApiPagination
  }
  type ApiListResource_Dispute_ = {
    items: ApiDispute[]
    pagination: ApiPagination
  }
  type ApiListResource_EventName_ = {
    items: ApiEventName[]
    pagination: ApiPagination
  }
  type ApiListResource_EventTypeWithStats_ = {
    items: ApiEventTypeWithStats[]
    pagination: ApiPagination
  }
  type ApiListResource_Event_ = {
    items: ApiEvent[]
    pagination: ApiPagination
  }
  type ApiListResource_FileRead_ = {
    items: ApiFileRead[]
    pagination: ApiPagination
  }
  type ApiListResource_LicenseKeyRead_ = {
    items: ApiLicenseKeyRead[]
    pagination: ApiPagination
  }
  type ApiListResource_Member_ = {
    items: ApiMember[]
    pagination: ApiPagination
  }
  type ApiListResource_Meter_ = {
    items: ApiMeter[]
    pagination: ApiPagination
  }
  type ApiListResource_Order_ = {
    items: ApiOrder[]
    pagination: ApiPagination
  }
  type ApiListResource_OrganizationDomain_ = {
    items: ApiOrganizationDomain[]
    pagination: ApiPagination
  }
  type ApiListResource_Organization_ = {
    items: ApiOrganization[]
    pagination: ApiPagination
  }
  type ApiListResource_PaymentMethod_ = {
    items: ApiPaymentMethod[]
    pagination: ApiPagination
  }
  type ApiListResource_Payment_ = {
    items: ApiPayment[]
    pagination: ApiPagination
  }
  type ApiListResource_Product_ = {
    items: ApiProduct[]
    pagination: ApiPagination
  }
  type ApiListResource_Refund_ = {
    items: ApiRefund[]
    pagination: ApiPagination
  }
  type ApiListResource_Subscription_ = {
    items: ApiSubscription[]
    pagination: ApiPagination
  }
  type ApiListResource_WebhookDelivery_ = {
    items: ApiWebhookDelivery[]
    pagination: ApiPagination
  }
  type ApiListResource_WebhookEndpoint_ = {
    items: ApiWebhookEndpoint[]
    pagination: ApiPagination
  }
  type ApiMember = {
    id: string
    created_at: string
    modified_at: string | null
    customer_id: string
    email: string
    name: string | null
    external_id: string | null
    role: ApiMemberRole
  }
  type ApiMemberCreateFromCustomer = {
    email: string
    name?: string | null
    external_id?: string | null
    role?: "member" | "billing_manager"
  }
  type ApiMemberOwnerCreate = {
    email: string
    name?: string | null
    external_id?: string | null
  }
  type ApiMemberRole = "owner" | "billing_manager" | "member"
  type ApiMemberSortProperty = "created_at" | "-created_at"
  type ApiMemberUpdate = {
    name?: string
    email?: string
    role?: ApiMemberRole
  }
  type ApiMetadataOutputType = {
    [key: string]: string | number | boolean
  }
  type ApiMetadataQuery = {
    [key: string]: string | number | boolean | string[] | number[] | boolean[]
  } | null
  type ApiMeter = {
    external_id: string | null
    metadata: ApiMetadataOutputType
    created_at: string
    modified_at: string | null
    id: string
    name: string
    unit: ApiMeterUnit
    custom_label?: string | null
    custom_multiplier?: number | null
    filter: ApiFilter
    aggregation: ApiCountAggregation | ApiPropertyAggregation | ApiUniqueAggregation
    organization_id: string
    archived_at?: string | null
    catalog_id: string | null
    is_current: boolean
  }
  type ApiMeterCreate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    name: string
    unit?: ApiMeterUnit
    custom_label?: string | null
    custom_multiplier?: number | null
    filter: ApiFilter
    aggregation: ApiCountAggregation | ApiPropertyAggregation | ApiUniqueAggregation
    organization_id?: string | null
  }
  type ApiMeterCreditEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "meter.credited"
    metadata: ApiMeterCreditedMetadata
  }
  type ApiMeterCreditedMetadata = {
    meter_id: string
    units: number
    rollover: boolean
    reason?: "benefit" | "manual" | "meter_version_change" | "overdraft"
    from_meter_id?: string
    subscription_id?: string
    catalog_migration_id?: string
  }
  type ApiMeterQuantities = {
    quantities: ApiMeterQuantity[]
    total: number
  }
  type ApiMeterQuantity = {
    timestamp: string
    quantity: number
  }
  type ApiMeterResetEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "meter.reset"
    metadata: ApiMeterResetMetadata
  }
  type ApiMeterResetMetadata = {
    meter_id: string
    to_meter_id?: string
  }
  type ApiMeterSortProperty = "created_at" | "-created_at" | "name" | "-name"
  type ApiMeterUnit = "scalar" | "token" | "custom"
  type ApiMeterUpdate = {
    external_id?: string | null
    metadata?: {
      [key: string]: string | number | boolean
    }
    name?: string
    unit?: ApiMeterUnit
    custom_label?: string | null
    custom_multiplier?: number | null
    filter?: ApiFilter
    aggregation?: ApiCountAggregation | ApiPropertyAggregation | ApiUniqueAggregation
    is_archived?: boolean
  }
  type ApiMetric = {
    slug: string
    display_name: string
    type: ApiMetricType
  }
  type ApiMetricPeriod = {
    timestamp: string
    active_subscriptions?: number | null
    committed_subscriptions?: number | null
    monthly_recurring_revenue?: number | null
    trial_monthly_recurring_revenue?: number | null
    committed_monthly_recurring_revenue?: number | null
    trial_committed_monthly_recurring_revenue?: number | null
    average_revenue_per_user?: number | null
    checkouts?: number | null
    succeeded_checkouts?: number | null
    churned_subscriptions?: number | null
    churn_rate?: number | null
    seats_total?: number | null
    seats_claimed?: number | null
    seats_pending?: number | null
    seat_customers?: number | null
    new_seat_customers?: number | null
    churned_seat_customers?: number | null
    orders?: number | null
    revenue?: number | null
    net_revenue?: number | null
    cumulative_revenue?: number | null
    net_cumulative_revenue?: number | null
    costs?: number | null
    cumulative_costs?: number | null
    average_order_value?: number | null
    net_average_order_value?: number | null
    cost_per_user?: number | null
    active_user_by_event?: number | null
    one_time_products?: number | null
    one_time_products_revenue?: number | null
    one_time_products_net_revenue?: number | null
    new_subscriptions?: number | null
    new_subscriptions_revenue?: number | null
    new_subscriptions_net_revenue?: number | null
    renewed_subscriptions?: number | null
    renewed_subscriptions_revenue?: number | null
    renewed_subscriptions_net_revenue?: number | null
    canceled_subscriptions?: number | null
    canceled_subscriptions_customer_service?: number | null
    canceled_subscriptions_low_quality?: number | null
    canceled_subscriptions_missing_features?: number | null
    canceled_subscriptions_switched_service?: number | null
    canceled_subscriptions_too_complex?: number | null
    canceled_subscriptions_too_expensive?: number | null
    canceled_subscriptions_unused?: number | null
    canceled_subscriptions_other?: number | null
    annual_recurring_revenue?: number | null
    committed_annual_recurring_revenue?: number | null
    checkouts_conversion?: number | null
    ltv?: number | null
    gross_margin?: number | null
    gross_margin_percentage?: number | null
    cashflow?: number | null
    average_seats_per_customer?: number | null
    seat_utilization_rate?: number | null
  }
  type ApiMetricType = "scalar" | "currency" | "currency_sub_cent" | "percentage"
  type ApiMetrics = {
    active_subscriptions?: ApiMetric | null
    committed_subscriptions?: ApiMetric | null
    monthly_recurring_revenue?: ApiMetric | null
    trial_monthly_recurring_revenue?: ApiMetric | null
    committed_monthly_recurring_revenue?: ApiMetric | null
    trial_committed_monthly_recurring_revenue?: ApiMetric | null
    average_revenue_per_user?: ApiMetric | null
    checkouts?: ApiMetric | null
    succeeded_checkouts?: ApiMetric | null
    churned_subscriptions?: ApiMetric | null
    churn_rate?: ApiMetric | null
    seats_total?: ApiMetric | null
    seats_claimed?: ApiMetric | null
    seats_pending?: ApiMetric | null
    seat_customers?: ApiMetric | null
    new_seat_customers?: ApiMetric | null
    churned_seat_customers?: ApiMetric | null
    orders?: ApiMetric | null
    revenue?: ApiMetric | null
    net_revenue?: ApiMetric | null
    cumulative_revenue?: ApiMetric | null
    net_cumulative_revenue?: ApiMetric | null
    costs?: ApiMetric | null
    cumulative_costs?: ApiMetric | null
    average_order_value?: ApiMetric | null
    net_average_order_value?: ApiMetric | null
    cost_per_user?: ApiMetric | null
    active_user_by_event?: ApiMetric | null
    one_time_products?: ApiMetric | null
    one_time_products_revenue?: ApiMetric | null
    one_time_products_net_revenue?: ApiMetric | null
    new_subscriptions?: ApiMetric | null
    new_subscriptions_revenue?: ApiMetric | null
    new_subscriptions_net_revenue?: ApiMetric | null
    renewed_subscriptions?: ApiMetric | null
    renewed_subscriptions_revenue?: ApiMetric | null
    renewed_subscriptions_net_revenue?: ApiMetric | null
    canceled_subscriptions?: ApiMetric | null
    canceled_subscriptions_customer_service?: ApiMetric | null
    canceled_subscriptions_low_quality?: ApiMetric | null
    canceled_subscriptions_missing_features?: ApiMetric | null
    canceled_subscriptions_switched_service?: ApiMetric | null
    canceled_subscriptions_too_complex?: ApiMetric | null
    canceled_subscriptions_too_expensive?: ApiMetric | null
    canceled_subscriptions_unused?: ApiMetric | null
    canceled_subscriptions_other?: ApiMetric | null
    annual_recurring_revenue?: ApiMetric | null
    committed_annual_recurring_revenue?: ApiMetric | null
    checkouts_conversion?: ApiMetric | null
    ltv?: ApiMetric | null
    gross_margin?: ApiMetric | null
    gross_margin_percentage?: ApiMetric | null
    cashflow?: ApiMetric | null
    average_seats_per_customer?: ApiMetric | null
    seat_utilization_rate?: ApiMetric | null
  }
  type ApiMetricsIntervalLimit = {
    min_days: number
    max_days: number
  }
  type ApiMetricsIntervalsLimits = {
    hour: ApiMetricsIntervalLimit
    day: ApiMetricsIntervalLimit
    week: ApiMetricsIntervalLimit
    month: ApiMetricsIntervalLimit
    year: ApiMetricsIntervalLimit
  }
  type ApiMetricsLimits = {
    min_date: string
    intervals: ApiMetricsIntervalsLimits
  }
  type ApiMetricsResponse = {
    periods: ApiMetricPeriod[]
    totals: ApiMetricsTotals
    metrics: ApiMetrics
  }
  type ApiMetricsTotals = {
    active_subscriptions?: number | null
    committed_subscriptions?: number | null
    monthly_recurring_revenue?: number | null
    trial_monthly_recurring_revenue?: number | null
    committed_monthly_recurring_revenue?: number | null
    trial_committed_monthly_recurring_revenue?: number | null
    average_revenue_per_user?: number | null
    checkouts?: number | null
    succeeded_checkouts?: number | null
    churned_subscriptions?: number | null
    churn_rate?: number | null
    seats_total?: number | null
    seats_claimed?: number | null
    seats_pending?: number | null
    seat_customers?: number | null
    new_seat_customers?: number | null
    churned_seat_customers?: number | null
    orders?: number | null
    revenue?: number | null
    net_revenue?: number | null
    cumulative_revenue?: number | null
    net_cumulative_revenue?: number | null
    costs?: number | null
    cumulative_costs?: number | null
    average_order_value?: number | null
    net_average_order_value?: number | null
    cost_per_user?: number | null
    active_user_by_event?: number | null
    one_time_products?: number | null
    one_time_products_revenue?: number | null
    one_time_products_net_revenue?: number | null
    new_subscriptions?: number | null
    new_subscriptions_revenue?: number | null
    new_subscriptions_net_revenue?: number | null
    renewed_subscriptions?: number | null
    renewed_subscriptions_revenue?: number | null
    renewed_subscriptions_net_revenue?: number | null
    canceled_subscriptions?: number | null
    canceled_subscriptions_customer_service?: number | null
    canceled_subscriptions_low_quality?: number | null
    canceled_subscriptions_missing_features?: number | null
    canceled_subscriptions_switched_service?: number | null
    canceled_subscriptions_too_complex?: number | null
    canceled_subscriptions_too_expensive?: number | null
    canceled_subscriptions_unused?: number | null
    canceled_subscriptions_other?: number | null
    annual_recurring_revenue?: number | null
    committed_annual_recurring_revenue?: number | null
    checkouts_conversion?: number | null
    ltv?: number | null
    gross_margin?: number | null
    gross_margin_percentage?: number | null
    cashflow?: number | null
    average_seats_per_customer?: number | null
    seat_utilization_rate?: number | null
  }
  type ApiOrder = {
    id: string
    created_at: string
    modified_at: string | null
    status: ApiOrderStatus
    paid: boolean
    subtotal_amount: number
    discount_amount: number
    net_amount: number
    tax_amount: number
    tax_behavior: ApiTaxBehavior | null
    total_amount: number
    applied_balance_amount: number
    due_amount: number
    refunded_amount: number
    refunded_tax_amount: number
    currency: string
    billing_reason: ApiOrderBillingReason
    billing_name: string | null
    billing_address: ApiAddress | null
    tax_id: [string, ApiTaxIDFormat] | null
    invoice_number: string | null
    is_invoice_generated: boolean
    receipt_number: string | null
    seats?: number | null
    units: number | null
    customer_id: string
    product_id: string | null
    discount_id: string | null
    subscription_id: string | null
    checkout_id: string | null
    next_payment_attempt_at?: string | null
    metadata: ApiMetadataOutputType
    custom_field_data?: {
      [key: string]: string | number | boolean | null
    }
    platform_fee_amount: number
    platform_fee_currency: string | null
    customer: ApiOrderCustomer
    product: ApiOrderProduct | null
    discount:
      | ApiDiscountFixedOnceForeverDurationBase
      | ApiDiscountFixedRepeatDurationBase
      | ApiDiscountPercentageOnceForeverDurationBase
      | ApiDiscountPercentageRepeatDurationBase
      | null
    subscription: ApiOrderSubscription | null
    items: ApiOrderItemSchema[]
    description: string
    refundable_amount: number
    refundable_tax_amount: number
  }
  type ApiOrderBillingReason =
    "purchase" | "subscription_create" | "subscription_cycle" | "subscription_update" | "subscription_meter_cycle"
  type ApiOrderCreate = {
    custom_field_data?: {
      [key: string]: string | number | boolean | null
    }
    metadata?: {
      [key: string]: string | number | boolean
    }
    organization_id?: string | null
    currency?: string | null
    amount?: number | null
    units?: number | null
    description?: string | null
    customer_id: string
    product_id: string
  }
  type ApiOrderCreateExternal = {
    custom_field_data?: {
      [key: string]: string | number | boolean | null
    }
    metadata?: {
      [key: string]: string | number | boolean
    }
    organization_id?: string | null
    currency?: string | null
    amount?: number | null
    units?: number | null
    description?: string | null
    external_customer_id: string
    external_product_id: string
  }
  type ApiOrderCreateExternalCustomer = {
    custom_field_data?: {
      [key: string]: string | number | boolean | null
    }
    metadata?: {
      [key: string]: string | number | boolean
    }
    organization_id?: string | null
    currency?: string | null
    amount?: number | null
    units?: number | null
    description?: string | null
    external_customer_id: string
    product_id: string
  }
  type ApiOrderCreateExternalProduct = {
    custom_field_data?: {
      [key: string]: string | number | boolean | null
    }
    metadata?: {
      [key: string]: string | number | boolean
    }
    organization_id?: string | null
    currency?: string | null
    amount?: number | null
    units?: number | null
    description?: string | null
    customer_id: string
    external_product_id: string
  }
  type ApiOrderCustomer = {
    id: string
    created_at: string
    modified_at: string | null
    metadata: ApiMetadataOutputType
    external_id?: string | null
    email?: string | null
    email_verified: boolean
    type: ApiCustomerType
    name: string | null
    billing_name: string | null
    billing_address: ApiAddress | null
    tax_id: [string, ApiTaxIDFormat] | null
    locale?: string | null
    organization_id: string
    default_payment_method_id?: string | null
    deleted_at: string | null
    first_user_event_at: string | null
    avatar_url: string | null
  }
  type ApiOrderExportColumn =
    | "email"
    | "created_at"
    | "product"
    | "net_amount"
    | "currency"
    | "status"
    | "invoice_number"
    | "customer_name"
    | "billing_name"
    | "billing_country"
    | "subtotal_amount"
    | "discount_amount"
    | "tax_amount"
    | "total_amount"
    | "refunded_amount"
    | "billing_reason"
  type ApiOrderFinalize = {
    payment_method_id?: string | null
  }
  type ApiOrderInvoice = {
    url: string
  }
  type ApiOrderItemSchema = {
    created_at: string
    modified_at: string | null
    id: string
    label: string
    amount: number
    tax_amount: number
    proration: boolean
    product_price_id: string | null
    start_timestamp: string | null
    end_timestamp: string | null
  }
  type ApiOrderPaidEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "order.paid"
    metadata: ApiOrderPaidMetadata
  }
  type ApiOrderPaidMetadata = {
    order_id: string
    product_id?: string
    billing_type?: string
    amount: number
    currency?: string
    net_amount?: number
    tax_amount?: number
    applied_balance_amount?: number
    discount_amount?: number
    discount_id?: string
    platform_fee?: number
    subscription_id?: string
    recurring_interval?: string
    recurring_interval_count?: number
  }
  type ApiOrderProduct = {
    metadata: ApiMetadataOutputType
    id: string
    created_at: string
    modified_at: string | null
    trial_interval: ApiTrialInterval | null
    trial_interval_count: number | null
    name: string
    description: string | null
    visibility: ApiProductVisibility
    recurring_interval: ApiRecurringInterval | null
    recurring_interval_count: number | null
    meter_interval: ApiRecurringInterval | null
    meter_interval_count: number | null
    is_recurring: boolean
    is_archived: boolean
    organization_id: string
    catalog_id: string | null
    is_current: boolean
  }
  type ApiOrderReceipt = {
    url: string
  }
  type ApiOrderRefundedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "order.refunded"
    metadata: ApiOrderRefundedMetadata
  }
  type ApiOrderRefundedMetadata = {
    order_id: string
    refunded_amount: number
    currency: string
  }
  type ApiOrderSortProperty =
    | "created_at"
    | "-created_at"
    | "status"
    | "-status"
    | "invoice_number"
    | "-invoice_number"
    | "amount"
    | "-amount"
    | "net_amount"
    | "-net_amount"
    | "customer"
    | "-customer"
    | "product"
    | "-product"
    | "discount"
    | "-discount"
    | "subscription"
    | "-subscription"
  type ApiOrderStatus = "draft" | "pending" | "paid" | "refunded" | "partially_refunded" | "void"
  type ApiOrderSubscription = {
    metadata: ApiMetadataOutputType
    created_at: string
    modified_at: string | null
    id: string
    amount: number
    currency: string
    recurring_interval: ApiRecurringInterval
    recurring_interval_count: number
    status: ApiSubscriptionStatus
    current_period_start: string
    current_period_end: string
    current_meter_period_start: string | null
    current_meter_period_end: string | null
    trial_start: string | null
    trial_end: string | null
    cancel_at_period_end: boolean
    canceled_at: string | null
    started_at: string
    ends_at: string | null
    ended_at: string | null
    past_due_at?: string | null
    pause_at_period_end: boolean
    paused_at: string | null
    resumes_at: string | null
    customer_id: string
    product_id: string
    discount_id: string | null
    checkout_id: string | null
    seats?: number | null
    units: number | null
    customer_cancellation_reason: ApiCustomerCancellationReason | null
    customer_cancellation_comment: string | null
  }
  type ApiOrderUnvoidedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "order.unvoided"
    metadata: ApiOrderUnvoidedMetadata
  }
  type ApiOrderUnvoidedMetadata = {
    order_id: string
    amount: number
    currency: string
  }
  type ApiOrderUpdate = {
    billing_name?: string | null
    billing_address?: ApiAddressInput
    tax_id?: string | null
    discount_code?: string | null
  }
  type ApiOrderVoidedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "order.voided"
    metadata: ApiOrderVoidedMetadata
  }
  type ApiOrderVoidedMetadata = {
    order_id: string
    amount: number
    currency: string
  }
  type ApiOrganization = {
    created_at: string
    modified_at: string | null
    id: string
    display_name: string
    name: string | null
    slug: string | null
    avatar_url: string | null
    proration_behavior: ApiSubscriptionProrationBehavior | "auto"
    allow_customer_updates: boolean
    email: string | null
    website: string | null
    status: ApiOrganizationStatus
    details_submitted_at: string | null
    onboarding_resubmission_requested_at: string | null
    sso_enforced: boolean
    default_presentment_currency: string
    default_tax_behavior: ApiTaxBehaviorOption
    feature_settings: ApiOrganizationFeatureSettings | null
    subscription_settings: ApiOrganizationSubscriptionSettings_Output
    customer_email_settings: ApiOrganizationCustomerEmailSettings
    customer_portal_settings: ApiOrganizationCustomerPortalSettings
    dispute_settings: ApiOrganizationDisputeSettings
    country?:
      | "AD"
      | "AE"
      | "AF"
      | "AG"
      | "AI"
      | "AL"
      | "AM"
      | "AO"
      | "AQ"
      | "AR"
      | "AS"
      | "AT"
      | "AU"
      | "AW"
      | "AX"
      | "AZ"
      | "BA"
      | "BB"
      | "BD"
      | "BE"
      | "BF"
      | "BG"
      | "BH"
      | "BI"
      | "BJ"
      | "BL"
      | "BM"
      | "BN"
      | "BO"
      | "BQ"
      | "BR"
      | "BS"
      | "BT"
      | "BV"
      | "BW"
      | "BY"
      | "BZ"
      | "CA"
      | "CC"
      | "CD"
      | "CF"
      | "CG"
      | "CH"
      | "CI"
      | "CK"
      | "CL"
      | "CM"
      | "CN"
      | "CO"
      | "CR"
      | "CU"
      | "CV"
      | "CW"
      | "CX"
      | "CY"
      | "CZ"
      | "DE"
      | "DJ"
      | "DK"
      | "DM"
      | "DO"
      | "DZ"
      | "EC"
      | "EE"
      | "EG"
      | "EH"
      | "ER"
      | "ES"
      | "ET"
      | "FI"
      | "FJ"
      | "FK"
      | "FM"
      | "FO"
      | "FR"
      | "GA"
      | "GB"
      | "GD"
      | "GE"
      | "GF"
      | "GG"
      | "GH"
      | "GI"
      | "GL"
      | "GM"
      | "GN"
      | "GP"
      | "GQ"
      | "GR"
      | "GS"
      | "GT"
      | "GU"
      | "GW"
      | "GY"
      | "HK"
      | "HM"
      | "HN"
      | "HR"
      | "HT"
      | "HU"
      | "ID"
      | "IE"
      | "IL"
      | "IM"
      | "IN"
      | "IO"
      | "IQ"
      | "IR"
      | "IS"
      | "IT"
      | "JE"
      | "JM"
      | "JO"
      | "JP"
      | "KE"
      | "KG"
      | "KH"
      | "KI"
      | "KM"
      | "KN"
      | "KP"
      | "KR"
      | "KW"
      | "KY"
      | "KZ"
      | "LA"
      | "LB"
      | "LC"
      | "LI"
      | "LK"
      | "LR"
      | "LS"
      | "LT"
      | "LU"
      | "LV"
      | "LY"
      | "MA"
      | "MC"
      | "MD"
      | "ME"
      | "MF"
      | "MG"
      | "MH"
      | "MK"
      | "ML"
      | "MM"
      | "MN"
      | "MO"
      | "MP"
      | "MQ"
      | "MR"
      | "MS"
      | "MT"
      | "MU"
      | "MV"
      | "MW"
      | "MX"
      | "MY"
      | "MZ"
      | "NA"
      | "NC"
      | "NE"
      | "NF"
      | "NG"
      | "NI"
      | "NL"
      | "NO"
      | "NP"
      | "NR"
      | "NU"
      | "NZ"
      | "OM"
      | "PA"
      | "PE"
      | "PF"
      | "PG"
      | "PH"
      | "PK"
      | "PL"
      | "PM"
      | "PN"
      | "PR"
      | "PS"
      | "PT"
      | "PW"
      | "PY"
      | "QA"
      | "RE"
      | "RO"
      | "RS"
      | "RU"
      | "RW"
      | "SA"
      | "SB"
      | "SC"
      | "SD"
      | "SE"
      | "SG"
      | "SH"
      | "SI"
      | "SJ"
      | "SK"
      | "SL"
      | "SM"
      | "SN"
      | "SO"
      | "SR"
      | "SS"
      | "ST"
      | "SV"
      | "SX"
      | "SY"
      | "SZ"
      | "TC"
      | "TD"
      | "TF"
      | "TG"
      | "TH"
      | "TJ"
      | "TK"
      | "TL"
      | "TM"
      | "TN"
      | "TO"
      | "TR"
      | "TT"
      | "TV"
      | "TW"
      | "TZ"
      | "UA"
      | "UG"
      | "UM"
      | "US"
      | "UY"
      | "UZ"
      | "VA"
      | "VC"
      | "VE"
      | "VG"
      | "VI"
      | "VN"
      | "VU"
      | "WF"
      | "WS"
      | "YE"
      | "YT"
      | "ZA"
      | "ZM"
      | "ZW"
      | null
    platform_id: string | null
    external_id: string | null
    account_id: string | null
    payout_account_id: string | null
    capabilities: ApiOrganizationCapabilities
  }
  type ApiOrganizationAvatarFileCreate = {
    organization_id?: string | null
    name: string
    mime_type: string
    size: number
    checksum_sha256_base64?: string | null
    upload: ApiS3FileCreateMultipart
    service: "organization_avatar"
    version?: string | null
  }
  type ApiOrganizationAvatarFileRead = {
    id: string
    organization_id: string
    name: string
    path: string
    mime_type: string
    size: number
    storage_version: string | null
    checksum_etag: string | null
    checksum_sha256_base64: string | null
    checksum_sha256_hex: string | null
    last_modified_at: string | null
    version: string | null
    service: "organization_avatar"
    is_uploaded: boolean
    created_at: string
    size_readable: string
    public_url: string
  }
  type ApiOrganizationCapabilities = {
    checkout_payments: boolean
    subscription_renewals: boolean
    payouts: boolean
    refunds: boolean
    api_access: boolean
    dashboard_access: boolean
  }
  type ApiOrganizationCustomerEmailSettings = {
    order_confirmation: boolean
    payment_method_expiration_reminder: boolean
    subscription_cancellation: boolean
    subscription_confirmation: boolean
    subscription_cycled: boolean
    subscription_cycled_after_trial: boolean
    subscription_past_due: boolean
    subscription_paused: boolean
    subscription_resumed: boolean
    subscription_renewal_reminder: boolean
    subscription_revoked: boolean
    subscription_trial_conversion_reminder: boolean
    subscription_uncanceled: boolean
    subscription_updated: boolean
  }
  type ApiOrganizationCustomerPortalSettings = {
    usage: ApiCustomerPortalUsageSettings
    subscription: ApiCustomerPortalSubscriptionSettings
    customer?: ApiCustomerPortalCustomerSettings
  }
  type ApiOrganizationDetailsInput = {
    product_description?: string | null
    selling_categories?: string[]
    pricing_models?: string[]
    switching?: boolean
    switching_from?: "paddle" | "lemon_squeezy" | "gumroad" | "stripe" | "other" | null
  }
  type ApiOrganizationDisputeSettings = {
    auto_accept_below_amount: number | null
  }
  type ApiOrganizationDisputeSettingsUpdate = {
    auto_accept_below_amount?: number | null
  }
  type ApiOrganizationDomain = {
    created_at: string
    modified_at: string | null
    id: string
    domain: string
    verified_at: string | null
    verification_record_name: string
    verification_record_value: string | null
  }
  type ApiOrganizationDomainCreate = {
    domain: string
  }
  type ApiOrganizationEmbedHosts = {
    hosts: string[]
  }
  type ApiOrganizationEmbedHostsAdd = {
    hosts: string[]
  }
  type ApiOrganizationFeatureSettings = {
    issue_funding_enabled?: boolean
    checkout_localization_enabled?: boolean
    overview_metrics?: string[] | null
    reset_proration_behavior_enabled?: boolean
    off_session_charges_enabled?: boolean
    slack_benefit_enabled?: boolean
    preview_access_enabled?: boolean
    sso_enabled?: boolean
    dispute_auto_accept_enabled?: boolean
    merchant_migration_enabled?: boolean
    config_as_code_enabled?: boolean
    catalog_versioning_enabled?: boolean
    reducer_unique_meters_enabled?: boolean
  }
  type ApiOrganizationFeatureSettingsUpdate = {
    checkout_localization_enabled?: boolean
    overview_metrics?: string[]
  }
  type ApiOrganizationSortProperty =
    | "created_at"
    | "-created_at"
    | "slug"
    | "-slug"
    | "name"
    | "-name"
    | "next_review_threshold"
    | "-next_review_threshold"
    | "days_in_status"
    | "-days_in_status"
  type ApiOrganizationStatus =
    "created" | "review" | "snoozed" | "denied" | "active" | "blocked" | "offboarding" | "offboarded"
  type ApiOrganizationSubscriptionSettings_Input = {
    allow_multiple_subscriptions: boolean
    proration_behavior: "invoice" | "prorate" | "next_period" | "auto"
    benefit_revocation_grace_period: number
    trial_ended_reactivation_period?: number
    prevent_trial_abuse: boolean
    allow_customer_updates: boolean
  }
  type ApiOrganizationSubscriptionSettings_Output = {
    allow_multiple_subscriptions: boolean
    proration_behavior: "invoice" | "prorate" | "next_period" | "auto"
    benefit_revocation_grace_period: number
    trial_ended_reactivation_period: number
    prevent_trial_abuse: boolean
    allow_customer_updates: boolean
  }
  type ApiOrganizationUpdate = {
    name?: string
    avatar_url?: string | null
    email?: string | null
    website?: string | null
    details?: ApiOrganizationDetailsInput
    country?:
      | "AD"
      | "AE"
      | "AF"
      | "AG"
      | "AI"
      | "AL"
      | "AM"
      | "AO"
      | "AQ"
      | "AR"
      | "AS"
      | "AT"
      | "AU"
      | "AW"
      | "AX"
      | "AZ"
      | "BA"
      | "BB"
      | "BD"
      | "BE"
      | "BF"
      | "BG"
      | "BH"
      | "BI"
      | "BJ"
      | "BL"
      | "BM"
      | "BN"
      | "BO"
      | "BQ"
      | "BR"
      | "BS"
      | "BT"
      | "BV"
      | "BW"
      | "BY"
      | "BZ"
      | "CA"
      | "CC"
      | "CD"
      | "CF"
      | "CG"
      | "CH"
      | "CI"
      | "CK"
      | "CL"
      | "CM"
      | "CN"
      | "CO"
      | "CR"
      | "CV"
      | "CW"
      | "CX"
      | "CY"
      | "CZ"
      | "DE"
      | "DJ"
      | "DK"
      | "DM"
      | "DO"
      | "DZ"
      | "EC"
      | "EE"
      | "EG"
      | "EH"
      | "ER"
      | "ES"
      | "ET"
      | "FI"
      | "FJ"
      | "FK"
      | "FM"
      | "FO"
      | "FR"
      | "GA"
      | "GB"
      | "GD"
      | "GE"
      | "GF"
      | "GG"
      | "GH"
      | "GI"
      | "GL"
      | "GM"
      | "GN"
      | "GP"
      | "GQ"
      | "GR"
      | "GS"
      | "GT"
      | "GU"
      | "GW"
      | "GY"
      | "HK"
      | "HM"
      | "HN"
      | "HR"
      | "HT"
      | "HU"
      | "ID"
      | "IE"
      | "IL"
      | "IM"
      | "IN"
      | "IO"
      | "IQ"
      | "IS"
      | "IT"
      | "JE"
      | "JM"
      | "JO"
      | "JP"
      | "KE"
      | "KG"
      | "KH"
      | "KI"
      | "KM"
      | "KN"
      | "KR"
      | "KW"
      | "KY"
      | "KZ"
      | "LA"
      | "LB"
      | "LC"
      | "LI"
      | "LK"
      | "LR"
      | "LS"
      | "LT"
      | "LU"
      | "LV"
      | "LY"
      | "MA"
      | "MC"
      | "MD"
      | "ME"
      | "MF"
      | "MG"
      | "MH"
      | "MK"
      | "ML"
      | "MM"
      | "MN"
      | "MO"
      | "MP"
      | "MQ"
      | "MR"
      | "MS"
      | "MT"
      | "MU"
      | "MV"
      | "MW"
      | "MX"
      | "MY"
      | "MZ"
      | "NA"
      | "NC"
      | "NE"
      | "NF"
      | "NG"
      | "NI"
      | "NL"
      | "NO"
      | "NP"
      | "NR"
      | "NU"
      | "NZ"
      | "OM"
      | "PA"
      | "PE"
      | "PF"
      | "PG"
      | "PH"
      | "PK"
      | "PL"
      | "PM"
      | "PN"
      | "PR"
      | "PS"
      | "PT"
      | "PW"
      | "PY"
      | "QA"
      | "RE"
      | "RO"
      | "RS"
      | "RW"
      | "SA"
      | "SB"
      | "SC"
      | "SD"
      | "SE"
      | "SG"
      | "SH"
      | "SI"
      | "SJ"
      | "SK"
      | "SL"
      | "SM"
      | "SN"
      | "SO"
      | "SR"
      | "SS"
      | "ST"
      | "SV"
      | "SX"
      | "SZ"
      | "TC"
      | "TD"
      | "TF"
      | "TG"
      | "TH"
      | "TJ"
      | "TK"
      | "TL"
      | "TM"
      | "TN"
      | "TO"
      | "TR"
      | "TT"
      | "TV"
      | "TW"
      | "TZ"
      | "UA"
      | "UG"
      | "UM"
      | "US"
      | "UY"
      | "UZ"
      | "VA"
      | "VC"
      | "VE"
      | "VG"
      | "VI"
      | "VN"
      | "VU"
      | "WF"
      | "WS"
      | "YE"
      | "YT"
      | "ZA"
      | "ZM"
      | "ZW"
      | null
    feature_settings?: ApiOrganizationFeatureSettingsUpdate
    subscription_settings?: ApiOrganizationSubscriptionSettings_Input
    customer_email_settings?: ApiOrganizationCustomerEmailSettings
    customer_portal_settings?: ApiOrganizationCustomerPortalSettings
    dispute_settings?: ApiOrganizationDisputeSettingsUpdate
    default_presentment_currency?: ApiPresentmentCurrency
    default_tax_behavior?: ApiTaxBehaviorOption
    sso_enforced?: boolean
  }
  type ApiPagination = {
    total_count: number
    max_page: number
  }
  type ApiPayment = ApiCardPayment | ApiKrCardPayment | ApiGenericPayment
  type ApiPaymentMethod =
    ApiCustomerPaymentMethodCard | ApiCustomerPaymentMethodKrCard | ApiCustomerPaymentMethodGeneric
  type ApiPaymentMethodCardMetadata = {
    brand: string
    last4: string
    exp_month: number
    exp_year: number
    wallet?: string | null
  }
  type ApiPaymentMethodKrCardMetadata = {
    brand: string | null
    last4: string | null
  }
  type ApiPaymentProcessor = "stripe"
  type ApiPaymentSortProperty =
    "created_at" | "-created_at" | "status" | "-status" | "amount" | "-amount" | "method" | "-method"
  type ApiPaymentStatus = "pending" | "succeeded" | "failed"
  type ApiPaymentTrigger =
    | "purchase"
    | "subscription_cycle"
    | "retry_dunning"
    | "retry_customer"
    | "retry_payment_method_update"
    | "retry_admin"
    | "retry_payment_alert"
  type ApiPendingSubscriptionUpdate = {
    created_at: string
    modified_at: string | null
    id: string
    applies_at: string
    product_id: string | null
    seats: number | null
    units: number | null
    discount_id: string | null
    discount_unset: boolean
    catalog_migration_id: string | null
  }
  type ApiPresentmentCurrency =
    | "aed"
    | "all"
    | "amd"
    | "aoa"
    | "ars"
    | "aud"
    | "awg"
    | "azn"
    | "bam"
    | "bbd"
    | "bdt"
    | "bif"
    | "bmd"
    | "bnd"
    | "bob"
    | "brl"
    | "bsd"
    | "bwp"
    | "bzd"
    | "cad"
    | "cdf"
    | "chf"
    | "clp"
    | "cny"
    | "cop"
    | "crc"
    | "cve"
    | "czk"
    | "djf"
    | "dkk"
    | "dop"
    | "dzd"
    | "egp"
    | "etb"
    | "eur"
    | "fjd"
    | "fkp"
    | "gbp"
    | "gel"
    | "gip"
    | "gmd"
    | "gnf"
    | "gtq"
    | "gyd"
    | "hkd"
    | "hnl"
    | "htg"
    | "huf"
    | "idr"
    | "ils"
    | "inr"
    | "isk"
    | "jmd"
    | "jpy"
    | "kes"
    | "kgs"
    | "khr"
    | "kmf"
    | "krw"
    | "kyd"
    | "kzt"
    | "lak"
    | "lkr"
    | "lrd"
    | "lsl"
    | "mad"
    | "mdl"
    | "mga"
    | "mkd"
    | "mnt"
    | "mop"
    | "mur"
    | "mvr"
    | "mwk"
    | "mxn"
    | "myr"
    | "mzn"
    | "nad"
    | "ngn"
    | "nio"
    | "nok"
    | "npr"
    | "nzd"
    | "pab"
    | "pen"
    | "pgk"
    | "php"
    | "pkr"
    | "pln"
    | "pyg"
    | "qar"
    | "ron"
    | "rsd"
    | "rwf"
    | "sar"
    | "sbd"
    | "scr"
    | "sek"
    | "sgd"
    | "shp"
    | "sos"
    | "srd"
    | "szl"
    | "thb"
    | "tjs"
    | "top"
    | "try"
    | "ttd"
    | "twd"
    | "tzs"
    | "uah"
    | "ugx"
    | "usd"
    | "uyu"
    | "uzs"
    | "vnd"
    | "vuv"
    | "wst"
    | "xaf"
    | "xcd"
    | "xcg"
    | "xof"
    | "xpf"
    | "yer"
    | "zar"
    | "zmw"
  type ApiProduct = {
    id: string
    created_at: string
    modified_at: string | null
    trial_interval: ApiTrialInterval | null
    trial_interval_count: number | null
    name: string
    description: string | null
    visibility: ApiProductVisibility
    recurring_interval: ApiRecurringInterval | null
    recurring_interval_count: number | null
    meter_interval: ApiRecurringInterval | null
    meter_interval_count: number | null
    is_recurring: boolean
    is_archived: boolean
    organization_id: string
    trial_payment_setup_required: boolean
    catalog_id: string | null
    is_current: boolean
    external_id: string | null
    metadata: ApiMetadataOutputType
    is_deletable: boolean
    prices: ApiProductPrice[]
    benefits: ApiBenefit[]
    medias: ApiProductMediaFileRead[]
    attached_custom_fields: ApiAttachedCustomField[]
  }
  type ApiProductBenefitsUpdate = {
    benefits: string[]
  }
  type ApiProductBillingType = "one_time" | "recurring"
  type ApiProductCreate = ApiProductCreateRecurring | ApiProductCreateOneTime
  type ApiProductCreateOneTime = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    name: string
    description?: string | null
    visibility?: ApiProductVisibility
    prices: (
      | ApiProductPriceFixedCreate
      | ApiProductPriceCustomCreate
      | ApiProductPriceSeatBasedCreate
      | ApiProductPriceUnitBasedCreate
      | ApiProductPriceMeteredUnitCreate
      | ApiProductPriceMeteredTiersCreate
    )[]
    medias?: string[] | null
    attached_custom_fields?: ApiAttachedCustomFieldCreate[]
    organization_id?: string | null
    recurring_interval?: null
    recurring_interval_count?: null
  }
  type ApiProductCreateRecurring = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    name: string
    description?: string | null
    visibility?: ApiProductVisibility
    prices: (
      | ApiProductPriceFixedCreate
      | ApiProductPriceCustomCreate
      | ApiProductPriceSeatBasedCreate
      | ApiProductPriceUnitBasedCreate
      | ApiProductPriceMeteredUnitCreate
      | ApiProductPriceMeteredTiersCreate
    )[]
    medias?: string[] | null
    attached_custom_fields?: ApiAttachedCustomFieldCreate[]
    organization_id?: string | null
    trial_interval?: ApiTrialInterval | null
    trial_interval_count?: number | null
    trial_payment_setup_required?: boolean
    recurring_interval: ApiRecurringInterval
    recurring_interval_count?: number
    meter_interval?: ApiRecurringInterval | null
    meter_interval_count?: number | null
  }
  type ApiProductMediaFileCreate = {
    organization_id?: string | null
    name: string
    mime_type: string
    size: number
    checksum_sha256_base64?: string | null
    upload: ApiS3FileCreateMultipart
    service: "product_media"
    version?: string | null
  }
  type ApiProductMediaFileRead = {
    id: string
    organization_id: string
    name: string
    path: string
    mime_type: string
    size: number
    storage_version: string | null
    checksum_etag: string | null
    checksum_sha256_base64: string | null
    checksum_sha256_hex: string | null
    last_modified_at: string | null
    version: string | null
    service: "product_media"
    is_uploaded: boolean
    created_at: string
    size_readable: string
    public_url: string
  }
  type ApiProductPrice =
    | ApiProductPriceFixed
    | ApiProductPriceCustom
    | ApiProductPriceSeatBased
    | ApiProductPriceUnitBased
    | ApiProductPriceMeteredUnit
    | ApiProductPriceMeteredTiers
  type ApiProductPriceCustom = {
    created_at: string
    modified_at: string | null
    id: string
    source: ApiProductPriceSource
    amount_type: "custom"
    price_currency: string
    tax_behavior: ApiTaxBehaviorOption | null
    is_archived: boolean
    product_id: string
    minimum_amount: number
    maximum_amount: number | null
    preset_amount: number | null
  }
  type ApiProductPriceCustomCreate = {
    amount_type: "custom"
    price_currency?: ApiPresentmentCurrency
    tax_behavior?: ApiTaxBehaviorOption | null
    minimum_amount?: number
    maximum_amount?: number | null
    preset_amount?: number | null
  }
  type ApiProductPriceFixed = {
    created_at: string
    modified_at: string | null
    id: string
    source: ApiProductPriceSource
    amount_type: "fixed"
    price_currency: string
    tax_behavior: ApiTaxBehaviorOption | null
    is_archived: boolean
    product_id: string
    price_amount: number
  }
  type ApiProductPriceFixedCreate = {
    amount_type: "fixed"
    price_currency?: ApiPresentmentCurrency
    tax_behavior?: ApiTaxBehaviorOption | null
    price_amount: number
  }
  type ApiProductPriceMeter = {
    id: string
    name: string
    unit: ApiMeterUnit
    custom_label: string | null
    custom_multiplier: number | null
  }
  type ApiProductPriceMeteredTiers = {
    created_at: string
    modified_at: string | null
    id: string
    source: ApiProductPriceSource
    amount_type: "metered_tiers"
    price_currency: string
    tax_behavior: ApiTaxBehaviorOption | null
    is_archived: boolean
    product_id: string
    cap_amount: number | null
    meter_id: string
    meter: ApiProductPriceMeter
    tiers: ApiTiers
  }
  type ApiProductPriceMeteredTiersCreate = {
    amount_type: "metered_tiers"
    price_currency?: ApiPresentmentCurrency
    tax_behavior?: ApiTaxBehaviorOption | null
    meter_id: string
    tiers: ApiTiersInput
    cap_amount?: number | null
  }
  type ApiProductPriceMeteredUnit = {
    created_at: string
    modified_at: string | null
    id: string
    source: ApiProductPriceSource
    amount_type: "metered_unit"
    price_currency: string
    tax_behavior: ApiTaxBehaviorOption | null
    is_archived: boolean
    product_id: string
    cap_amount: number | null
    meter_id: string
    meter: ApiProductPriceMeter
    unit_amount: string
  }
  type ApiProductPriceMeteredUnitCreate = {
    amount_type: "metered_unit"
    price_currency?: ApiPresentmentCurrency
    tax_behavior?: ApiTaxBehaviorOption | null
    meter_id: string
    unit_amount: number | string
    cap_amount?: number | null
  }
  type ApiProductPriceSeatBased = {
    created_at: string
    modified_at: string | null
    id: string
    source: ApiProductPriceSource
    amount_type: "seat_based"
    price_currency: string
    tax_behavior: ApiTaxBehaviorOption | null
    is_archived: boolean
    product_id: string
    tiers: ApiTiers
    minimum_units: number | null
    maximum_units: number | null
  }
  type ApiProductPriceSeatBasedCreate = {
    amount_type: "seat_based"
    price_currency?: ApiPresentmentCurrency
    tax_behavior?: ApiTaxBehaviorOption | null
    tiers: ApiTiersInput
    minimum_units?: number | null
  }
  type ApiProductPriceSource = "catalog" | "ad_hoc"
  type ApiProductPriceUnitBased = {
    created_at: string
    modified_at: string | null
    id: string
    source: ApiProductPriceSource
    amount_type: "unit_based"
    price_currency: string
    tax_behavior: ApiTaxBehaviorOption | null
    is_archived: boolean
    product_id: string
    tiers: ApiTiers
    minimum_units: number | null
    unit_label: {
      [key: string]: {
        [key: string]: string
      }
    } | null
    maximum_units: number | null
  }
  type ApiProductPriceUnitBasedCreate = {
    amount_type: "unit_based"
    price_currency?: ApiPresentmentCurrency
    tax_behavior?: ApiTaxBehaviorOption | null
    tiers: ApiTiersInput
    minimum_units?: number | null
    unit_label?: {
      [key: string]: {
        [key: string]: string
      }
    } | null
  }
  type ApiProductSortProperty =
    | "created_at"
    | "-created_at"
    | "name"
    | "-name"
    | "price_amount_type"
    | "-price_amount_type"
    | "price_amount"
    | "-price_amount"
  type ApiProductUpdate = {
    external_id?: string
    metadata?: {
      [key: string]: string | number | boolean
    }
    trial_interval?: ApiTrialInterval | null
    trial_interval_count?: number | null
    name?: string
    description?: string | null
    is_archived?: boolean
    visibility?: ApiProductVisibility
    prices?: (
      | ApiExistingProductPrice
      | ApiProductPriceFixedCreate
      | ApiProductPriceCustomCreate
      | ApiProductPriceSeatBasedCreate
      | ApiProductPriceUnitBasedCreate
      | ApiProductPriceMeteredUnitCreate
      | ApiProductPriceMeteredTiersCreate
    )[]
    medias?: string[]
    attached_custom_fields?: ApiAttachedCustomFieldCreate[]
    trial_payment_setup_required?: boolean
  }
  type ApiProductVisibility = "draft" | "private" | "public"
  type ApiPropertyAggregation = {
    func: "sum" | "max" | "min" | "avg"
    property: string
  }
  type ApiRecurringInterval = "day" | "week" | "month" | "year"
  type ApiRefund = {
    created_at: string
    modified_at: string | null
    id: string
    metadata: ApiMetadataOutputType
    status: ApiRefundStatus
    reason: ApiRefundReason
    amount: number
    tax_amount: number
    currency: string
    organization_id: string
    order_id: string
    subscription_id: string | null
    customer_id: string
    revoke_benefits: boolean
    dispute: ApiRefundDispute | null
  }
  type ApiRefundCreate = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    order_id: string
    reason: "duplicate" | "fraudulent" | "customer_request" | "service_disruption" | "satisfaction_guarantee" | "other"
    amount: number
    comment?: string | null
    revoke_benefits?: boolean
  }
  type ApiRefundDispute = {
    created_at: string
    modified_at: string | null
    id: string
    status: ApiDisputeStatus
    resolved: boolean
    closed: boolean
    amount: number
    tax_amount: number
    currency: string
    reason: string | null
    evidence_due_by: string | null
    past_due: boolean
    order_id: string
    payment_id: string
  }
  type ApiRefundReason =
    | "duplicate"
    | "fraudulent"
    | "customer_request"
    | "service_disruption"
    | "satisfaction_guarantee"
    | "dispute_prevention"
    | "tax_refund"
    | "vat_reverse_charge_correction"
    | "other"
  type ApiRefundSortProperty = "created_at" | "-created_at" | "amount" | "-amount"
  type ApiRefundStatus = "pending" | "succeeded" | "failed" | "canceled"
  type ApiRotatedLicenseKey = {
    id: string
    created_at: string
    modified_at: string | null
    organization_id: string
    customer_id: string
    customer: ApiLicenseKeyCustomer
    member_id: string | null
    member: ApiLicenseKeyMember | null
    benefit_id: string
    key: string
    display_key: string
    status: "granted" | "disabled"
    limit_activations: number | null
    usage: number
    limit_usage: number | null
    validations: number
    last_validated_at: string | null
    expires_at: string | null
  }
  type ApiS3FileCreateMultipart = {
    parts: ApiS3FileCreatePart[]
  }
  type ApiS3FileCreatePart = {
    number: number
    chunk_start: number
    chunk_end: number
    checksum_sha256_base64?: string | null
  }
  type ApiS3FileUploadCompletedPart = {
    number: number
    checksum_etag: string
    checksum_sha256_base64: string | null
  }
  type ApiS3FileUploadMultipart = {
    id: string
    path: string
    parts: ApiS3FileUploadPart[]
  }
  type ApiS3FileUploadPart = {
    number: number
    chunk_start: number
    chunk_end: number
    checksum_sha256_base64?: string | null
    url: string
    expires_at: string
    headers?: {
      [key: string]: string
    }
  }
  type ApiSeatAssign = {
    subscription_id?: string | null
    order_id?: string | null
    email?: string | null
    external_customer_id?: string | null
    customer_id?: string | null
    external_member_id?: string | null
    member_id?: string | null
    metadata?: {
      [key: string]: unknown
    } | null
    immediate_claim?: boolean
  }
  type ApiSeatStatus = "pending" | "claimed" | "revoked"
  type ApiSeatsList = {
    seats: ApiCustomerSeat[]
    available_seats: number
    total_seats: number
  }
  type ApiSubscription = {
    created_at: string
    modified_at: string | null
    id: string
    amount: number
    currency: string
    recurring_interval: ApiRecurringInterval
    recurring_interval_count: number
    status: ApiSubscriptionStatus
    current_period_start: string
    current_period_end: string
    current_meter_period_start: string | null
    current_meter_period_end: string | null
    trial_start: string | null
    trial_end: string | null
    cancel_at_period_end: boolean
    canceled_at: string | null
    started_at: string
    ends_at: string | null
    ended_at: string | null
    past_due_at?: string | null
    pause_at_period_end: boolean
    paused_at: string | null
    resumes_at: string | null
    customer_id: string
    product_id: string
    discount_id: string | null
    checkout_id: string | null
    seats?: number | null
    units: number | null
    customer_cancellation_reason: ApiCustomerCancellationReason | null
    customer_cancellation_comment: string | null
    metadata: ApiMetadataOutputType
    custom_field_data?: {
      [key: string]: string | number | boolean | null
    }
    customer: ApiSubscriptionCustomer
    product: ApiProduct
    discount:
      | ApiDiscountFixedOnceForeverDurationBase
      | ApiDiscountFixedRepeatDurationBase
      | ApiDiscountPercentageOnceForeverDurationBase
      | ApiDiscountPercentageRepeatDurationBase
      | null
    prices: ApiProductPrice[]
    meters: ApiSubscriptionMeter[]
    pending_update: ApiPendingSubscriptionUpdate | null
  }
  type ApiSubscriptionBillingPeriodUpdatedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.billing_period_updated"
    metadata: ApiSubscriptionBillingPeriodUpdatedMetadata
  }
  type ApiSubscriptionBillingPeriodUpdatedMetadata = {
    subscription_id: string
    old_period_end: string
    new_period_end: string
  }
  type ApiSubscriptionCancel = {
    customer_cancellation_reason?: ApiCustomerCancellationReason | null
    customer_cancellation_comment?: string | null
    cancel_at_period_end: boolean
  }
  type ApiSubscriptionCanceledEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.canceled"
    metadata: ApiSubscriptionCanceledMetadata
  }
  type ApiSubscriptionCanceledMetadata = {
    subscription_id: string
    product_id?: string
    amount: number
    currency: string
    recurring_interval: string
    recurring_interval_count: number
    customer_cancellation_reason?: string
    customer_cancellation_comment?: string
    canceled_at: string
    ends_at?: string
    cancel_at_period_end?: boolean
  }
  type ApiSubscriptionCreateCustomer = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    product_id: string
    currency?: ApiPresentmentCurrency
    customer_id: string
  }
  type ApiSubscriptionCreateExternal = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    external_customer_id: string
    external_product_id: string
    organization_id?: string | null
    currency?: ApiPresentmentCurrency
  }
  type ApiSubscriptionCreateExternalCustomer = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    product_id: string
    currency?: ApiPresentmentCurrency
    external_customer_id: string
  }
  type ApiSubscriptionCreatedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.created"
    metadata: ApiSubscriptionCreatedMetadata
  }
  type ApiSubscriptionCreatedMetadata = {
    subscription_id: string
    product_id: string
    amount: number
    currency: string
    recurring_interval: string
    recurring_interval_count: number
    started_at: string
  }
  type ApiSubscriptionCustomer = {
    id: string
    created_at: string
    modified_at: string | null
    metadata: ApiMetadataOutputType
    external_id?: string | null
    email?: string | null
    email_verified: boolean
    type: ApiCustomerType
    name: string | null
    billing_name: string | null
    billing_address: ApiAddress | null
    tax_id: [string, ApiTaxIDFormat] | null
    locale?: string | null
    organization_id: string
    default_payment_method_id?: string | null
    deleted_at: string | null
    first_user_event_at: string | null
    avatar_url: string | null
  }
  type ApiSubscriptionCycledEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.cycled"
    metadata: ApiSubscriptionCycledMetadata
  }
  type ApiSubscriptionCycledMetadata = {
    subscription_id: string
    product_id?: string
    amount?: number
    currency?: string
    recurring_interval?: string
    recurring_interval_count?: number
  }
  type ApiSubscriptionMeter = {
    created_at: string
    modified_at: string | null
    id: string
    consumed_units: number
    credited_units: number
    amount: number
    meter_id: string
    meter: ApiMeter
  }
  type ApiSubscriptionMigratedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.migrated"
    metadata: ApiSubscriptionMigratedMetadata
  }
  type ApiSubscriptionMigratedMetadata = {
    subscription_id: string
    provider: string
    provider_subscription_id: string
    product_id: string
  }
  type ApiSubscriptionPastDueEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.past_due"
    metadata: ApiSubscriptionPastDueMetadata
  }
  type ApiSubscriptionPastDueMetadata = {
    subscription_id: string
    product_id?: string
    past_due_at: string
    amount?: number
    currency?: string
    recurring_interval?: string
    recurring_interval_count?: number
  }
  type ApiSubscriptionPause = {
    pause_at_period_end: boolean
    resumes_at?: string | null
  }
  type ApiSubscriptionPausedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.paused"
    metadata: ApiSubscriptionPausedMetadata
  }
  type ApiSubscriptionPausedMetadata = {
    subscription_id: string
    product_id?: string
    amount?: number
    currency?: string
    recurring_interval?: string
    recurring_interval_count?: number
    paused_at: string
    resumes_at?: string
  }
  type ApiSubscriptionPendingUpdateScope = "all" | "migration" | "changes"
  type ApiSubscriptionProductUpdatedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.product_updated"
    metadata: ApiSubscriptionProductUpdatedMetadata
  }
  type ApiSubscriptionProductUpdatedMetadata = {
    subscription_id: string
    old_product_id: string
    new_product_id: string
  }
  type ApiSubscriptionProrationBehavior = "invoice" | "prorate" | "next_period" | "reset"
  type ApiSubscriptionReactivatedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.reactivated"
    metadata: ApiSubscriptionReactivatedMetadata
  }
  type ApiSubscriptionReactivatedMetadata = {
    subscription_id: string
    product_id?: string
    amount?: number
    currency?: string
    recurring_interval?: string
    recurring_interval_count?: number
  }
  type ApiSubscriptionReinstatedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.reinstated"
    metadata: ApiSubscriptionReinstatedMetadata
  }
  type ApiSubscriptionReinstatedMetadata = {
    subscription_id: string
    product_id?: string
    amount?: number
    currency?: string
    recurring_interval?: string
    recurring_interval_count?: number
  }
  type ApiSubscriptionResume = {
    resume: true
  }
  type ApiSubscriptionResumedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.resumed"
    metadata: ApiSubscriptionResumedMetadata
  }
  type ApiSubscriptionResumedMetadata = {
    subscription_id: string
    product_id?: string
    amount?: number
    currency?: string
    recurring_interval?: string
    recurring_interval_count?: number
  }
  type ApiSubscriptionRevoke = {
    customer_cancellation_reason?: ApiCustomerCancellationReason | null
    customer_cancellation_comment?: string | null
    revoke: true
  }
  type ApiSubscriptionRevokedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.revoked"
    metadata: ApiSubscriptionRevokedMetadata
  }
  type ApiSubscriptionRevokedMetadata = {
    subscription_id: string
    product_id?: string
    amount?: number
    currency?: string
    recurring_interval?: string
    recurring_interval_count?: number
  }
  type ApiSubscriptionSeatsUpdatedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.seats_updated"
    metadata: ApiSubscriptionSeatsUpdatedMetadata
  }
  type ApiSubscriptionSeatsUpdatedMetadata = {
    subscription_id: string
    old_seats: number
    new_seats: number
    proration_behavior: string
  }
  type ApiSubscriptionSortProperty =
    | "customer"
    | "-customer"
    | "status"
    | "-status"
    | "started_at"
    | "-started_at"
    | "current_period_end"
    | "-current_period_end"
    | "ended_at"
    | "-ended_at"
    | "ends_at"
    | "-ends_at"
    | "amount"
    | "-amount"
    | "product"
    | "-product"
    | "discount"
    | "-discount"
  type ApiSubscriptionStatus =
    | "incomplete"
    | "incomplete_expired"
    | "trialing"
    | "active"
    | "past_due"
    | "canceled"
    | "unpaid"
    | "paused"
    | "trial_ended"
  type ApiSubscriptionUncanceledEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.uncanceled"
    metadata: ApiSubscriptionUncanceledMetadata
  }
  type ApiSubscriptionUncanceledMetadata = {
    subscription_id: string
    product_id: string
    amount: number
    currency: string
    recurring_interval: string
    recurring_interval_count: number
  }
  type ApiSubscriptionUnitsUpdatedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.units_updated"
    metadata: ApiSubscriptionUnitsUpdatedMetadata
  }
  type ApiSubscriptionUnitsUpdatedMetadata = {
    subscription_id: string
    old_units: number
    new_units: number
    proration_behavior: string
  }
  type ApiSubscriptionUpdate =
    | ApiSubscriptionUpdateBase
    | ApiSubscriptionUpdateSeats
    | ApiSubscriptionUpdateUnits
    | ApiSubscriptionUpdateBillingPeriod
    | ApiSubscriptionCancel
    | ApiSubscriptionRevoke
    | ApiSubscriptionPause
    | ApiSubscriptionResume
    | ApiSubscriptionUpdateClear
  type ApiSubscriptionUpdateBase = {
    metadata?: {
      [key: string]: string | number | boolean
    }
    product_id?: string
    external_product_id?: string
    proration_behavior?: ApiSubscriptionProrationBehavior | "auto"
    discount_id?: string | null
    trial_end?: string | "now"
  }
  type ApiSubscriptionUpdateBillingPeriod = {
    current_billing_period_end: string
  }
  type ApiSubscriptionUpdateClear = {
    pending_update: null
    scope?: ApiSubscriptionPendingUpdateScope
  }
  type ApiSubscriptionUpdateClearedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.update_cleared"
    metadata: ApiSubscriptionUpdateClearedMetadata
  }
  type ApiSubscriptionUpdateClearedMetadata = {
    subscription_id: string
  }
  type ApiSubscriptionUpdateSeats = {
    seats: number
    proration_behavior?: ApiSubscriptionProrationBehavior | "auto"
  }
  type ApiSubscriptionUpdateUnits = {
    units: number
    proration_behavior?: ApiSubscriptionProrationBehavior | "auto"
  }
  type ApiSubscriptionUpdatedEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    source: "system"
    name: "subscription.updated"
    metadata: ApiSubscriptionUpdatedMetadata
  }
  type ApiSubscriptionUpdatedMetadata = {
    product_id?: string
    proration_behavior?: ApiSubscriptionProrationBehavior
    discount_id?: string | null
    trial_end?: string
    seats?: number
    units?: number
    billing_period_end?: string
    subscription_id: string
  }
  type ApiSupportCaseAttachmentFileCreate = {
    organization_id?: string | null
    name: string
    mime_type: string
    size: number
    checksum_sha256_base64?: string | null
    upload: ApiS3FileCreateMultipart
    service: "support_case_attachment"
    version?: string | null
  }
  type ApiSupportCaseAttachmentFileRead = {
    id: string
    organization_id: string
    name: string
    path: string
    mime_type: string
    size: number
    storage_version: string | null
    checksum_etag: string | null
    checksum_sha256_base64: string | null
    checksum_sha256_hex: string | null
    last_modified_at: string | null
    version: string | null
    service: "support_case_attachment"
    is_uploaded: boolean
    created_at: string
    size_readable: string
  }
  type ApiSystemEvent =
    | ApiMeterCreditEvent
    | ApiMeterResetEvent
    | ApiBenefitGrantedEvent
    | ApiBenefitCycledEvent
    | ApiBenefitUpdatedEvent
    | ApiBenefitRevokedEvent
    | ApiBenefitManuallyGrantedEvent
    | ApiBenefitManuallyRevokedEvent
    | ApiBenefitUnrevokedEvent
    | ApiSubscriptionCreatedEvent
    | ApiSubscriptionUpdatedEvent
    | ApiSubscriptionCycledEvent
    | ApiSubscriptionCanceledEvent
    | ApiSubscriptionRevokedEvent
    | ApiSubscriptionPastDueEvent
    | ApiSubscriptionReactivatedEvent
    | ApiSubscriptionReinstatedEvent
    | ApiSubscriptionPausedEvent
    | ApiSubscriptionResumedEvent
    | ApiSubscriptionMigratedEvent
    | ApiSubscriptionUncanceledEvent
    | ApiSubscriptionProductUpdatedEvent
    | ApiSubscriptionSeatsUpdatedEvent
    | ApiSubscriptionUnitsUpdatedEvent
    | ApiSubscriptionBillingPeriodUpdatedEvent
    | ApiSubscriptionUpdateClearedEvent
    | ApiOrderPaidEvent
    | ApiOrderRefundedEvent
    | ApiOrderVoidedEvent
    | ApiOrderUnvoidedEvent
    | ApiCheckoutCreatedEvent
    | ApiCustomerCreatedEvent
    | ApiCustomerUpdatedEvent
    | ApiCustomerDeletedEvent
    | ApiBalanceOrderEvent
    | ApiBalanceCreditOrderEvent
    | ApiBalanceRefundEvent
    | ApiBalanceRefundReversalEvent
    | ApiBalanceDisputeEvent
    | ApiBalanceDisputeReversalEvent
  type ApiTaxBehavior = "inclusive" | "exclusive"
  type ApiTaxBehaviorOption = "location" | "inclusive" | "exclusive"
  type ApiTaxIDFormat =
    | "ad_nrt"
    | "ae_trn"
    | "ar_cuit"
    | "au_abn"
    | "au_arn"
    | "bg_uic"
    | "bh_vat"
    | "bo_tin"
    | "br_cnpj"
    | "br_cpf"
    | "ca_bn"
    | "ca_gst_hst"
    | "ca_pst_bc"
    | "ca_pst_mb"
    | "ca_pst_sk"
    | "ca_qst"
    | "ch_uid"
    | "ch_vat"
    | "cl_tin"
    | "cn_tin"
    | "co_nit"
    | "cr_tin"
    | "de_stn"
    | "do_rcn"
    | "ec_ruc"
    | "eg_tin"
    | "es_cif"
    | "eu_oss_vat"
    | "eu_vat"
    | "gb_vat"
    | "ge_vat"
    | "hk_br"
    | "hr_oib"
    | "hu_tin"
    | "id_npwp"
    | "il_vat"
    | "in_gst"
    | "is_vat"
    | "jp_cn"
    | "jp_rn"
    | "jp_trn"
    | "ke_pin"
    | "kr_brn"
    | "kz_bin"
    | "li_uid"
    | "mk_vat"
    | "mx_rfc"
    | "my_frp"
    | "my_itn"
    | "my_sst"
    | "ng_tin"
    | "no_vat"
    | "no_voec"
    | "nz_gst"
    | "om_vat"
    | "pe_ruc"
    | "ph_tin"
    | "ro_tin"
    | "rs_pib"
    | "ru_inn"
    | "ru_kpp"
    | "sa_vat"
    | "sg_gst"
    | "sg_uen"
    | "si_tin"
    | "sv_nit"
    | "th_vat"
    | "tr_tin"
    | "tw_vat"
    | "ua_vat"
    | "us_ein"
    | "uy_ruc"
    | "ve_rif"
    | "vn_tin"
    | "za_vat"
    | "mu_tan"
  type ApiTier = {
    bound?: number | null
    unit_amount: string
  }
  type ApiTierInput = {
    bound?: number | null
    unit_amount: number | string
  }
  type ApiTierType = "volume" | "graduated"
  type ApiTiers = {
    type: ApiTierType
    tiers: ApiTier[]
  }
  type ApiTiersInput = {
    type: ApiTierType
    tiers: ApiTierInput[]
  }
  type ApiTimeInterval = "year" | "month" | "week" | "day" | "hour"
  type ApiTrialInterval = "day" | "week" | "month" | "year"
  type ApiUniqueAggregation = {
    func?: "unique"
    property: string
  }
  type ApiUserEvent = {
    id: string
    timestamp: string
    organization_id: string
    customer_id: string | null
    customer: ApiCustomer | null
    external_customer_id: string | null
    member_id?: string | null
    external_member_id?: string | null
    child_count?: number
    parent_id?: string | null
    label: string
    name: string
    source: "user"
    metadata: ApiEventMetadataOutput
  }
  type ApiValidatedLicenseKey = {
    id: string
    created_at: string
    modified_at: string | null
    organization_id: string
    customer_id: string
    customer: ApiLicenseKeyCustomer
    member_id: string | null
    member: ApiLicenseKeyMember | null
    benefit_id: string
    key: string
    display_key: string
    status: "granted"
    limit_activations: number | null
    usage: number
    limit_usage: number | null
    validations: number
    last_validated_at: string | null
    expires_at: string | null
    subscription_id: string | null
    subscription: ApiLicenseKeySubscription | null
    order_id: string | null
    order: ApiLicenseKeyOrder | null
    activation?: ApiLicenseKeyActivationBase | null
  }
  type ApiWebhookDelivery = {
    created_at: string
    modified_at: string | null
    id: string
    succeeded: boolean
    http_code: number | null
    response: string | null
    webhook_event: ApiWebhookEvent
  }
  type ApiWebhookEndpoint = {
    external_id: string | null
    created_at: string
    modified_at: string | null
    id: string
    url: string
    name?: string | null
    api_version: string
    format: ApiWebhookFormat
    organization_id: string
    events: ApiWebhookEventType[]
    enabled: boolean
    uses_standard_webhook_signature: boolean
  }
  type ApiWebhookEndpointCreate = {
    url: string
    name?: string | null
    api_version?: "2026-04" | "2026-10" | "2027-01"
    format: "raw" | "discord" | "slack"
    events: ApiWebhookEventType[]
    organization_id?: string | null
  }
  type ApiWebhookEndpointUpdate = {
    url?: string
    name?: string | null
    api_version?: "2026-04" | "2026-10" | "2027-01"
    format?: "raw" | "discord" | "slack"
    events?: ApiWebhookEventType[]
    enabled?: boolean
  }
  type ApiWebhookEndpointWithSecret = {
    external_id: string | null
    created_at: string
    modified_at: string | null
    id: string
    url: string
    name?: string | null
    api_version: string
    format: ApiWebhookFormat
    secret: string
    organization_id: string
    events: ApiWebhookEventType[]
    enabled: boolean
    uses_standard_webhook_signature: boolean
  }
  type ApiWebhookEvent = {
    created_at: string
    modified_at: string | null
    id: string
    last_http_code?: number | null
    succeeded?: boolean | null
    skipped: boolean
    api_version: string
    payload: string | null
    type: ApiWebhookEventType
    is_archived: boolean
  }
  type ApiWebhookEventType =
    | "checkout.created"
    | "checkout.updated"
    | "checkout.expired"
    | "customer.created"
    | "customer.updated"
    | "customer.deleted"
    | "customer.state_changed"
    | "customer_seat.assigned"
    | "customer_seat.claimed"
    | "customer_seat.revoked"
    | "member.created"
    | "member.updated"
    | "member.deleted"
    | "order.created"
    | "order.updated"
    | "order.paid"
    | "order.refunded"
    | "subscription.created"
    | "subscription.updated"
    | "subscription.active"
    | "subscription.canceled"
    | "subscription.uncanceled"
    | "subscription.cycled"
    | "subscription.revoked"
    | "subscription.past_due"
    | "subscription.paused"
    | "subscription.resumed"
    | "subscription.migrated"
    | "refund.created"
    | "refund.updated"
    | "dispute.created"
    | "dispute.updated"
    | "product.created"
    | "product.updated"
    | "discount.created"
    | "discount.updated"
    | "discount.deleted"
    | "benefit.created"
    | "benefit.updated"
    | "benefit_grant.created"
    | "benefit_grant.cycled"
    | "benefit_grant.updated"
    | "benefit_grant.revoked"
    | "organization.updated"
  type ApiWebhookFormat = "raw" | "discord" | "slack" | "mcp"
  type DisputeStatus = "early_warning" | "prevented" | "needs_response" | "under_review" | "won" | "lost"
  export interface FakePolar {
    answer<M extends keyof PolarApi, P extends keyof PolarApi[M] & string>(
      method: M,
      path: P,
      body: PolarApi[M][P] extends {
        result: infer Data
      }
        ? Data
        : never,
    ): Promise<void>
    pay(
      customer: string,
      product: ProductName,
      options?: {
        quantity?: number
        tax?: number
        grant?: false
      },
    ): Promise<void>
    endTrial(customer: string, product: ProductName): Promise<void>
    renew(customer: string): Promise<void>
    failPayment(customer: string): Promise<void>
    cancel(
      customer: string,
      options?: {
        now?: boolean
      },
    ): Promise<void>
    dispute(customer: string, product: ProductName, status: DisputeStatus): Promise<void>
    refund(
      customer: string,
      product: ProductName,
      options?: {
        amount?: number
        revoke?: boolean
      },
    ): Promise<void>
    deliver(): Promise<void>
    holdWebhooks(): Promise<void>
    releaseWebhooks(options?: { twice?: boolean; reversed?: boolean; drop?: boolean }): Promise<void>
    usage(customer: string, meter: MeterName): Promise<number>
    fail(status: number | null): Promise<void>
    lag(options: { payment?: number; state?: number }): Promise<void>
    reset(): Promise<void>
  }
  interface HamurPolar {}
  type MeterName = NameOf<"meter">
  type NameOf<K extends string> = HamurPolar extends Record<K, infer Name extends string> ? Name : string
  interface PolarApi {
    DELETE: {
      "/v1/benefit-grants/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiBenefitGrant
      }
      "/v1/benefits/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: undefined
      }
      "/v1/checkout-links/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: undefined
      }
      "/v1/custom-fields/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: undefined
      }
      "/v1/customer-seats/{seat_id}": {
        args: [
          options: {
            params: {
              seat_id: string
            }
          },
        ]
        result: ApiCustomerSeat
      }
      "/v1/customers/external/{external_id}": {
        args: [
          options: {
            params: {
              external_id: string
            }
            query?: {
              anonymize?: boolean
            }
          },
        ]
        result: undefined
      }
      "/v1/customers/external/{external_id}/members/{member_external_id}": {
        args: [
          options: {
            params: {
              external_id: string
              member_external_id: string
            }
          },
        ]
        result: undefined
      }
      "/v1/customers/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            query?: {
              anonymize?: boolean
            }
          },
        ]
        result: undefined
      }
      "/v1/customers/{id}/members/{member_id}": {
        args: [
          options: {
            params: {
              id: string
              member_id: string
            }
          },
        ]
        result: undefined
      }
      "/v1/discounts/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: undefined
      }
      "/v1/files/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: undefined
      }
      "/v1/organizations/{id}/domains/{domain_id}": {
        args: [
          options: {
            params: {
              domain_id: string
              id: string
            }
          },
        ]
        result: undefined
      }
      "/v1/organizations/{id}/embed-hosts": {
        args: [
          options: {
            params: {
              id: string
            }
            query: {
              host: string
            }
          },
        ]
        result: ApiOrganizationEmbedHosts
      }
      "/v1/products/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: undefined
      }
      "/v1/subscriptions/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiSubscription
      }
      "/v1/webhooks/endpoints/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: undefined
      }
    }
    GET: {
      "/v1/benefit-grants/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              customer_id?: string | string[] | null
              external_customer_id?: string | string[] | null
              benefit_id?: string | string[] | null
              external_benefit_id?: string | string[] | null
              member_id?: string | string[] | null
              external_member_id?: string | string[] | null
              is_granted?: boolean | null
              page?: number
              limit?: number
              sorting?: ApiBenefitGrantSortProperty[] | null
            }
          },
        ]
        result: ApiListResource_BenefitGrant_
      }
      "/v1/benefits/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              type?: ApiBenefitType | ApiBenefitType[] | null
              id?: string | string[] | null
              external_id?: string | string[] | null
              exclude_id?: string | string[] | null
              catalog_id?: string | string[] | null
              catalog_status?: ApiCatalogStatus | ApiCatalogStatus[] | null
              query?: string | null
              page?: number
              limit?: number
              sorting?: ApiBenefitSortProperty[] | null
              metadata?: ApiMetadataQuery
            }
          },
        ]
        result: ApiListResource_Benefit_
      }
      "/v1/benefits/external/{external_id}": {
        args: [
          options: {
            params: {
              external_id: string
            }
          },
        ]
        result: ApiBenefit
      }
      "/v1/benefits/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiBenefit
      }
      "/v1/benefits/{id}/files": {
        args: [
          options: {
            params: {
              id: string
            }
            query?: {
              page?: number
              limit?: number
            }
          },
        ]
        result: ApiListResource_BenefitDownloadableFile_
      }
      "/v1/benefits/{id}/grants": {
        args: [
          options: {
            params: {
              id: string
            }
            query?: {
              is_granted?: boolean | null
              customer_id?: string | string[] | null
              member_id?: string | string[] | null
              page?: number
              limit?: number
            }
          },
        ]
        result: ApiListResource_BenefitGrant_
      }
      "/v1/checkout-links/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              product_id?: string | string[] | null
              page?: number
              limit?: number
              sorting?: ApiCheckoutLinkSortProperty[] | null
            }
          },
        ]
        result: ApiListResource_CheckoutLink_
      }
      "/v1/checkout-links/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiCheckoutLink
      }
      "/v1/checkouts/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              product_id?: string | string[] | null
              external_product_id?: string | string[] | null
              customer_id?: string | string[] | null
              external_customer_id?: string | string[] | null
              status?: ApiCheckoutStatus | ApiCheckoutStatus[] | null
              query?: string | null
              created_after?: string | null
              created_before?: string | null
              page?: number
              limit?: number
              sorting?: ApiCheckoutSortProperty[] | null
            }
          },
        ]
        result: ApiListResource_Checkout_
      }
      "/v1/checkouts/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiCheckout
      }
      "/v1/custom-fields/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              query?: string | null
              type?: ApiCustomFieldType | ApiCustomFieldType[] | null
              catalog_id?: string | string[] | null
              catalog_status?: ApiCatalogStatus | ApiCatalogStatus[] | null
              page?: number
              limit?: number
              sorting?: ApiCustomFieldSortProperty[] | null
            }
          },
        ]
        result: ApiListResource_CustomField_
      }
      "/v1/custom-fields/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiCustomField
      }
      "/v1/customer-meters/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              customer_id?: string | string[] | null
              external_customer_id?: string | string[] | null
              meter_id?: string | string[] | null
              external_meter_id?: string | string[] | null
              page?: number
              limit?: number
              sorting?: ApiCustomerMeterSortProperty[] | null
            }
          },
        ]
        result: ApiListResource_CustomerMeter_
      }
      "/v1/customer-meters/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiCustomerMeter
      }
      "/v1/customer-seats": {
        args: [
          options?: {
            query?: {
              subscription_id?: string | null
              order_id?: string | null
            }
          },
        ]
        result: ApiSeatsList
      }
      "/v1/customers/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              email?: string | null
              query?: string | null
              active?: boolean | null
              page?: number
              limit?: number
              sorting?: ApiCustomerSortProperty[] | null
              metadata?: ApiMetadataQuery
            }
          },
        ]
        result: ApiListResource_Customer_
      }
      "/v1/customers/external/{external_id}": {
        args: [
          options: {
            params: {
              external_id: string
            }
          },
        ]
        result: ApiCustomer
      }
      "/v1/customers/external/{external_id}/members": {
        args: [
          options: {
            params: {
              external_id: string
            }
            query?: {
              role?: ApiMemberRole | null
              page?: number
              limit?: number
              sorting?: ApiMemberSortProperty[] | null
            }
          },
        ]
        result: ApiListResource_Member_
      }
      "/v1/customers/external/{external_id}/members/{member_external_id}": {
        args: [
          options: {
            params: {
              external_id: string
              member_external_id: string
            }
          },
        ]
        result: ApiMember
      }
      "/v1/customers/external/{external_id}/payment-methods": {
        args: [
          options: {
            params: {
              external_id: string
            }
            query?: {
              page?: number
              limit?: number
            }
          },
        ]
        result: ApiListResource_PaymentMethod_
      }
      "/v1/customers/external/{external_id}/state": {
        args: [
          options: {
            params: {
              external_id: string
            }
          },
        ]
        result: ApiCustomerState
      }
      "/v1/customers/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiCustomer
      }
      "/v1/customers/{id}/members": {
        args: [
          options: {
            params: {
              id: string
            }
            query?: {
              role?: ApiMemberRole | null
              page?: number
              limit?: number
              sorting?: ApiMemberSortProperty[] | null
            }
          },
        ]
        result: ApiListResource_Member_
      }
      "/v1/customers/{id}/members/{member_id}": {
        args: [
          options: {
            params: {
              id: string
              member_id: string
            }
          },
        ]
        result: ApiMember
      }
      "/v1/customers/{id}/payment-methods": {
        args: [
          options: {
            params: {
              id: string
            }
            query?: {
              page?: number
              limit?: number
            }
          },
        ]
        result: ApiListResource_PaymentMethod_
      }
      "/v1/customers/{id}/state": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiCustomerState
      }
      "/v1/discounts/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              query?: string | null
              page?: number
              limit?: number
              sorting?: ApiDiscountSortProperty[] | null
            }
          },
        ]
        result: ApiListResource_Discount_
      }
      "/v1/discounts/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiDiscount
      }
      "/v1/disputes/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              order_id?: string | string[] | null
              status?: ApiDisputeStatus | ApiDisputeStatus[] | null
              page?: number
              limit?: number
              sorting?: ApiDisputeSortProperty[] | null
            }
          },
        ]
        result: ApiListResource_Dispute_
      }
      "/v1/disputes/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiDispute
      }
      "/v1/event-types/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              customer_id?: string | string[] | null
              external_customer_id?: string | string[] | null
              query?: string | null
              root_events?: boolean
              parent_id?: string | null
              source?: ApiEventSource | null
              page?: number
              limit?: number
              sorting?: ApiEventTypesSortProperty[] | null
            }
          },
        ]
        result: ApiListResource_EventTypeWithStats_
      }
      "/v1/events/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              query?: string | null
              filter?: string | null
              start_timestamp?: string | null
              end_timestamp?: string | null
              customer_id?: string | string[] | null
              external_customer_id?: string | string[] | null
              meter_id?: string | null
              name?: string | string[] | null
              source?: ApiEventSource | ApiEventSource[] | null
              parent_id?: string | null
              depth?: number | null
              page?: number
              limit?: number
              sorting?: ApiEventSortProperty[] | null
              metadata?: ApiMetadataQuery
            }
          },
        ]
        result: ApiListResource_Event_ | ApiListResourceWithCursorPagination_Event_
      }
      "/v1/events/names": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              customer_id?: string | string[] | null
              external_customer_id?: string | string[] | null
              source?: ApiEventSource | ApiEventSource[] | null
              query?: string | null
              page?: number
              limit?: number
              sorting?: ApiEventNamesSortProperty[] | null
            }
          },
        ]
        result: ApiListResource_EventName_
      }
      "/v1/events/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiEvent
      }
      "/v1/files/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              ids?: string | string[] | null
              page?: number
              limit?: number
            }
          },
        ]
        result: ApiListResource_FileRead_
      }
      "/v1/license-keys/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              benefit_id?: string | string[] | null
              status?: ApiLicenseKeyStatus | ApiLicenseKeyStatus[] | null
              page?: number
              limit?: number
            }
          },
        ]
        result: ApiListResource_LicenseKeyRead_
      }
      "/v1/license-keys/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiLicenseKeyWithActivations
      }
      "/v1/license-keys/{id}/activations/{activation_id}": {
        args: [
          options: {
            params: {
              id: string
              activation_id: string
            }
          },
        ]
        result: ApiLicenseKeyActivationRead
      }
      "/v1/meters/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              external_id?: string | string[] | null
              catalog_id?: string | string[] | null
              catalog_status?: ApiCatalogStatus | ApiCatalogStatus[] | null
              query?: string | null
              is_archived?: boolean | null
              page?: number
              limit?: number
              sorting?: ApiMeterSortProperty[] | null
              metadata?: ApiMetadataQuery
            }
          },
        ]
        result: ApiListResource_Meter_
      }
      "/v1/meters/external/{external_id}": {
        args: [
          options: {
            params: {
              external_id: string
            }
          },
        ]
        result: ApiMeter
      }
      "/v1/meters/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiMeter
      }
      "/v1/meters/{id}/quantities": {
        args: [
          options: {
            params: {
              id: string
            }
            query: {
              start_timestamp: string
              end_timestamp: string
              interval: ApiTimeInterval
              timezone?:
                | "Africa/Abidjan"
                | "Africa/Accra"
                | "Africa/Addis_Ababa"
                | "Africa/Algiers"
                | "Africa/Asmara"
                | "Africa/Asmera"
                | "Africa/Bamako"
                | "Africa/Bangui"
                | "Africa/Banjul"
                | "Africa/Bissau"
                | "Africa/Blantyre"
                | "Africa/Brazzaville"
                | "Africa/Bujumbura"
                | "Africa/Cairo"
                | "Africa/Casablanca"
                | "Africa/Ceuta"
                | "Africa/Conakry"
                | "Africa/Dakar"
                | "Africa/Dar_es_Salaam"
                | "Africa/Djibouti"
                | "Africa/Douala"
                | "Africa/El_Aaiun"
                | "Africa/Freetown"
                | "Africa/Gaborone"
                | "Africa/Harare"
                | "Africa/Johannesburg"
                | "Africa/Juba"
                | "Africa/Kampala"
                | "Africa/Khartoum"
                | "Africa/Kigali"
                | "Africa/Kinshasa"
                | "Africa/Lagos"
                | "Africa/Libreville"
                | "Africa/Lome"
                | "Africa/Luanda"
                | "Africa/Lubumbashi"
                | "Africa/Lusaka"
                | "Africa/Malabo"
                | "Africa/Maputo"
                | "Africa/Maseru"
                | "Africa/Mbabane"
                | "Africa/Mogadishu"
                | "Africa/Monrovia"
                | "Africa/Nairobi"
                | "Africa/Ndjamena"
                | "Africa/Niamey"
                | "Africa/Nouakchott"
                | "Africa/Ouagadougou"
                | "Africa/Porto-Novo"
                | "Africa/Sao_Tome"
                | "Africa/Timbuktu"
                | "Africa/Tripoli"
                | "Africa/Tunis"
                | "Africa/Windhoek"
                | "America/Adak"
                | "America/Anchorage"
                | "America/Anguilla"
                | "America/Antigua"
                | "America/Araguaina"
                | "America/Argentina/Buenos_Aires"
                | "America/Argentina/Catamarca"
                | "America/Argentina/ComodRivadavia"
                | "America/Argentina/Cordoba"
                | "America/Argentina/Jujuy"
                | "America/Argentina/La_Rioja"
                | "America/Argentina/Mendoza"
                | "America/Argentina/Rio_Gallegos"
                | "America/Argentina/Salta"
                | "America/Argentina/San_Juan"
                | "America/Argentina/San_Luis"
                | "America/Argentina/Tucuman"
                | "America/Argentina/Ushuaia"
                | "America/Aruba"
                | "America/Asuncion"
                | "America/Atikokan"
                | "America/Atka"
                | "America/Bahia"
                | "America/Bahia_Banderas"
                | "America/Barbados"
                | "America/Belem"
                | "America/Belize"
                | "America/Blanc-Sablon"
                | "America/Boa_Vista"
                | "America/Bogota"
                | "America/Boise"
                | "America/Buenos_Aires"
                | "America/Cambridge_Bay"
                | "America/Campo_Grande"
                | "America/Cancun"
                | "America/Caracas"
                | "America/Catamarca"
                | "America/Cayenne"
                | "America/Cayman"
                | "America/Chicago"
                | "America/Chihuahua"
                | "America/Ciudad_Juarez"
                | "America/Coral_Harbour"
                | "America/Cordoba"
                | "America/Costa_Rica"
                | "America/Coyhaique"
                | "America/Creston"
                | "America/Cuiaba"
                | "America/Curacao"
                | "America/Danmarkshavn"
                | "America/Dawson"
                | "America/Dawson_Creek"
                | "America/Denver"
                | "America/Detroit"
                | "America/Dominica"
                | "America/Edmonton"
                | "America/Eirunepe"
                | "America/El_Salvador"
                | "America/Ensenada"
                | "America/Fort_Nelson"
                | "America/Fort_Wayne"
                | "America/Fortaleza"
                | "America/Glace_Bay"
                | "America/Godthab"
                | "America/Goose_Bay"
                | "America/Grand_Turk"
                | "America/Grenada"
                | "America/Guadeloupe"
                | "America/Guatemala"
                | "America/Guayaquil"
                | "America/Guyana"
                | "America/Halifax"
                | "America/Havana"
                | "America/Hermosillo"
                | "America/Indiana/Indianapolis"
                | "America/Indiana/Knox"
                | "America/Indiana/Marengo"
                | "America/Indiana/Petersburg"
                | "America/Indiana/Tell_City"
                | "America/Indiana/Vevay"
                | "America/Indiana/Vincennes"
                | "America/Indiana/Winamac"
                | "America/Indianapolis"
                | "America/Inuvik"
                | "America/Iqaluit"
                | "America/Jamaica"
                | "America/Jujuy"
                | "America/Juneau"
                | "America/Kentucky/Louisville"
                | "America/Kentucky/Monticello"
                | "America/Knox_IN"
                | "America/Kralendijk"
                | "America/La_Paz"
                | "America/Lima"
                | "America/Los_Angeles"
                | "America/Louisville"
                | "America/Lower_Princes"
                | "America/Maceio"
                | "America/Managua"
                | "America/Manaus"
                | "America/Marigot"
                | "America/Martinique"
                | "America/Matamoros"
                | "America/Mazatlan"
                | "America/Mendoza"
                | "America/Menominee"
                | "America/Merida"
                | "America/Metlakatla"
                | "America/Mexico_City"
                | "America/Miquelon"
                | "America/Moncton"
                | "America/Monterrey"
                | "America/Montevideo"
                | "America/Montreal"
                | "America/Montserrat"
                | "America/Nassau"
                | "America/New_York"
                | "America/Nipigon"
                | "America/Nome"
                | "America/Noronha"
                | "America/North_Dakota/Beulah"
                | "America/North_Dakota/Center"
                | "America/North_Dakota/New_Salem"
                | "America/Nuuk"
                | "America/Ojinaga"
                | "America/Panama"
                | "America/Pangnirtung"
                | "America/Paramaribo"
                | "America/Phoenix"
                | "America/Port-au-Prince"
                | "America/Port_of_Spain"
                | "America/Porto_Acre"
                | "America/Porto_Velho"
                | "America/Puerto_Rico"
                | "America/Punta_Arenas"
                | "America/Rainy_River"
                | "America/Rankin_Inlet"
                | "America/Recife"
                | "America/Regina"
                | "America/Resolute"
                | "America/Rio_Branco"
                | "America/Rosario"
                | "America/Santa_Isabel"
                | "America/Santarem"
                | "America/Santiago"
                | "America/Santo_Domingo"
                | "America/Sao_Paulo"
                | "America/Scoresbysund"
                | "America/Shiprock"
                | "America/Sitka"
                | "America/St_Barthelemy"
                | "America/St_Johns"
                | "America/St_Kitts"
                | "America/St_Lucia"
                | "America/St_Thomas"
                | "America/St_Vincent"
                | "America/Swift_Current"
                | "America/Tegucigalpa"
                | "America/Thule"
                | "America/Thunder_Bay"
                | "America/Tijuana"
                | "America/Toronto"
                | "America/Tortola"
                | "America/Vancouver"
                | "America/Virgin"
                | "America/Whitehorse"
                | "America/Winnipeg"
                | "America/Yakutat"
                | "America/Yellowknife"
                | "Antarctica/Casey"
                | "Antarctica/Davis"
                | "Antarctica/DumontDUrville"
                | "Antarctica/Macquarie"
                | "Antarctica/Mawson"
                | "Antarctica/McMurdo"
                | "Antarctica/Palmer"
                | "Antarctica/Rothera"
                | "Antarctica/South_Pole"
                | "Antarctica/Syowa"
                | "Antarctica/Troll"
                | "Antarctica/Vostok"
                | "Arctic/Longyearbyen"
                | "Asia/Aden"
                | "Asia/Almaty"
                | "Asia/Amman"
                | "Asia/Anadyr"
                | "Asia/Aqtau"
                | "Asia/Aqtobe"
                | "Asia/Ashgabat"
                | "Asia/Ashkhabad"
                | "Asia/Atyrau"
                | "Asia/Baghdad"
                | "Asia/Bahrain"
                | "Asia/Baku"
                | "Asia/Bangkok"
                | "Asia/Barnaul"
                | "Asia/Beirut"
                | "Asia/Bishkek"
                | "Asia/Brunei"
                | "Asia/Calcutta"
                | "Asia/Chita"
                | "Asia/Choibalsan"
                | "Asia/Chongqing"
                | "Asia/Chungking"
                | "Asia/Colombo"
                | "Asia/Dacca"
                | "Asia/Damascus"
                | "Asia/Dhaka"
                | "Asia/Dili"
                | "Asia/Dubai"
                | "Asia/Dushanbe"
                | "Asia/Famagusta"
                | "Asia/Gaza"
                | "Asia/Harbin"
                | "Asia/Hebron"
                | "Asia/Ho_Chi_Minh"
                | "Asia/Hong_Kong"
                | "Asia/Hovd"
                | "Asia/Irkutsk"
                | "Asia/Istanbul"
                | "Asia/Jakarta"
                | "Asia/Jayapura"
                | "Asia/Jerusalem"
                | "Asia/Kabul"
                | "Asia/Kamchatka"
                | "Asia/Karachi"
                | "Asia/Kashgar"
                | "Asia/Kathmandu"
                | "Asia/Katmandu"
                | "Asia/Khandyga"
                | "Asia/Kolkata"
                | "Asia/Krasnoyarsk"
                | "Asia/Kuala_Lumpur"
                | "Asia/Kuching"
                | "Asia/Kuwait"
                | "Asia/Macao"
                | "Asia/Macau"
                | "Asia/Magadan"
                | "Asia/Makassar"
                | "Asia/Manila"
                | "Asia/Muscat"
                | "Asia/Nicosia"
                | "Asia/Novokuznetsk"
                | "Asia/Novosibirsk"
                | "Asia/Omsk"
                | "Asia/Oral"
                | "Asia/Phnom_Penh"
                | "Asia/Pontianak"
                | "Asia/Pyongyang"
                | "Asia/Qatar"
                | "Asia/Qostanay"
                | "Asia/Qyzylorda"
                | "Asia/Rangoon"
                | "Asia/Riyadh"
                | "Asia/Saigon"
                | "Asia/Sakhalin"
                | "Asia/Samarkand"
                | "Asia/Seoul"
                | "Asia/Shanghai"
                | "Asia/Singapore"
                | "Asia/Srednekolymsk"
                | "Asia/Taipei"
                | "Asia/Tashkent"
                | "Asia/Tbilisi"
                | "Asia/Tehran"
                | "Asia/Tel_Aviv"
                | "Asia/Thimbu"
                | "Asia/Thimphu"
                | "Asia/Tokyo"
                | "Asia/Tomsk"
                | "Asia/Ujung_Pandang"
                | "Asia/Ulaanbaatar"
                | "Asia/Ulan_Bator"
                | "Asia/Urumqi"
                | "Asia/Ust-Nera"
                | "Asia/Vientiane"
                | "Asia/Vladivostok"
                | "Asia/Yakutsk"
                | "Asia/Yangon"
                | "Asia/Yekaterinburg"
                | "Asia/Yerevan"
                | "Atlantic/Azores"
                | "Atlantic/Bermuda"
                | "Atlantic/Canary"
                | "Atlantic/Cape_Verde"
                | "Atlantic/Faeroe"
                | "Atlantic/Faroe"
                | "Atlantic/Jan_Mayen"
                | "Atlantic/Madeira"
                | "Atlantic/Reykjavik"
                | "Atlantic/South_Georgia"
                | "Atlantic/St_Helena"
                | "Atlantic/Stanley"
                | "Australia/ACT"
                | "Australia/Adelaide"
                | "Australia/Brisbane"
                | "Australia/Broken_Hill"
                | "Australia/Canberra"
                | "Australia/Currie"
                | "Australia/Darwin"
                | "Australia/Eucla"
                | "Australia/Hobart"
                | "Australia/LHI"
                | "Australia/Lindeman"
                | "Australia/Lord_Howe"
                | "Australia/Melbourne"
                | "Australia/NSW"
                | "Australia/North"
                | "Australia/Perth"
                | "Australia/Queensland"
                | "Australia/South"
                | "Australia/Sydney"
                | "Australia/Tasmania"
                | "Australia/Victoria"
                | "Australia/West"
                | "Australia/Yancowinna"
                | "Brazil/Acre"
                | "Brazil/DeNoronha"
                | "Brazil/East"
                | "Brazil/West"
                | "CET"
                | "CST6CDT"
                | "Canada/Atlantic"
                | "Canada/Central"
                | "Canada/Eastern"
                | "Canada/Mountain"
                | "Canada/Newfoundland"
                | "Canada/Pacific"
                | "Canada/Saskatchewan"
                | "Canada/Yukon"
                | "Chile/Continental"
                | "Chile/EasterIsland"
                | "Cuba"
                | "EET"
                | "EST"
                | "EST5EDT"
                | "Egypt"
                | "Eire"
                | "Etc/GMT"
                | "Etc/GMT+0"
                | "Etc/GMT+1"
                | "Etc/GMT+10"
                | "Etc/GMT+11"
                | "Etc/GMT+12"
                | "Etc/GMT+2"
                | "Etc/GMT+3"
                | "Etc/GMT+4"
                | "Etc/GMT+5"
                | "Etc/GMT+6"
                | "Etc/GMT+7"
                | "Etc/GMT+8"
                | "Etc/GMT+9"
                | "Etc/GMT-0"
                | "Etc/GMT-1"
                | "Etc/GMT-10"
                | "Etc/GMT-11"
                | "Etc/GMT-12"
                | "Etc/GMT-13"
                | "Etc/GMT-14"
                | "Etc/GMT-2"
                | "Etc/GMT-3"
                | "Etc/GMT-4"
                | "Etc/GMT-5"
                | "Etc/GMT-6"
                | "Etc/GMT-7"
                | "Etc/GMT-8"
                | "Etc/GMT-9"
                | "Etc/GMT0"
                | "Etc/Greenwich"
                | "Etc/UCT"
                | "Etc/UTC"
                | "Etc/Universal"
                | "Etc/Zulu"
                | "Europe/Amsterdam"
                | "Europe/Andorra"
                | "Europe/Astrakhan"
                | "Europe/Athens"
                | "Europe/Belfast"
                | "Europe/Belgrade"
                | "Europe/Berlin"
                | "Europe/Bratislava"
                | "Europe/Brussels"
                | "Europe/Bucharest"
                | "Europe/Budapest"
                | "Europe/Busingen"
                | "Europe/Chisinau"
                | "Europe/Copenhagen"
                | "Europe/Dublin"
                | "Europe/Gibraltar"
                | "Europe/Guernsey"
                | "Europe/Helsinki"
                | "Europe/Isle_of_Man"
                | "Europe/Istanbul"
                | "Europe/Jersey"
                | "Europe/Kaliningrad"
                | "Europe/Kiev"
                | "Europe/Kirov"
                | "Europe/Kyiv"
                | "Europe/Lisbon"
                | "Europe/Ljubljana"
                | "Europe/London"
                | "Europe/Luxembourg"
                | "Europe/Madrid"
                | "Europe/Malta"
                | "Europe/Mariehamn"
                | "Europe/Minsk"
                | "Europe/Monaco"
                | "Europe/Moscow"
                | "Europe/Nicosia"
                | "Europe/Oslo"
                | "Europe/Paris"
                | "Europe/Podgorica"
                | "Europe/Prague"
                | "Europe/Riga"
                | "Europe/Rome"
                | "Europe/Samara"
                | "Europe/San_Marino"
                | "Europe/Sarajevo"
                | "Europe/Saratov"
                | "Europe/Simferopol"
                | "Europe/Skopje"
                | "Europe/Sofia"
                | "Europe/Stockholm"
                | "Europe/Tallinn"
                | "Europe/Tirane"
                | "Europe/Tiraspol"
                | "Europe/Ulyanovsk"
                | "Europe/Uzhgorod"
                | "Europe/Vaduz"
                | "Europe/Vatican"
                | "Europe/Vienna"
                | "Europe/Vilnius"
                | "Europe/Volgograd"
                | "Europe/Warsaw"
                | "Europe/Zagreb"
                | "Europe/Zaporozhye"
                | "Europe/Zurich"
                | "Factory"
                | "GB"
                | "GB-Eire"
                | "GMT"
                | "GMT+0"
                | "GMT-0"
                | "GMT0"
                | "Greenwich"
                | "HST"
                | "Hongkong"
                | "Iceland"
                | "Indian/Antananarivo"
                | "Indian/Chagos"
                | "Indian/Christmas"
                | "Indian/Cocos"
                | "Indian/Comoro"
                | "Indian/Kerguelen"
                | "Indian/Mahe"
                | "Indian/Maldives"
                | "Indian/Mauritius"
                | "Indian/Mayotte"
                | "Indian/Reunion"
                | "Iran"
                | "Israel"
                | "Jamaica"
                | "Japan"
                | "Kwajalein"
                | "Libya"
                | "MET"
                | "MST"
                | "MST7MDT"
                | "Mexico/BajaNorte"
                | "Mexico/BajaSur"
                | "Mexico/General"
                | "NZ"
                | "NZ-CHAT"
                | "Navajo"
                | "PRC"
                | "PST8PDT"
                | "Pacific/Apia"
                | "Pacific/Auckland"
                | "Pacific/Bougainville"
                | "Pacific/Chatham"
                | "Pacific/Chuuk"
                | "Pacific/Easter"
                | "Pacific/Efate"
                | "Pacific/Enderbury"
                | "Pacific/Fakaofo"
                | "Pacific/Fiji"
                | "Pacific/Funafuti"
                | "Pacific/Galapagos"
                | "Pacific/Gambier"
                | "Pacific/Guadalcanal"
                | "Pacific/Guam"
                | "Pacific/Honolulu"
                | "Pacific/Johnston"
                | "Pacific/Kanton"
                | "Pacific/Kiritimati"
                | "Pacific/Kosrae"
                | "Pacific/Kwajalein"
                | "Pacific/Majuro"
                | "Pacific/Marquesas"
                | "Pacific/Midway"
                | "Pacific/Nauru"
                | "Pacific/Niue"
                | "Pacific/Norfolk"
                | "Pacific/Noumea"
                | "Pacific/Pago_Pago"
                | "Pacific/Palau"
                | "Pacific/Pitcairn"
                | "Pacific/Pohnpei"
                | "Pacific/Ponape"
                | "Pacific/Port_Moresby"
                | "Pacific/Rarotonga"
                | "Pacific/Saipan"
                | "Pacific/Samoa"
                | "Pacific/Tahiti"
                | "Pacific/Tarawa"
                | "Pacific/Tongatapu"
                | "Pacific/Truk"
                | "Pacific/Wake"
                | "Pacific/Wallis"
                | "Pacific/Yap"
                | "Poland"
                | "Portugal"
                | "ROC"
                | "ROK"
                | "Singapore"
                | "Turkey"
                | "UCT"
                | "US/Alaska"
                | "US/Aleutian"
                | "US/Arizona"
                | "US/Central"
                | "US/East-Indiana"
                | "US/Eastern"
                | "US/Hawaii"
                | "US/Indiana-Starke"
                | "US/Michigan"
                | "US/Mountain"
                | "US/Pacific"
                | "US/Samoa"
                | "UTC"
                | "Universal"
                | "W-SU"
                | "WET"
                | "Zulu"
              customer_id?: string | string[] | null
              external_customer_id?: string | string[] | null
              customer_aggregation_function?: ApiAggregationFunction | null
              metadata?: ApiMetadataQuery
            }
          },
        ]
        result: ApiMeterQuantities
      }
      "/v1/metrics/": {
        args: [
          options: {
            query: {
              start_date: string
              end_date: string
              timezone?:
                | "Africa/Abidjan"
                | "Africa/Accra"
                | "Africa/Addis_Ababa"
                | "Africa/Algiers"
                | "Africa/Asmara"
                | "Africa/Asmera"
                | "Africa/Bamako"
                | "Africa/Bangui"
                | "Africa/Banjul"
                | "Africa/Bissau"
                | "Africa/Blantyre"
                | "Africa/Brazzaville"
                | "Africa/Bujumbura"
                | "Africa/Cairo"
                | "Africa/Casablanca"
                | "Africa/Ceuta"
                | "Africa/Conakry"
                | "Africa/Dakar"
                | "Africa/Dar_es_Salaam"
                | "Africa/Djibouti"
                | "Africa/Douala"
                | "Africa/El_Aaiun"
                | "Africa/Freetown"
                | "Africa/Gaborone"
                | "Africa/Harare"
                | "Africa/Johannesburg"
                | "Africa/Juba"
                | "Africa/Kampala"
                | "Africa/Khartoum"
                | "Africa/Kigali"
                | "Africa/Kinshasa"
                | "Africa/Lagos"
                | "Africa/Libreville"
                | "Africa/Lome"
                | "Africa/Luanda"
                | "Africa/Lubumbashi"
                | "Africa/Lusaka"
                | "Africa/Malabo"
                | "Africa/Maputo"
                | "Africa/Maseru"
                | "Africa/Mbabane"
                | "Africa/Mogadishu"
                | "Africa/Monrovia"
                | "Africa/Nairobi"
                | "Africa/Ndjamena"
                | "Africa/Niamey"
                | "Africa/Nouakchott"
                | "Africa/Ouagadougou"
                | "Africa/Porto-Novo"
                | "Africa/Sao_Tome"
                | "Africa/Timbuktu"
                | "Africa/Tripoli"
                | "Africa/Tunis"
                | "Africa/Windhoek"
                | "America/Adak"
                | "America/Anchorage"
                | "America/Anguilla"
                | "America/Antigua"
                | "America/Araguaina"
                | "America/Argentina/Buenos_Aires"
                | "America/Argentina/Catamarca"
                | "America/Argentina/ComodRivadavia"
                | "America/Argentina/Cordoba"
                | "America/Argentina/Jujuy"
                | "America/Argentina/La_Rioja"
                | "America/Argentina/Mendoza"
                | "America/Argentina/Rio_Gallegos"
                | "America/Argentina/Salta"
                | "America/Argentina/San_Juan"
                | "America/Argentina/San_Luis"
                | "America/Argentina/Tucuman"
                | "America/Argentina/Ushuaia"
                | "America/Aruba"
                | "America/Asuncion"
                | "America/Atikokan"
                | "America/Atka"
                | "America/Bahia"
                | "America/Bahia_Banderas"
                | "America/Barbados"
                | "America/Belem"
                | "America/Belize"
                | "America/Blanc-Sablon"
                | "America/Boa_Vista"
                | "America/Bogota"
                | "America/Boise"
                | "America/Buenos_Aires"
                | "America/Cambridge_Bay"
                | "America/Campo_Grande"
                | "America/Cancun"
                | "America/Caracas"
                | "America/Catamarca"
                | "America/Cayenne"
                | "America/Cayman"
                | "America/Chicago"
                | "America/Chihuahua"
                | "America/Ciudad_Juarez"
                | "America/Coral_Harbour"
                | "America/Cordoba"
                | "America/Costa_Rica"
                | "America/Coyhaique"
                | "America/Creston"
                | "America/Cuiaba"
                | "America/Curacao"
                | "America/Danmarkshavn"
                | "America/Dawson"
                | "America/Dawson_Creek"
                | "America/Denver"
                | "America/Detroit"
                | "America/Dominica"
                | "America/Edmonton"
                | "America/Eirunepe"
                | "America/El_Salvador"
                | "America/Ensenada"
                | "America/Fort_Nelson"
                | "America/Fort_Wayne"
                | "America/Fortaleza"
                | "America/Glace_Bay"
                | "America/Godthab"
                | "America/Goose_Bay"
                | "America/Grand_Turk"
                | "America/Grenada"
                | "America/Guadeloupe"
                | "America/Guatemala"
                | "America/Guayaquil"
                | "America/Guyana"
                | "America/Halifax"
                | "America/Havana"
                | "America/Hermosillo"
                | "America/Indiana/Indianapolis"
                | "America/Indiana/Knox"
                | "America/Indiana/Marengo"
                | "America/Indiana/Petersburg"
                | "America/Indiana/Tell_City"
                | "America/Indiana/Vevay"
                | "America/Indiana/Vincennes"
                | "America/Indiana/Winamac"
                | "America/Indianapolis"
                | "America/Inuvik"
                | "America/Iqaluit"
                | "America/Jamaica"
                | "America/Jujuy"
                | "America/Juneau"
                | "America/Kentucky/Louisville"
                | "America/Kentucky/Monticello"
                | "America/Knox_IN"
                | "America/Kralendijk"
                | "America/La_Paz"
                | "America/Lima"
                | "America/Los_Angeles"
                | "America/Louisville"
                | "America/Lower_Princes"
                | "America/Maceio"
                | "America/Managua"
                | "America/Manaus"
                | "America/Marigot"
                | "America/Martinique"
                | "America/Matamoros"
                | "America/Mazatlan"
                | "America/Mendoza"
                | "America/Menominee"
                | "America/Merida"
                | "America/Metlakatla"
                | "America/Mexico_City"
                | "America/Miquelon"
                | "America/Moncton"
                | "America/Monterrey"
                | "America/Montevideo"
                | "America/Montreal"
                | "America/Montserrat"
                | "America/Nassau"
                | "America/New_York"
                | "America/Nipigon"
                | "America/Nome"
                | "America/Noronha"
                | "America/North_Dakota/Beulah"
                | "America/North_Dakota/Center"
                | "America/North_Dakota/New_Salem"
                | "America/Nuuk"
                | "America/Ojinaga"
                | "America/Panama"
                | "America/Pangnirtung"
                | "America/Paramaribo"
                | "America/Phoenix"
                | "America/Port-au-Prince"
                | "America/Port_of_Spain"
                | "America/Porto_Acre"
                | "America/Porto_Velho"
                | "America/Puerto_Rico"
                | "America/Punta_Arenas"
                | "America/Rainy_River"
                | "America/Rankin_Inlet"
                | "America/Recife"
                | "America/Regina"
                | "America/Resolute"
                | "America/Rio_Branco"
                | "America/Rosario"
                | "America/Santa_Isabel"
                | "America/Santarem"
                | "America/Santiago"
                | "America/Santo_Domingo"
                | "America/Sao_Paulo"
                | "America/Scoresbysund"
                | "America/Shiprock"
                | "America/Sitka"
                | "America/St_Barthelemy"
                | "America/St_Johns"
                | "America/St_Kitts"
                | "America/St_Lucia"
                | "America/St_Thomas"
                | "America/St_Vincent"
                | "America/Swift_Current"
                | "America/Tegucigalpa"
                | "America/Thule"
                | "America/Thunder_Bay"
                | "America/Tijuana"
                | "America/Toronto"
                | "America/Tortola"
                | "America/Vancouver"
                | "America/Virgin"
                | "America/Whitehorse"
                | "America/Winnipeg"
                | "America/Yakutat"
                | "America/Yellowknife"
                | "Antarctica/Casey"
                | "Antarctica/Davis"
                | "Antarctica/DumontDUrville"
                | "Antarctica/Macquarie"
                | "Antarctica/Mawson"
                | "Antarctica/McMurdo"
                | "Antarctica/Palmer"
                | "Antarctica/Rothera"
                | "Antarctica/South_Pole"
                | "Antarctica/Syowa"
                | "Antarctica/Troll"
                | "Antarctica/Vostok"
                | "Arctic/Longyearbyen"
                | "Asia/Aden"
                | "Asia/Almaty"
                | "Asia/Amman"
                | "Asia/Anadyr"
                | "Asia/Aqtau"
                | "Asia/Aqtobe"
                | "Asia/Ashgabat"
                | "Asia/Ashkhabad"
                | "Asia/Atyrau"
                | "Asia/Baghdad"
                | "Asia/Bahrain"
                | "Asia/Baku"
                | "Asia/Bangkok"
                | "Asia/Barnaul"
                | "Asia/Beirut"
                | "Asia/Bishkek"
                | "Asia/Brunei"
                | "Asia/Calcutta"
                | "Asia/Chita"
                | "Asia/Choibalsan"
                | "Asia/Chongqing"
                | "Asia/Chungking"
                | "Asia/Colombo"
                | "Asia/Dacca"
                | "Asia/Damascus"
                | "Asia/Dhaka"
                | "Asia/Dili"
                | "Asia/Dubai"
                | "Asia/Dushanbe"
                | "Asia/Famagusta"
                | "Asia/Gaza"
                | "Asia/Harbin"
                | "Asia/Hebron"
                | "Asia/Ho_Chi_Minh"
                | "Asia/Hong_Kong"
                | "Asia/Hovd"
                | "Asia/Irkutsk"
                | "Asia/Istanbul"
                | "Asia/Jakarta"
                | "Asia/Jayapura"
                | "Asia/Jerusalem"
                | "Asia/Kabul"
                | "Asia/Kamchatka"
                | "Asia/Karachi"
                | "Asia/Kashgar"
                | "Asia/Kathmandu"
                | "Asia/Katmandu"
                | "Asia/Khandyga"
                | "Asia/Kolkata"
                | "Asia/Krasnoyarsk"
                | "Asia/Kuala_Lumpur"
                | "Asia/Kuching"
                | "Asia/Kuwait"
                | "Asia/Macao"
                | "Asia/Macau"
                | "Asia/Magadan"
                | "Asia/Makassar"
                | "Asia/Manila"
                | "Asia/Muscat"
                | "Asia/Nicosia"
                | "Asia/Novokuznetsk"
                | "Asia/Novosibirsk"
                | "Asia/Omsk"
                | "Asia/Oral"
                | "Asia/Phnom_Penh"
                | "Asia/Pontianak"
                | "Asia/Pyongyang"
                | "Asia/Qatar"
                | "Asia/Qostanay"
                | "Asia/Qyzylorda"
                | "Asia/Rangoon"
                | "Asia/Riyadh"
                | "Asia/Saigon"
                | "Asia/Sakhalin"
                | "Asia/Samarkand"
                | "Asia/Seoul"
                | "Asia/Shanghai"
                | "Asia/Singapore"
                | "Asia/Srednekolymsk"
                | "Asia/Taipei"
                | "Asia/Tashkent"
                | "Asia/Tbilisi"
                | "Asia/Tehran"
                | "Asia/Tel_Aviv"
                | "Asia/Thimbu"
                | "Asia/Thimphu"
                | "Asia/Tokyo"
                | "Asia/Tomsk"
                | "Asia/Ujung_Pandang"
                | "Asia/Ulaanbaatar"
                | "Asia/Ulan_Bator"
                | "Asia/Urumqi"
                | "Asia/Ust-Nera"
                | "Asia/Vientiane"
                | "Asia/Vladivostok"
                | "Asia/Yakutsk"
                | "Asia/Yangon"
                | "Asia/Yekaterinburg"
                | "Asia/Yerevan"
                | "Atlantic/Azores"
                | "Atlantic/Bermuda"
                | "Atlantic/Canary"
                | "Atlantic/Cape_Verde"
                | "Atlantic/Faeroe"
                | "Atlantic/Faroe"
                | "Atlantic/Jan_Mayen"
                | "Atlantic/Madeira"
                | "Atlantic/Reykjavik"
                | "Atlantic/South_Georgia"
                | "Atlantic/St_Helena"
                | "Atlantic/Stanley"
                | "Australia/ACT"
                | "Australia/Adelaide"
                | "Australia/Brisbane"
                | "Australia/Broken_Hill"
                | "Australia/Canberra"
                | "Australia/Currie"
                | "Australia/Darwin"
                | "Australia/Eucla"
                | "Australia/Hobart"
                | "Australia/LHI"
                | "Australia/Lindeman"
                | "Australia/Lord_Howe"
                | "Australia/Melbourne"
                | "Australia/NSW"
                | "Australia/North"
                | "Australia/Perth"
                | "Australia/Queensland"
                | "Australia/South"
                | "Australia/Sydney"
                | "Australia/Tasmania"
                | "Australia/Victoria"
                | "Australia/West"
                | "Australia/Yancowinna"
                | "Brazil/Acre"
                | "Brazil/DeNoronha"
                | "Brazil/East"
                | "Brazil/West"
                | "CET"
                | "CST6CDT"
                | "Canada/Atlantic"
                | "Canada/Central"
                | "Canada/Eastern"
                | "Canada/Mountain"
                | "Canada/Newfoundland"
                | "Canada/Pacific"
                | "Canada/Saskatchewan"
                | "Canada/Yukon"
                | "Chile/Continental"
                | "Chile/EasterIsland"
                | "Cuba"
                | "EET"
                | "EST"
                | "EST5EDT"
                | "Egypt"
                | "Eire"
                | "Etc/GMT"
                | "Etc/GMT+0"
                | "Etc/GMT+1"
                | "Etc/GMT+10"
                | "Etc/GMT+11"
                | "Etc/GMT+12"
                | "Etc/GMT+2"
                | "Etc/GMT+3"
                | "Etc/GMT+4"
                | "Etc/GMT+5"
                | "Etc/GMT+6"
                | "Etc/GMT+7"
                | "Etc/GMT+8"
                | "Etc/GMT+9"
                | "Etc/GMT-0"
                | "Etc/GMT-1"
                | "Etc/GMT-10"
                | "Etc/GMT-11"
                | "Etc/GMT-12"
                | "Etc/GMT-13"
                | "Etc/GMT-14"
                | "Etc/GMT-2"
                | "Etc/GMT-3"
                | "Etc/GMT-4"
                | "Etc/GMT-5"
                | "Etc/GMT-6"
                | "Etc/GMT-7"
                | "Etc/GMT-8"
                | "Etc/GMT-9"
                | "Etc/GMT0"
                | "Etc/Greenwich"
                | "Etc/UCT"
                | "Etc/UTC"
                | "Etc/Universal"
                | "Etc/Zulu"
                | "Europe/Amsterdam"
                | "Europe/Andorra"
                | "Europe/Astrakhan"
                | "Europe/Athens"
                | "Europe/Belfast"
                | "Europe/Belgrade"
                | "Europe/Berlin"
                | "Europe/Bratislava"
                | "Europe/Brussels"
                | "Europe/Bucharest"
                | "Europe/Budapest"
                | "Europe/Busingen"
                | "Europe/Chisinau"
                | "Europe/Copenhagen"
                | "Europe/Dublin"
                | "Europe/Gibraltar"
                | "Europe/Guernsey"
                | "Europe/Helsinki"
                | "Europe/Isle_of_Man"
                | "Europe/Istanbul"
                | "Europe/Jersey"
                | "Europe/Kaliningrad"
                | "Europe/Kiev"
                | "Europe/Kirov"
                | "Europe/Kyiv"
                | "Europe/Lisbon"
                | "Europe/Ljubljana"
                | "Europe/London"
                | "Europe/Luxembourg"
                | "Europe/Madrid"
                | "Europe/Malta"
                | "Europe/Mariehamn"
                | "Europe/Minsk"
                | "Europe/Monaco"
                | "Europe/Moscow"
                | "Europe/Nicosia"
                | "Europe/Oslo"
                | "Europe/Paris"
                | "Europe/Podgorica"
                | "Europe/Prague"
                | "Europe/Riga"
                | "Europe/Rome"
                | "Europe/Samara"
                | "Europe/San_Marino"
                | "Europe/Sarajevo"
                | "Europe/Saratov"
                | "Europe/Simferopol"
                | "Europe/Skopje"
                | "Europe/Sofia"
                | "Europe/Stockholm"
                | "Europe/Tallinn"
                | "Europe/Tirane"
                | "Europe/Tiraspol"
                | "Europe/Ulyanovsk"
                | "Europe/Uzhgorod"
                | "Europe/Vaduz"
                | "Europe/Vatican"
                | "Europe/Vienna"
                | "Europe/Vilnius"
                | "Europe/Volgograd"
                | "Europe/Warsaw"
                | "Europe/Zagreb"
                | "Europe/Zaporozhye"
                | "Europe/Zurich"
                | "Factory"
                | "GB"
                | "GB-Eire"
                | "GMT"
                | "GMT+0"
                | "GMT-0"
                | "GMT0"
                | "Greenwich"
                | "HST"
                | "Hongkong"
                | "Iceland"
                | "Indian/Antananarivo"
                | "Indian/Chagos"
                | "Indian/Christmas"
                | "Indian/Cocos"
                | "Indian/Comoro"
                | "Indian/Kerguelen"
                | "Indian/Mahe"
                | "Indian/Maldives"
                | "Indian/Mauritius"
                | "Indian/Mayotte"
                | "Indian/Reunion"
                | "Iran"
                | "Israel"
                | "Jamaica"
                | "Japan"
                | "Kwajalein"
                | "Libya"
                | "MET"
                | "MST"
                | "MST7MDT"
                | "Mexico/BajaNorte"
                | "Mexico/BajaSur"
                | "Mexico/General"
                | "NZ"
                | "NZ-CHAT"
                | "Navajo"
                | "PRC"
                | "PST8PDT"
                | "Pacific/Apia"
                | "Pacific/Auckland"
                | "Pacific/Bougainville"
                | "Pacific/Chatham"
                | "Pacific/Chuuk"
                | "Pacific/Easter"
                | "Pacific/Efate"
                | "Pacific/Enderbury"
                | "Pacific/Fakaofo"
                | "Pacific/Fiji"
                | "Pacific/Funafuti"
                | "Pacific/Galapagos"
                | "Pacific/Gambier"
                | "Pacific/Guadalcanal"
                | "Pacific/Guam"
                | "Pacific/Honolulu"
                | "Pacific/Johnston"
                | "Pacific/Kanton"
                | "Pacific/Kiritimati"
                | "Pacific/Kosrae"
                | "Pacific/Kwajalein"
                | "Pacific/Majuro"
                | "Pacific/Marquesas"
                | "Pacific/Midway"
                | "Pacific/Nauru"
                | "Pacific/Niue"
                | "Pacific/Norfolk"
                | "Pacific/Noumea"
                | "Pacific/Pago_Pago"
                | "Pacific/Palau"
                | "Pacific/Pitcairn"
                | "Pacific/Pohnpei"
                | "Pacific/Ponape"
                | "Pacific/Port_Moresby"
                | "Pacific/Rarotonga"
                | "Pacific/Saipan"
                | "Pacific/Samoa"
                | "Pacific/Tahiti"
                | "Pacific/Tarawa"
                | "Pacific/Tongatapu"
                | "Pacific/Truk"
                | "Pacific/Wake"
                | "Pacific/Wallis"
                | "Pacific/Yap"
                | "Poland"
                | "Portugal"
                | "ROC"
                | "ROK"
                | "Singapore"
                | "Turkey"
                | "UCT"
                | "US/Alaska"
                | "US/Aleutian"
                | "US/Arizona"
                | "US/Central"
                | "US/East-Indiana"
                | "US/Eastern"
                | "US/Hawaii"
                | "US/Indiana-Starke"
                | "US/Michigan"
                | "US/Mountain"
                | "US/Pacific"
                | "US/Samoa"
                | "UTC"
                | "Universal"
                | "W-SU"
                | "WET"
                | "Zulu"
              interval: ApiTimeInterval
              organization_id?: string | string[] | null
              product_id?: string | string[] | null
              external_product_id?: string | string[] | null
              billing_type?: ApiProductBillingType | ApiProductBillingType[] | null
              customer_id?: string | string[] | null
              metrics?: string[] | null
            }
          },
        ]
        result: ApiMetricsResponse
      }
      "/v1/metrics/limits": {
        args: []
        result: ApiMetricsLimits
      }
      "/v1/orders/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              product_id?: string | string[] | null
              external_product_id?: string | string[] | null
              product_billing_type?: ApiProductBillingType | ApiProductBillingType[] | null
              discount_id?: string | string[] | null
              customer_id?: string | string[] | null
              external_customer_id?: string | string[] | null
              checkout_id?: string | string[] | null
              subscription_id?: string | string[] | null
              status?: ApiOrderStatus | ApiOrderStatus[] | null
              billing_reason?: ApiOrderBillingReason | ApiOrderBillingReason[] | null
              custom_field_slug?: string | string[] | null
              query?: string | null
              created_after?: string | null
              created_before?: string | null
              page?: number
              limit?: number
              sorting?: ApiOrderSortProperty[] | null
              metadata?: ApiMetadataQuery
            }
          },
        ]
        result: ApiListResource_Order_
      }
      "/v1/orders/export": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              product_id?: string | string[] | null
              external_product_id?: string | string[] | null
              status?: ApiOrderStatus | ApiOrderStatus[] | null
              created_after?: string | null
              created_before?: string | null
              timezone?: string
              columns?: ApiOrderExportColumn | ApiOrderExportColumn[] | null
            }
          },
        ]
        result: string
      }
      "/v1/orders/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiOrder
      }
      "/v1/orders/{id}/invoice": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiOrderInvoice
      }
      "/v1/orders/{id}/receipt": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiOrderReceipt | undefined
      }
      "/v1/organizations/": {
        args: [
          options?: {
            query?: {
              slug?: string | null
              external_id?: string | string[] | null
              page?: number
              limit?: number
              sorting?: ApiOrganizationSortProperty[] | null
            }
          },
        ]
        result: ApiListResource_Organization_
      }
      "/v1/organizations/external/{external_id}": {
        args: [
          options: {
            params: {
              external_id: string
            }
          },
        ]
        result: ApiOrganization
      }
      "/v1/organizations/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiOrganization
      }
      "/v1/organizations/{id}/domains/": {
        args: [
          options: {
            params: {
              id: string
            }
            query?: {
              page?: number
              limit?: number
            }
          },
        ]
        result: ApiListResource_OrganizationDomain_
      }
      "/v1/organizations/{id}/embed-hosts": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiOrganizationEmbedHosts
      }
      "/v1/payments/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              checkout_id?: string | string[] | null
              order_id?: string | string[] | null
              customer_id?: string | string[] | null
              status?: ApiPaymentStatus | ApiPaymentStatus[] | null
              method?: string | string[] | null
              customer_email?: string | string[] | null
              page?: number
              limit?: number
              sorting?: ApiPaymentSortProperty[] | null
            }
          },
        ]
        result: ApiListResource_Payment_
      }
      "/v1/payments/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiPayment
      }
      "/v1/products/": {
        args: [
          options?: {
            query?: {
              id?: string | string[] | null
              external_id?: string | string[] | null
              organization_id?: string | string[] | null
              catalog_id?: string | string[] | null
              catalog_status?: ApiCatalogStatus | ApiCatalogStatus[] | null
              query?: string | null
              is_archived?: boolean | null
              is_recurring?: boolean | null
              benefit_id?: string | string[] | null
              visibility?: ApiProductVisibility[] | null
              meter_id?: string | string[] | null
              custom_field_slug?: string | string[] | null
              page?: number
              limit?: number
              sorting?: ApiProductSortProperty[] | null
              metadata?: ApiMetadataQuery
            }
          },
        ]
        result: ApiListResource_Product_
      }
      "/v1/products/external/{external_id}": {
        args: [
          options: {
            params: {
              external_id: string
            }
          },
        ]
        result: ApiProduct
      }
      "/v1/products/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiProduct
      }
      "/v1/refunds/": {
        args: [
          options?: {
            query?: {
              id?: string | string[] | null
              organization_id?: string | string[] | null
              order_id?: string | string[] | null
              subscription_id?: string | string[] | null
              customer_id?: string | string[] | null
              external_customer_id?: string | string[] | null
              succeeded?: boolean | null
              page?: number
              limit?: number
              sorting?: ApiRefundSortProperty[] | null
            }
          },
        ]
        result: ApiListResource_Refund_
      }
      "/v1/subscriptions/": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              product_id?: string | string[] | null
              external_product_id?: string | string[] | null
              customer_id?: string | string[] | null
              external_customer_id?: string | string[] | null
              discount_id?: string | string[] | null
              active?: boolean | null
              status?: ApiSubscriptionStatus | ApiSubscriptionStatus[] | null
              cancel_at_period_end?: boolean | null
              customer_cancellation_reason?: ApiCustomerCancellationReason | ApiCustomerCancellationReason[] | null
              canceled_at_after?: string | null
              canceled_at_before?: string | null
              started_after?: string | null
              started_before?: string | null
              query?: string | null
              catalog_migration_id?: string | string[] | null
              page?: number
              limit?: number
              sorting?: ApiSubscriptionSortProperty[] | null
              metadata?: ApiMetadataQuery
            }
          },
        ]
        result: ApiListResource_Subscription_
      }
      "/v1/subscriptions/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiSubscription
      }
      "/v1/webhooks/deliveries": {
        args: [
          options?: {
            query?: {
              endpoint_id?: string | string[] | null
              start_timestamp?: string | null
              end_timestamp?: string | null
              succeeded?: boolean | null
              query?: string | null
              http_code_class?: "2xx" | "3xx" | "4xx" | "5xx" | null
              event_type?: ApiWebhookEventType | ApiWebhookEventType[] | null
              page?: number
              limit?: number
            }
          },
        ]
        result: ApiListResource_WebhookDelivery_
      }
      "/v1/webhooks/endpoints": {
        args: [
          options?: {
            query?: {
              organization_id?: string | string[] | null
              format?: ApiWebhookFormat | ApiWebhookFormat[] | null
              page?: number
              limit?: number
            }
          },
        ]
        result: ApiListResource_WebhookEndpoint_
      }
      "/v1/webhooks/endpoints/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiWebhookEndpoint
      }
    }
    PATCH: {
      "/v1/benefit-grants/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiBenefitGrantUpdate
          },
        ]
        result: ApiBenefitGrant
      }
      "/v1/benefits/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body:
              | ApiBenefitCustomUpdate
              | ApiBenefitDiscordUpdate
              | ApiBenefitGitHubRepositoryUpdate
              | ApiBenefitDownloadablesUpdate
              | ApiBenefitLicenseKeysUpdate
              | ApiBenefitMeterCreditUpdate
              | ApiBenefitFeatureFlagUpdate
              | ApiBenefitSlackSharedChannelUpdate
          },
        ]
        result: ApiBenefit
      }
      "/v1/checkout-links/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiCheckoutLinkUpdate
          },
        ]
        result: ApiCheckoutLink
      }
      "/v1/checkouts/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiCheckoutUpdate
          },
        ]
        result: ApiCheckout
      }
      "/v1/custom-fields/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiCustomFieldUpdate
          },
        ]
        result: ApiCustomField
      }
      "/v1/customers/external/{external_id}": {
        args: [
          options: {
            params: {
              external_id: string
            }
            body: ApiCustomerUpdateExternalID
          },
        ]
        result: ApiCustomer
      }
      "/v1/customers/external/{external_id}/members/{member_external_id}": {
        args: [
          options: {
            params: {
              external_id: string
              member_external_id: string
            }
            body: ApiMemberUpdate
          },
        ]
        result: ApiMember
      }
      "/v1/customers/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiCustomerUpdate
          },
        ]
        result: ApiCustomer
      }
      "/v1/customers/{id}/members/{member_id}": {
        args: [
          options: {
            params: {
              id: string
              member_id: string
            }
            body: ApiMemberUpdate
          },
        ]
        result: ApiMember
      }
      "/v1/discounts/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiDiscountUpdate
          },
        ]
        result: ApiDiscount
      }
      "/v1/event-types/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiEventTypeUpdate
          },
        ]
        result: ApiEventType
      }
      "/v1/files/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiFilePatch
          },
        ]
        result: ApiFileRead
      }
      "/v1/license-keys/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiLicenseKeyUpdate
          },
        ]
        result: ApiLicenseKeyRead
      }
      "/v1/meters/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiMeterUpdate
          },
        ]
        result: ApiMeter
      }
      "/v1/orders/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiOrderUpdate
          },
        ]
        result: ApiOrder
      }
      "/v1/organizations/external/{external_id}": {
        args: [
          options: {
            params: {
              external_id: string
            }
            body: ApiOrganizationUpdate
          },
        ]
        result: ApiOrganization
      }
      "/v1/organizations/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiOrganizationUpdate
          },
        ]
        result: ApiOrganization
      }
      "/v1/products/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiProductUpdate
          },
        ]
        result: ApiProduct
      }
      "/v1/subscriptions/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiSubscriptionUpdate
          },
        ]
        result: ApiSubscription
      }
      "/v1/webhooks/endpoints/{id}": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiWebhookEndpointUpdate
          },
        ]
        result: ApiWebhookEndpoint
      }
      "/v1/webhooks/endpoints/{id}/secret": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiWebhookEndpointWithSecret
      }
    }
    POST: {
      "/v1/benefit-grants/": {
        args: [
          options: {
            body: ApiBenefitGrantCreate | ApiBenefitGrantCreateExternal
          },
        ]
        result: ApiBenefitGrant
      }
      "/v1/benefits/": {
        args: [
          options: {
            body: ApiBenefitCreate
          },
        ]
        result: ApiBenefit
      }
      "/v1/checkout-links/": {
        args: [
          options: {
            body: ApiCheckoutLinkCreateProducts
          },
        ]
        result: ApiCheckoutLink
      }
      "/v1/checkouts/": {
        args: [
          options: {
            body: ApiCheckoutCreate
          },
        ]
        result: ApiCheckout
      }
      "/v1/custom-fields/": {
        args: [
          options: {
            body: ApiCustomFieldCreate
          },
        ]
        result: ApiCustomField
      }
      "/v1/customer-meters/credits": {
        args: [
          options: {
            body: ApiCustomerMeterCreditsIDCreate | ApiCustomerMeterCreditsExternalIDCreate
          },
        ]
        result: ApiMeterCreditEvent
      }
      "/v1/customer-meters/credits/{id}/reverse": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiMeterCreditEvent
      }
      "/v1/customer-seats": {
        args: [
          options: {
            body: ApiSeatAssign
          },
        ]
        result: ApiCustomerSeat
      }
      "/v1/customer-seats/{seat_id}/resend": {
        args: [
          options: {
            params: {
              seat_id: string
            }
          },
        ]
        result: ApiCustomerSeat
      }
      "/v1/customer-sessions/": {
        args: [
          options: {
            body: ApiCustomerSessionCustomerIDCreate | ApiCustomerSessionCustomerExternalIDCreate
          },
        ]
        result: ApiCustomerSession
      }
      "/v1/customers/": {
        args: [
          options: {
            body: ApiCustomerCreate
          },
        ]
        result: ApiCustomer
      }
      "/v1/customers/external/{external_id}/members": {
        args: [
          options: {
            params: {
              external_id: string
            }
            body: ApiMemberCreateFromCustomer
          },
        ]
        result: ApiMember
      }
      "/v1/customers/{id}/members": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiMemberCreateFromCustomer
          },
        ]
        result: ApiMember
      }
      "/v1/discounts/": {
        args: [
          options: {
            body: ApiDiscountCreate
          },
        ]
        result: ApiDiscount
      }
      "/v1/disputes/{id}/accept": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiDispute
      }
      "/v1/events/ingest": {
        args: [
          options: {
            body: ApiEventsIngest
          },
        ]
        result: ApiEventsIngestResponse
      }
      "/v1/files/": {
        args: [
          options: {
            body: ApiFileCreate
          },
        ]
        result: ApiFileUpload
      }
      "/v1/files/{id}/uploaded": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiFileUploadCompleted
          },
        ]
        result: ApiFileRead
      }
      "/v1/license-keys/activate": {
        args: [
          options: {
            body: ApiLicenseKeyActivate
          },
        ]
        result: ApiLicenseKeyActivationCreated
      }
      "/v1/license-keys/deactivate": {
        args: [
          options: {
            body: ApiLicenseKeyDeactivate
          },
        ]
        result: undefined
      }
      "/v1/license-keys/validate": {
        args: [
          options: {
            body: ApiLicenseKeyValidate
          },
        ]
        result: ApiValidatedLicenseKey
      }
      "/v1/license-keys/{id}/rotate": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: ApiRotatedLicenseKey
      }
      "/v1/meters/": {
        args: [
          options: {
            body: ApiMeterCreate
          },
        ]
        result: ApiMeter
      }
      "/v1/orders/": {
        args: [
          options: {
            body:
              ApiOrderCreate | ApiOrderCreateExternalCustomer | ApiOrderCreateExternalProduct | ApiOrderCreateExternal
          },
        ]
        result: ApiOrder
      }
      "/v1/orders/{id}/finalize": {
        args: [
          options: {
            params: {
              id: string
            }
            body?: ApiOrderFinalize
          },
        ]
        result: ApiOrder
      }
      "/v1/orders/{id}/invoice": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: unknown
      }
      "/v1/organizations/{id}/domains/": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiOrganizationDomainCreate
          },
        ]
        result: ApiOrganizationDomain
      }
      "/v1/organizations/{id}/domains/{domain_id}/verify": {
        args: [
          options: {
            params: {
              domain_id: string
              id: string
            }
          },
        ]
        result: ApiOrganizationDomain
      }
      "/v1/organizations/{id}/embed-hosts": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiOrganizationEmbedHostsAdd
          },
        ]
        result: ApiOrganizationEmbedHosts
      }
      "/v1/products/": {
        args: [
          options: {
            body: ApiProductCreate
          },
        ]
        result: ApiProduct
      }
      "/v1/products/{id}/benefits": {
        args: [
          options: {
            params: {
              id: string
            }
            body: ApiProductBenefitsUpdate
          },
        ]
        result: ApiProduct
      }
      "/v1/refunds/": {
        args: [
          options: {
            body: ApiRefundCreate
          },
        ]
        result: ApiRefund
      }
      "/v1/subscriptions/": {
        args: [
          options: {
            body: ApiSubscriptionCreateCustomer | ApiSubscriptionCreateExternalCustomer | ApiSubscriptionCreateExternal
          },
        ]
        result: ApiSubscription
      }
      "/v1/webhooks/endpoints": {
        args: [
          options: {
            body: ApiWebhookEndpointCreate
          },
        ]
        result: ApiWebhookEndpointWithSecret
      }
      "/v1/webhooks/events/{id}/redeliver": {
        args: [
          options: {
            params: {
              id: string
            }
          },
        ]
        result: unknown
      }
    }
  }
  type ProductName = NameOf<"product">
  export const fakePolar: FakePolar
}
