import { fireEvent, screen } from '@testing-library/react'
import { render } from '@test/render'
import { config } from '@/lib/config'
import { CodeView } from './index'

describe('CodeView', () => {
  it('asks before it shows a very large text', () => {
    const size = (config.maxUsableResponseSizeMb + 0.5) * 1_000_000
    const text = `start${' '.repeat(size)}`
    render(<CodeView text={text} language="json" />)
    expect(screen.queryByText(/^start/)).not.toBeInTheDocument()

    fireEvent.click(screen.getByText('Show anyway'))

    expect(screen.getByText(/^start/)).toBeInTheDocument()
  })
})
