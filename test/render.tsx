import {
  render as renderWithoutProviders,
  type RenderOptions,
} from '@testing-library/react'
import type { ReactElement } from 'react'
import { AppProviders } from '@/app/AppProviders'

export const render = (
  ui: ReactElement,
  options?: Omit<RenderOptions, 'wrapper'>
) => renderWithoutProviders(ui, { wrapper: AppProviders, ...options })
