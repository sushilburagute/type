import { it, expect } from 'vitest'
import fc from 'fast-check'
import { base64Decode, base64Encode } from '@/utils/text/encode'
import { transform, detect, defaults, sortedJson } from './transform'
import { compare, filters, mergeLine } from './compare'
import routes from './routes.json'
it.each([
  ['{"z":1}', 'json pretty'],
  ['[]', 'json pretty'],
  ['eyJhbGci.eyJ.', 'jwt decode'],
  ['http://test', 'url parse'],
  ['select * from t', 'sql format'],
  ['1700000000', 'timestamp'],
  ['1700000000000', 'timestamp'],
  ['1a100000-0000-0000-0000-000000000000', 'uuid validate'],
  ['# title', 'markdown preview'],
  ['ERROR!', 'filter logs'],
  ['a,b\n1,2', 'csv table'],
  ['a%20b', 'url decode'],
  ['SGVsbG8sIHR5cGUh', 'base64 decode'],
  ['normal', undefined],
])('detects %s', (s, op) => expect(detect(s!)).toBe(op))
it('round trips Unicode and normalizes JSON deterministically', () => {
  fc.assert(
    fc.property(fc.string({ unit: 'grapheme' }), (v) => {
      expect(base64Decode(base64Encode(v))).toBe(v)
    }),
  )
  fc.assert(
    fc.property(fc.json(), (s) => {
      expect(sortedJson(sortedJson(s))).toBe(sortedJson(s))
    }),
  )
})
it('executes every route example', async () => {
  for (const [, op, input] of Object.values(routes))
    if (op !== 'compare')
      expect((await transform(input!, op!, { ...defaults, pattern: 'item' })).text.length).toBeGreaterThan(0)
})
it('parses timestamps, UUIDs, SQL, URL parameters and CSV', async () => {
  for (const s of ['1700000000000', '1700000000'])
    expect((await transform(s, 'timestamp')).text).toBe('2023-11-14T22:13:20.000Z')
  expect((await transform('00000000-0000-0000-0000-000000000000\nbad', 'uuid validate')).text).toMatch(
    /^valid.+\ninvalid/,
  )
  const url = 'https://example.com/p?id=1&id=2#end'
  expect(JSON.parse((await transform(url, 'url parse')).text).hash).toBe('#end')
  expect(JSON.parse((await transform(url, 'url parameters')).text)).toEqual([
    ['id', '1'],
    ['id', '2'],
  ])
  const data = 'key,value\nA,"1,2"'
  expect((await transform(data, 'csv table')).rows?.[1]).toEqual(['A', '1,2'])
  expect(JSON.parse((await transform(data, 'csv to json')).text)).toEqual([{ key: 'A', value: '1,2' }])
  expect((await transform('select a from b', 'sql format')).text).toContain('SELECT')
  expect((await transform("select 'a  b' from t", 'sql compact')).text).toBe("SELECT 'a  b' FROM t")
  expect((await transform('{}', 'json validate')).readOnly).toBe(true)
  expect((await transform('**bold**', 'markdown html')).text).toContain('<strong>')
})
it.each([
  ['jwt decode', 'foo'],
  ['timestamp', 'abc'],
  ['csv table', 'a,a\n1,2'],
  ['csv table', 'a,b\n1'],
  ['csv table', 'a,b\n"oops'],
  ['sql compact', 'select 1 -- foo'],
  ['json validate', '{'],
  ['highlight matches', 'hello'],
])('rejects invalid %s', async (op, input) => {
  await expect(transform(input, op)).rejects.toThrow()
})
it('finds, highlights, extracts, filters and replaces with literal and regex semantics', async () => {
  const input = 'A.1\na.2\nb'
  const q = { ...defaults, pattern: 'a.', replacement: '$1' }
  expect(await transform(input, 'replace all', q)).toMatchObject({ text: '$11\n$12\nb', count: 2 })
  expect((await transform(input, 'filter logs', { ...q, exact: true })).text).toBe('a.2')
  expect((await transform(input, 'filter logs', q)).text).toBe('A.1\na.2')
  expect((await transform(input, 'highlight matches', q)).spans).toEqual([
    [0, 2],
    [4, 6],
  ])
  const re = { ...q, regex: true, pattern: 'a.(\\d)', exact: true }
  expect((await transform(input, 'extract matches', re)).text).toBe('a.2')
  expect((await transform(input, 'replace all', re)).text).toBe('A.1\n2\nb')
  await expect(transform(input, 'replace all', { ...re, replacement: "$'" })).rejects.toThrow()
  await expect(transform(input, 'filter logs', { ...re, pattern: '(' })).rejects.toThrow()
})
it('compares normalized inputs without altering originals', () => {
  expect(
    compare(' A   b\n\nc', 'a b\nC', {
      ...filters,
      'ignore case': true,
      'ignore spaces': true,
      'skip blanks': true,
    }).identical,
  ).toBe(true)
  expect(compare('{"a":1,"b":2}', '{"b":2,"a":1}', { ...filters, 'sort JSON keys': true }).identical).toBe(
    true,
  )
  expect(compare('one\ntwo\nthree', 'two\nthree\none', filters).moved).toHaveLength(2)
})
it.each([
  ['same\nx', 'same\ny'],
  ['x\n', 'x\ny\n'],
  ['x\ny', 'x'],
  ['', 'x'],
  ['x', ''],
])('merges a single difference both ways %s', (a, b) => {
  const r = compare(a, b, filters)
  expect(mergeLine(r.rows, r.changes[0]!, a, true)).toBe(b)
  expect(mergeLine(r.rows, r.changes[0]!, b, false)).toBe(a)
})
