import type { Entries, Load } from 'hamur/app'
import { PREFIXED, type Lang } from '../../home/lang'
import { homeData } from '../../home/load'

export const searchKeys = []

export const entries = (() => PREFIXED.map((lang) => ({ lang }))) satisfies Entries
export const dynamicParams = false

export const load = (({ params }) => homeData(params.lang as Lang)) satisfies Load
