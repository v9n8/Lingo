// Authoritative image-format detection by magic bytes. The renderer-supplied
// extension/MIME is untrusted (invariant 3): main sniffs the real bytes before
// any provider call so a forged .png that is actually a .gif is rejected, and the
// outbound request carries the true MIME — never a renderer-claimed one.

export type ImageFormat = 'png' | 'jpeg' | 'webp'

const MIME_BY_FORMAT: Record<ImageFormat, string> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
}

function startsWith(bytes: Uint8Array, signature: readonly number[]): boolean {
  if (bytes.length < signature.length) return false
  for (let i = 0; i < signature.length; i += 1) {
    if (bytes[i] !== signature[i]) return false
  }
  return true
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const JPEG_SIGNATURE = [0xff, 0xd8, 0xff]
// WEBP is a RIFF container: "RIFF" <4-byte size> "WEBP".
const RIFF_SIGNATURE = [0x52, 0x49, 0x46, 0x46]
const WEBP_SIGNATURE = [0x57, 0x45, 0x42, 0x50]

/** Returns the true image format from the leading bytes, or null when unrecognized. */
export function detectImageFormat(bytes: Uint8Array): ImageFormat | null {
  if (startsWith(bytes, PNG_SIGNATURE)) return 'png'
  if (startsWith(bytes, JPEG_SIGNATURE)) return 'jpeg'
  if (
    startsWith(bytes, RIFF_SIGNATURE) &&
    bytes.length >= 12 &&
    startsWith(bytes.subarray(8), WEBP_SIGNATURE)
  ) {
    return 'webp'
  }
  return null
}

export function mimeForFormat(format: ImageFormat): string {
  return MIME_BY_FORMAT[format]
}
