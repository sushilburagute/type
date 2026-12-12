import { transform } from './transform'
import { computeStats } from '@/utils/text/stats'
self.onmessage = async ({ data }) => {
  try {
    self.postMessage({
      result: data.op === 'stats' ? computeStats(data.text) : await transform(data.text, data.op, data.query),
    })
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'could not transform text' })
  }
}
