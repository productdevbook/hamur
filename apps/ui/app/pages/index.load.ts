import type { Load } from 'hamur/app'
import { homeData } from '../home/load'

export const searchKeys = []

export const load = (() => homeData('en')) satisfies Load
