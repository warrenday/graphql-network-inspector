import { render, screen, fireEvent } from '@testing-library/react'
import { LocalSearchInput } from './index'

describe('LocalSearchInput', () => {
  const mockProps = {
    searchQuery: '',
    onSearchChange: vi.fn(),
    matchCount: 0,
    currentIndex: 0,
    goToNext: vi.fn(),
    goToPrevious: vi.fn(),
    onClose: vi.fn(),
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should render the search input', () => {
    render(<LocalSearchInput {...mockProps} />)

    const input = screen.getByTestId('local-search-input')
    expect(input).toBeInTheDocument()
    expect(input).toHaveAttribute('placeholder', 'Find in response')
  })

  it('should display match counter when there are matches', () => {
    render(
      <LocalSearchInput
        {...mockProps}
        searchQuery="test"
        matchCount={5}
        currentIndex={2}
      />
    )

    expect(screen.getByText('3 of 5')).toBeInTheDocument()
  })

  it("should display 'No matches' when there are no matches", () => {
    render(
      <LocalSearchInput {...mockProps} searchQuery="test" matchCount={0} />
    )

    expect(screen.getByText('No matches')).toBeInTheDocument()
  })

  it('should call onSearchChange when input value changes', () => {
    render(<LocalSearchInput {...mockProps} />)

    const input = screen.getByTestId('local-search-input')
    fireEvent.change(input, { target: { value: 'new search' } })

    expect(mockProps.onSearchChange).toHaveBeenCalledWith('new search')
  })

  it.each([
    ['goToNext', { key: 'Enter' }],
    ['goToPrevious', { key: 'Enter', shiftKey: true }],
    ['onClose', { key: 'Escape' }],
  ] as const)('should call %s for the key %o', (callback, event) => {
    render(<LocalSearchInput {...mockProps} />)

    fireEvent.keyDown(screen.getByTestId('local-search-input'), event)

    expect(mockProps[callback]).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['goToNext', 'search-next'],
    ['goToPrevious', 'search-previous'],
    ['onClose', 'search-close'],
  ] as const)('should call %s when %s is clicked', (callback, testId) => {
    render(
      <LocalSearchInput {...mockProps} searchQuery="test" matchCount={3} />
    )

    fireEvent.click(screen.getByTestId(testId))

    expect(mockProps[callback]).toHaveBeenCalledTimes(1)
  })

  it('should disable navigation buttons when there are no matches', () => {
    render(<LocalSearchInput {...mockProps} matchCount={0} />)

    const nextButton = screen.getByTestId('search-next')
    const prevButton = screen.getByTestId('search-previous')

    expect(nextButton).toBeDisabled()
    expect(prevButton).toBeDisabled()
  })

  it('should update local value when searchQuery prop changes', () => {
    const { rerender } = render(<LocalSearchInput {...mockProps} />)

    const input = screen.getByTestId('local-search-input') as HTMLInputElement
    expect(input.value).toBe('')

    rerender(<LocalSearchInput {...mockProps} searchQuery="updated" />)
    expect(input.value).toBe('updated')
  })
})
