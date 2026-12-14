export interface Source {
  url: string
  sha256: string
}

export const LIBPHONENUMBER_VERSION = '9.0.45'

export const METADATA: Source = {
  url: `https://raw.githubusercontent.com/google/libphonenumber/v${LIBPHONENUMBER_VERSION}/resources/PhoneNumberMetadata.xml`,
  sha256: 'f62a559f536414faeb33f5d966f8b3ef21a14484c6cfdbbe57beae9ecdbdc581',
}
