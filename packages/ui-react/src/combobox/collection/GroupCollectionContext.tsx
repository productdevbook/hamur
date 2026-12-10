'use client'
import * as React from 'react'

/** The items of the enclosing Group, when it has `items`: a Collection inside renders those. */
export const GroupCollectionContext = React.createContext<readonly any[] | null>(null)
