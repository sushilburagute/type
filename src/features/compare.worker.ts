import { compare } from './compare'
import { createTwoFilesPatch } from 'diff'
self.onmessage = ({ data: { a, b, options, patch } }) => {
  try {
    self.postMessage({
      result: patch ? createTwoFilesPatch('a/document.txt', 'b/document.txt', a, b) : compare(a, b, options),
    })
  } catch {
    self.postMessage({ error: 'comparison failed. check the input and filters.' })
  }
}
