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

    expect(new URL(link.href).searchParams.get('body')).toContain('Panel')

    isBroken = false
    fireEvent.click(screen.getByText('Try again'))
    expect(screen.getByText('All good')).toBeInTheDocument()
  })

  it('tries again when there is something else to show', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const Details = ({ id }: { id: string }) => {
      if (id === 'broken') throw new Error('It broke')
      return <div>Details of {id}</div>
    }
    const renderDetails = (id: string) => (
      <ErrorBoundary resetKey={id}>
        <Details id={id} />
      </ErrorBoundary>
    )

    const { rerender } = render(renderDetails('broken'))
    expect(screen.getByRole('alert')).toHaveTextContent('It broke')

    rerender(renderDetails('fine'))
    expect(screen.getByText('Details of fine')).toBeInTheDocument()
  })
})
