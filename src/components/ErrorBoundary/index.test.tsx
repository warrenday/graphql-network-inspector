import { fireEvent, render, screen } from '@testing-library/react'
import { ErrorBoundary } from './index'

describe('ErrorBoundary', () => {
  it('offers to report the error, and to try again', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    let isBroken = true
    const Panel = () => {
      if (isBroken) throw new Error('It broke & burned')
      return <div>All good</div>
    }

    render(
      <ErrorBoundary>
        <Panel />
      </ErrorBoundary>
    )
    const link = screen.getByRole<HTMLAnchorElement>('link')
    expect(new URL(link.href).searchParams.get('title')).toBe(
      'Bug report: It broke & burned'
    )

    isBroken = false
    fireEvent.click(screen.getByText('Reload app'))
    expect(screen.getByText('All good')).toBeInTheDocument()
  })
})
