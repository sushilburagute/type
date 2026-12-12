import { Fragment, useState, useEffect } from 'react'
import { FORMATS } from '@/constants/formats'
import { copyText } from '@/utils/clipboard'
import { useEditorsStore } from '@/store/editors.store'
import { notify } from './actions'
import { range, replaceRange } from './history'
import { defaults, detect, recipes, transform, type Output } from './transform'
import { run } from './job'

function Preview({ output }: { output: Output }) {
  const { rows, text, spans } = output
  if (rows)
    return (
      <table>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((value, j) => (
                <td key={j}>{value}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    )
  if (output.html && output.readOnly)
    return <div className="prose" dangerouslySetInnerHTML={{ __html: text }} />
  const sample = text.slice(0, 12000)
  return (
    <pre>
      {spans?.map(([start, end], i) => (
        <Fragment key={i}>
          {sample.slice(spans[i - 1]?.[1] ?? 0, start)}
          <mark>{sample.slice(start, end)}</mark>
        </Fragment>
      ))}
      {sample.slice(spans?.at(-1)?.[1] ?? 0)}
      {text.length > sample.length ? '…' : ''}
    </pre>
  )
}
export default function Transform({
  id,
  find,
  close,
  initial,
}: {
  id: string
  find: boolean
  close: () => void
  initial?: string
}) {
  const [source] = useState(() => useEditorsStore.getState().editors[id]!.content)
  const [selection] = useState(() => range(id, source))
  const text = source.slice(selection.start, selection.end)
  const [op, setOp] = useState(initial ?? (find ? 'highlight matches' : (detect(text) ?? 'json pretty')))
  const [query, setQuery] = useState({
    ...defaults,
    ...(initial === 'highlight matches' ? { pattern: '[0-9]+', regex: true } : {}),
  })
  const [result, setResult] = useState<{
    op: string
    query: typeof defaults
    output?: Output
    error?: string
  }>()
  const searching = recipes.slice(-4).includes(op as (typeof recipes)[number])
  const current = result?.op === op && query === result.query ? result : undefined
  const output = current?.output
  useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const output =
          typeof Worker === 'undefined'
            ? await transform(text, op, query)
            : await run<Output>({ text, op, query }, controller.signal)
        if (output.html) {
          const { default: purify } = await import('dompurify')
          output.text = purify.sanitize(output.text, {
            ALLOWED_TAGS: [
              'p',
              'h1',
              'h2',
              'h3',
              'h4',
              'h5',
              'h6',
              'ol',
              'ul',
              'li',
              'b',
              'strong',
              'em',
              'code',
              'pre',
              'blockquote',
              'br',
              'hr',
              'table',
              'thead',
              'tbody',
              'tr',
              'td',
              'th',
              'del',
            ],
            ALLOWED_ATTR: [],
          })
        }
        if (!controller.signal.aborted) setResult({ op, query, output })
      } catch (e) {
        if (!controller.signal.aborted) setResult({ op, query, error: (e as Error).message })
      }
    }, 180)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [text, query, op])
  const ops = find
    ? recipes.slice(-4)
    : [...new Set([...recipes, ...FORMATS.map((f) => f.id.replaceAll('-', ' '))])]
  return (
    <>
      <div className="row">
        <select aria-label="operation" value={op} onChange={(e) => setOp(e.target.value)}>
          {ops.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <span>
          {text === source ? 'whole editor' : 'selection'} · {text.length} chars
        </span>
      </div>
      {searching && (
        <>
          <div className="row">
            <input
              autoFocus
              placeholder="find"
              aria-label="find"
              value={query.pattern}
              onChange={(e) => setQuery({ ...query, pattern: e.target.value })}
            />
            <input
              placeholder="replace with"
              aria-label="replace with"
              value={query.replacement}
              onChange={(e) => {
                setOp('replace all')
                setQuery({ ...query, replacement: e.target.value })
              }}
            />
          </div>
          <div className="row">
            {(['regex', 'exact'] as const).map((key) => (
              <label key={key}>
                <input
                  type="checkbox"
                  checked={query[key]}
                  onChange={() => setQuery({ ...query, [key]: !query[key] })}
                />{' '}
                {key === 'exact' ? 'match case' : 'regex'}
              </label>
            ))}
            {output && <span>{output.count} matches</span>}
          </div>
        </>
      )}
      {op === 'jwt decode' && <p>Decoded locally. Signature and claims are unverified.</p>}
      {op === 'csv table' && <p>Preview shows up to 100 rows and 40 columns.</p>}
      <div className="result">
        {output ? <Preview output={output} /> : <p role="status">{current?.error ?? 'preparing preview…'}</p>}
      </div>
      <div className="row">
        <button
          disabled={!output}
          onClick={async () => notify((await copyText(output!.text)) ? 'copied' : 'could not copy')}
        >
          {op === 'markdown preview' ? 'copy HTML' : 'copy result'}
        </button>
        {!output?.readOnly && (
          <button
            className="primary"
            disabled={!output || output.count === 0 || text === output.text}
            onClick={() => {
              const state = useEditorsStore.getState()
              if (state.editors[id]?.content !== source) return notify('text changed. reopen tools.')
              state.replaceContent(id, replaceRange(source, selection, output!.text))
              close()
            }}
          >
            apply
          </button>
        )}
      </div>
    </>
  )
}
