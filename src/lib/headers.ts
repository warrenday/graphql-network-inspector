export interface IHeader {
  name: string
  value?: string
}

/** The value of a header, whatever case its name was sent in */
export const getHeader = (
  headers: IHeader[],
  name: string
): string | undefined =>
  headers.find((header) => header.name.toLowerCase() === name.toLowerCase())
    ?.value

export const toHeaders = (headers: Record<string, string> = {}): IHeader[] =>
  Object.entries(headers).map(([name, value]) => ({ name, value }))
