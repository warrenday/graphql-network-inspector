import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { ResponseRawView } from './ResponseRawView'
import * as safeJson from '@/lib/safeJson'

const getDisplayedCode = (container: HTMLElement) =>
  container.querySelector('code')?.textContent

describe('ResponseRawView', () => {
  const mockResponse = safeJson.stringify({
    data: {
      user: {
        id: '1',
        name: 'Test User',
        email: 'test@example.com',
      },
    },
  })

  it('should render the formatted response', () => {
    const { container } = render(<ResponseRawView response={mockResponse} />)

    expect(getDisplayedCode(container)).toBe(
      JSON.stringify(JSON.parse(mockResponse), null, 2)
    )
  })

  it('should render copy button', () => {
    render(<ResponseRawView response={mockResponse} />)

    const copyButton = screen.getByTestId('copy-button')
    expect(copyButton).toBeInTheDocument()
  })

  it('should render share button when onShare is provided', () => {
    const onShare = vi.fn()
    render(<ResponseRawView response={mockResponse} onShare={onShare} />)

    const shareButton = screen.getByText(/export \/ share/i)
    expect(shareButton).toBeInTheDocument()
  })

  it('should not render share button when onShare is not provided', () => {
    render(<ResponseRawView response={mockResponse} />)

    const shareButton = screen.queryByText(/export \/ share/i)
    expect(shareButton).not.toBeInTheDocument()
  })

  it.each(['MetaLeft', 'ControlLeft'])(
    'should show search input when %s and F are pressed',
    (code) => {
      render(<ResponseRawView response={mockResponse} />)
      expect(screen.queryByTestId('local-search-input')).not.toBeInTheDocument()

      fireEvent.keyDown(document, { code })
      fireEvent.keyDown(document, { code: 'KeyF' })

      expect(screen.getByTestId('local-search-input')).toBeInTheDocument()
    }
  )

  it('should hide search input when close button is clicked', async () => {
    render(<ResponseRawView response={mockResponse} />)

    // Open search
    fireEvent.keyDown(document, { code: 'MetaLeft' })
    fireEvent.keyDown(document, { code: 'KeyF' })

    await waitFor(() => {
      expect(screen.getByTestId('local-search-input')).toBeInTheDocument()
    })

    // Click close button
    const closeButton = screen.getByTestId('search-close')
    fireEvent.click(closeButton)

    // Search input should be hidden
    await waitFor(() => {
      expect(screen.queryByTestId('local-search-input')).not.toBeInTheDocument()
    })
  })

  it('should clear search query when search is closed', async () => {
    render(<ResponseRawView response={mockResponse} />)

    // Open search
    fireEvent.keyDown(document, { code: 'MetaLeft' })
    fireEvent.keyDown(document, { code: 'KeyF' })

    await waitFor(() => {
      expect(screen.getByTestId('local-search-input')).toBeInTheDocument()
    })

    // Type in search input
    const searchInput = screen.getByTestId(
      'local-search-input'
    ) as HTMLInputElement
    fireEvent.change(searchInput, { target: { value: 'test search' } })

    expect(searchInput.value).toBe('test search')

    // Close search
    const closeButton = screen.getByTestId('search-close')
    fireEvent.click(closeButton)

    // Reset key state
    fireEvent.keyUp(document, { code: 'MetaLeft' })

    // Reopen search
    fireEvent.keyDown(document, { code: 'MetaLeft' })
    fireEvent.keyDown(document, { code: 'KeyF' })

    await waitFor(() => {
      const newSearchInput = screen.getByTestId(
        'local-search-input'
      ) as HTMLInputElement
      expect(newSearchInput.value).toBe('')
    })
  })

  it('should remove extensions from response', () => {
    const responseWithExtensions = safeJson.stringify({
      data: {
        user: {
          id: '1',
          name: 'Test User',
        },
      },
      extensions: {
        tracing: {
          duration: 1000000,
        },
      },
    })

    const { container } = render(
      <ResponseRawView response={responseWithExtensions} />
    )

    expect(JSON.parse(getDisplayedCode(container) || '')).toEqual({
      data: { user: { id: '1', name: 'Test User' } },
    })
  })

  it.each(['<h1>502 Bad Gateway</h1>', '"Unauthorized"', '[1]', 'null'])(
    'should show a response that is not an object: %s',
    (response) => {
      const { container } = render(<ResponseRawView response={response} />)

      expect(getDisplayedCode(container)?.replace(/\s/g, '')).toBe(
        response.replace(/\s/g, '')
      )
    }
  )

  it.each([[''], [undefined]])(
    'should show {} when response is %p',
    (response) => {
      const { container } = render(<ResponseRawView response={response} />)

      expect(getDisplayedCode(container)).toBe('{}')
    }
  )
})
