import { FormatError } from '@/types/format'
import { transformLines } from '@/utils/text/words'

let collator: Intl.Collator | undefined

function compareLines(a: string, b: string): number {
  collator ??= new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })
  return collator.compare(a, b)
}

export function trimLines(input: string): string {
  return transformLines(input, (lines) => lines.map((line) => line.trim()))
}

export function duplicateLines(input: string): string {
  return transformLines(input, (lines) => {
    const seen = new Set<string>()
    const duplicates = new Set<string>()
    for (const line of lines) {
      if (seen.has(line)) duplicates.add(line)
      seen.add(line)
    }
    if (!duplicates.size) throw new FormatError('no duplicate lines found')
    return [...duplicates]
  })
}

/** drops lines that are empty or whitespace-only */
export function removeEmptyLines(input: string): string {
  return transformLines(input, (lines) => lines.filter((line) => line.trim() !== ''))
}

/** locale-aware, numeric-aware, case-insensitive a→z */
export function sortLinesAsc(input: string): string {
  return transformLines(input, (lines) => lines.sort(compareLines))
}

/** locale-aware, numeric-aware, case-insensitive z→a */
export function sortLinesDesc(input: string): string {
  return transformLines(input, (lines) => lines.sort((a, b) => compareLines(b, a)))
}

/** keeps the first occurrence of each line (exact match) */
export function dedupeLines(input: string): string {
  return transformLines(input, (lines) => [...new Set(lines)])
}

export function reverseLines(input: string): string {
  return transformLines(input, (lines) => lines.reverse())
}
