import { createContext, useContext } from 'react'

export const NavigationDrawerContext = createContext({ open: false, openDrawer: () => {} })

export function useNavigationDrawer() {
  return useContext(NavigationDrawerContext)
}
