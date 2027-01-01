import type { Mock } from 'vitest'
import { render, fireEvent } from "@testing-library/react"
import { CopyAsCurlButton } from "./"
import { useCopyCurl } from "@/hooks/useCopyCurl/useCopyCurl"
import { ICompleteNetworkRequest } from "@/helpers/networkHelpers"

vi.mock("@/hooks/useCopyCurl/useCopyCurl")

describe("CopyAsCurlButton", () => {
  const mockCopyAsCurl = vi.fn()
  
  beforeEach(() => {
    vi.clearAllMocks()
    ;(useCopyCurl as Mock).mockReturnValue({
      copyAsCurl: mockCopyAsCurl,
      isCopied: false
    })
  })

  it("renders with correct label", () => {
    const { getByTestId } = render(<CopyAsCurlButton />)
    expect(getByTestId("copy-button")).toHaveTextContent("Copy as cURL")
  })

  it("calls copyAsCurl when clicked with network request", () => {
    const mockRequest = {
      id: '123',
      url: 'https://example.com',
      method: 'GET',
      status: 200,
      time: new Date().getTime(),
      request: {
        primaryOperation: {
          operationName: 'TestQuery',
          operation: 'query'
        },
        headers: [],
        headersSize: 100,
        body: [],
        bodySize: 0
      },
      native: {
        webRequest: {
          requestId: '123',
          url: 'https://example.com',
          method: 'GET',
          frameId: 0,
          parentFrameId: -1,
          tabId: -1,
          type: 'xmlhttprequest',
          timeStamp: new Date().getTime(),
          requestBody: undefined
        }
      }
    } as ICompleteNetworkRequest
    const { getByTestId } = render(<CopyAsCurlButton networkRequest={mockRequest} />)
    
    fireEvent.click(getByTestId("copy-button"))
    expect(mockCopyAsCurl).toHaveBeenCalledWith(mockRequest)
  })

  it("doesn't call copyAsCurl when clicked without network request", () => {
    const { getByTestId } = render(<CopyAsCurlButton />)
    
    fireEvent.click(getByTestId("copy-button"))
    expect(mockCopyAsCurl).not.toHaveBeenCalled()
  })
}) 