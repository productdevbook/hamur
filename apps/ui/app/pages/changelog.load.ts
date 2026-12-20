import type { Load } from 'hamur/app'
import { changelogData } from '../home/load'

export const searchKeys = []

export const load = (() => changelogData('en')) satisfies Load
