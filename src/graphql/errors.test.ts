import { getErrorMessages } from './errors'

describe('getErrorMessages', () => {
  it.each([
    ['text that is not JSON', "{'invalid'}", []],
    ['no body', '', []],
    ['no errors', '{"data":[]}', []],
    ['null', 'null', []],
    [
      'several errors',
      '{"errors":[{"message":"First"},{"message":"Second"},{}]}',
      ['First', 'Second', ''],
    ],
    [
      'errors in any response of a batch',
      '[{"data":1},{"errors":[{"message":"Second operation"}]}]',
      ['Second operation'],
    ],
  ])('%s', (_, body, expected) => {
    expect(getErrorMessages(body)).toEqual(expected)
  })
})
