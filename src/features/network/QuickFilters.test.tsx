import { screen } from '@testing-library/react'
import { render } from '@test/render'
import { QuickFilters } from './QuickFilters'

describe('QuickFilters', () => {
  it('links to the repo on GitHub in a new tab', () => {
    render(<QuickFilters hasConnections />)

    const link = screen.getByRole('link', { name: 'Star us on GitHub' })
    expect(link).toHaveAttribute(
      'href',
      'https://github.com/warrenday/graphql-network-inspector'
    )
    expect(link).toHaveAttribute('target', '_blank')
  })
})
