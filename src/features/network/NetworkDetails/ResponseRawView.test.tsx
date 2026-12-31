import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { useState, type ComponentProps } from 'react'
import { ResponseRawView } from './ResponseRawView'
import * as safeJson from '@/lib/safeJson'

const RawView = (
  props: Pick<ComponentProps<typeof ResponseRawView>, 'response' | 'onShare'>
) => {
  const [autoFormat, setAutoFormat] = useState(true)
  return (
    <ResponseRawView
      {...props}
      autoFormat={autoFormat}
      onAutoFormatChange={setAutoFormat}
    />
  )
}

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
    const { container } = render(<RawView response={mockResponse} />)

    expect(getDisplayedCode(container)).toBe(
      JSON.stringify(JSON.parse(mockResponse), null, 2)
    )
  })

  it('should render copy button', () => {
    render(<RawView response={mockResponse} />)

    const copyButton = screen.getByTestId('copy-button')
    expect(copyButton).toBeInTheDocument()
  })

  it('should render share button when onShare is provided', () => {
    const onShare = vi.fn()
    render(<RawView response={mockResponse} onShare={onShare} />)

    const shareButton = screen.getByText(/export \/ share/i)
    expect(shareButton).toBeInTheDocument()
  })

  it('should not render share button when onShare is not provided', () => {
    render(<RawView response={mockResponse} />)

    const shareButton = screen.queryByText(/export \/ share/i)
    expect(shareButton).not.toBeInTheDocument()
  })

  it.each([{ metaKey: true }, { ctrlKey: true }])(
    'should show search input when F is pressed with %o',
    (modifier) => {
      render(<RawView response={mockResponse} />)
      expect(screen.queryByTestId('local-search-input')).not.toBeInTheDocument()

      fireEvent.keyDown(document.body, { code: 'KeyF' })
      expect(screen.queryByTestId('local-search-input')).not.toBeInTheDocument()

      fireEvent.keyDown(document.body, { code: 'KeyF', ...modifier })

      expect(screen.getByTestId('local-search-input')).toBeInTheDocument()
    }
  )

  it('should hide search input when close button is clicked', async () => {
    render(<RawView response={mockResponse} />)

    // Open search
    fireEvent.keyDown(document.body, { code: 'KeyF', metaKey: true })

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
    render(<RawView response={mockResponse} />)

    // Open search
    fireEvent.keyDown(document.body, { code: 'KeyF', metaKey: true })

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

    // Reopen search
    fireEvent.keyDown(document.body, { code: 'KeyF', metaKey: true })

    await waitFor(() => {
      const newSearchInput = screen.getByTestId(
        'local-search-input'
      ) as HTMLInputElement
      expect(newSearchInput.value).toBe('')
    })
  })

  it('should show everything that was received, and exactly so without formatting', () => {
    const response = '{"data":{"a":1},  "extensions":{"cost":3}}'
    const { container } = render(<RawView response={response} />)
    expect(getDisplayedCode(container)).toBe(
      JSON.stringify(JSON.parse(response), null, 2)
    )

    fireEvent.click(screen.getByText('Auto Format'))

    expect(getDisplayedCode(container)).toBe(response)
  })

  it.each(['<h1>502 Bad Gateway</h1>', '"Unauthorized"', '[1]', 'null'])(
    'should show a response that is not an object: %s',
    (response) => {
      const { container } = render(<RawView response={response} />)

      expect(getDisplayedCode(container)?.replace(/\s/g, '')).toBe(
        response.replace(/\s/g, '')
      )
    }
  )

  it.each([
    ['', 'The response is empty'],
    [undefined, 'Waiting for the response'],
  ])('should say why there is nothing to show for %j', (response, message) => {
    render(<RawView response={response} />)

    expect(screen.getByText(message)).toBeInTheDocument()
  })
})
