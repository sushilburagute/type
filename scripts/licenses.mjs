import { readFileSync } from 'node:fs'
const inventory = JSON.parse(readFileSync(process.argv[2], 'utf8').replace(/^\uFEFF/, ''))
const known = new Set([
  '(MPL-2.0 OR Apache-2.0)',
  'Apache-2.0',
  'BSD-3-Clause',
  'CC0-1.0',
  'MIT',
  'OFL-1.1',
  'Python-2.0',
])
const added = Object.keys(inventory).filter((id) => !known.has(id))
if (added.length || !Object.keys(inventory).length)
  throw Error('Review runtime license inventory ' + added.join(', '))
console.log(Object.values(inventory).flat().length, 'runtime dependencies inventoried')
