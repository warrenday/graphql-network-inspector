import copy from 'copy-to-clipboard'
import { render, fireEvent, act } from '@testing-library/react'
import { CopyButton } from './index'

const textToCopy = 'Hello'

vi.mock('copy-to-clipboard', () => ({ default: vi.fn() }))

describe('CopyButton', () => {
  it('renders a <CopyButton/>', () => {
    const { getByTestId } = render(<CopyButton textToCopy={textToCopy} />)
    expect(getByTestId('copy-button')).toHaveTextContent('Copy')
  })

  it('confirms once the text is copied', async () => {
    vi.mocked(copy).mockResolvedValue(true)
    const { getByTestId } = render(<CopyButton textToCopy={textToCopy} />)
    await act(async () => {
      fireEvent.click(getByTestId('copy-button'))
    })
    expect(copy).toHaveBeenCalledWith(textToCopy)
    expect(getByTestId('copy-button')).toHaveTextContent('Copied!')
  })

  it('does not claim to have copied when it failed', async () => {
    vi.mocked(copy).mockResolvedValue(false)
    const { getByTestId } = render(<CopyButton textToCopy={textToCopy} />)
    await act(async () => {
      fireEvent.click(getByTestId('copy-button'))
    })
    expect(getByTestId('copy-button')).not.toHaveTextContent('Copied!')
  })

  it('prepares the text only when clicked', async () => {
    vi.mocked(copy).mockResolvedValue(true)
    const prepare = vi.fn(() => 'prepared')
    const { getByTestId } = render(<CopyButton textToCopy={prepare} />)
    expect(prepare).not.toHaveBeenCalled()

    await act(async () => {
      fireEvent.click(getByTestId('copy-button'))
    })

    expect(copy).toHaveBeenCalledWith('prepared')
  })
})
