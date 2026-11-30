import { createBrowserRouter } from 'react-router'
import { AppScreen } from './screens'

export const router = createBrowserRouter([
  { path: '*', Component: AppScreen },
])
