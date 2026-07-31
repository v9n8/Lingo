import { describe, it, expect } from 'vitest'
import { detectImageFormat, mimeForFormat } from './detect-image-format'

function bytes(...values: number[]): Uint8Array {
  return Uint8Array.from(values)
}

const PNG = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00)
const JPEG = bytes(0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10)
// "RIFF" + 4 size bytes + "WEBP"
const WEBP = bytes(0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50)
const GIF = bytes(0x47, 0x49, 0x46, 0x38, 0x39, 0x61) // GIF89a

describe('detectImageFormat (AC-081 — authoritative magic-byte sniff)', () => {
  it('recognizes png/jpeg/webp from their leading bytes', () => {
    expect(detectImageFormat(PNG)).toBe('png')
    expect(detectImageFormat(JPEG)).toBe('jpeg')
    expect(detectImageFormat(WEBP)).toBe('webp')
  })

  it('rejects an unsupported format (gif) regardless of a forged extension', () => {
    expect(detectImageFormat(GIF)).toBeNull()
  })

  it('rejects a RIFF container that is not WEBP', () => {
    const riffWav = bytes(0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x41, 0x56, 0x45)
    expect(detectImageFormat(riffWav)).toBeNull()
  })

  it('rejects empty or too-short buffers', () => {
    expect(detectImageFormat(bytes())).toBeNull()
    expect(detectImageFormat(bytes(0x89, 0x50))).toBeNull()
    expect(detectImageFormat(bytes(0x52, 0x49, 0x46, 0x46))).toBeNull() // RIFF without the WEBP tag
  })

  it('maps each format to its canonical MIME', () => {
    expect(mimeForFormat('png')).toBe('image/png')
    expect(mimeForFormat('jpeg')).toBe('image/jpeg')
    expect(mimeForFormat('webp')).toBe('image/webp')
  })
})
