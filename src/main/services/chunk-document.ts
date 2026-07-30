import { MAX_TRANSLATE_TEXT } from '@shared/ipc'

// Paragraph-packed chunking (OQ-C1=A). Pure — free of Electron/IPC/fs types, so
// it's fully unit-testable. The document is split on blank-line boundaries; whole
// blocks are greedily packed into chunks <= MAX_TRANSLATE_TEXT so each chunk fits
// one provider request; a single oversized block is hard-split. Chunks are
// translated sequentially by the caller (keeps key-rotation state consistent) and
// rejoined with the ORIGINAL separators so paragraph/heading/list structure
// survives at a feasible level (FR-C2).

interface Piece {
  text: string
  sepBefore: string // the exact separator that precedes this piece in the source ('' for the first)
}

// Split a block that alone exceeds the limit. Prefer sentence boundaries; fall
// back to a hard length slice for a single sentence longer than the limit.
function hardSplit(block: string): string[] {
  if (block.length <= MAX_TRANSLATE_TEXT) return [block]
  const units = block.match(/[^.!?\n]+[.!?]*\s*|\s+/g) ?? [block]
  const out: string[] = []
  let buf = ''
  for (const unit of units) {
    if (unit.length > MAX_TRANSLATE_TEXT) {
      if (buf.length > 0) {
        out.push(buf)
        buf = ''
      }
      for (let i = 0; i < unit.length; i += MAX_TRANSLATE_TEXT) out.push(unit.slice(i, i + MAX_TRANSLATE_TEXT))
      continue
    }
    if (buf.length + unit.length <= MAX_TRANSLATE_TEXT) {
      buf += unit
    } else {
      if (buf.length > 0) out.push(buf)
      buf = unit
    }
  }
  if (buf.length > 0) out.push(buf)
  return out
}

// The capturing group keeps each blank-line separator, so blocks and the exact
// whitespace between them can be reconstructed on rejoin.
function toPieces(text: string): Piece[] {
  const tokens = text.split(/(\n\s*\n)/)
  const pieces: Piece[] = []
  for (let i = 0; i < tokens.length; i += 2) {
    const block = tokens[i]
    const sepBefore = i === 0 ? '' : tokens[i - 1]
    const subs = hardSplit(block)
    subs.forEach((sub, j) => pieces.push({ text: sub, sepBefore: j === 0 ? sepBefore : '' }))
  }
  return pieces
}

// Greedily pack pieces into chunks; the separator dropped at a chunk boundary is
// recorded so rejoin can put it back verbatim.
function pack(pieces: Piece[]): { chunks: string[]; separators: string[] } {
  const chunks: string[] = []
  const separators: string[] = []
  let current: string | null = null
  for (const { text, sepBefore } of pieces) {
    if (current === null) {
      current = text
    } else if (current.length + sepBefore.length + text.length <= MAX_TRANSLATE_TEXT) {
      current += sepBefore + text
    } else {
      chunks.push(current)
      separators.push(sepBefore)
      current = text
    }
  }
  if (current !== null) chunks.push(current)
  return { chunks, separators }
}

/** Split the source into translate-sized chunks, preserving block boundaries. */
export function chunkDocument(text: string): string[] {
  return pack(toPieces(text)).chunks
}

/** Reassemble translated chunks using the ORIGINAL boundary separators (FR-C2). */
export function rejoinDocument(parts: string[], original: string): string {
  const { separators } = pack(toPieces(original))
  return parts.map((part, i) => (i > 0 ? (separators[i - 1] ?? '\n\n') : '') + part).join('')
}
