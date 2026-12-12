export function job<T>(worker: Worker, params: unknown, signal: AbortSignal, timeout = 8000) {
  return new Promise<T>((resolve, reject) => {
    function stop() {
      worker.terminate()
      clearTimeout(timer)
      signal.removeEventListener('abort', abort)
    }
    function fail(message: string) {
      stop()
      reject(new Error(message))
    }
    function abort() {
      fail('cancelled')
    }
    const timer = setTimeout(() => fail('operation timed out. try a smaller selection.'), timeout)
    worker.onmessage = ({ data }) => {
      stop()
      if (data.error) reject(new Error(data.error))
      else resolve(data.result)
    }
    worker.onerror = () => fail('could not load worker. reload and try again.')
    if (signal.aborted) return abort()
    signal.addEventListener('abort', abort)
    worker.postMessage(params)
  })
}
export function run<T>(params: unknown, signal: AbortSignal) {
  return job<T>(
    new Worker(new URL('./transform.worker.ts', import.meta.url), { type: 'module' }),
    params,
    signal,
  )
}
