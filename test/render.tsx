import {
  render as renderWithoutProviders,
  type RenderOptions,
} from '@testing-library/react'
import type { ReactElement } from 'react'
import { AppProviders } from '@/containers/App/AppProviders'

export const render = (
  ui: ReactElement,
  options?: Omit<RenderOptions, 'wrapper'>
) => renderWithoutProviders(ui, { wrapper: AppProviders, ...options })
