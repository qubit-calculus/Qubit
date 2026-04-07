/**
 * ANSI Strip — Remove escape sequences from subprocess output.
 *
 * Ported from srcodes/hermes-agent/tools/ansi_strip.py.
 * Covers the full ECMA-48 spec: CSI, OSC, DCS/SOS/PM/APC,
 * nF multi-byte, Fp/Fe/Fs single-byte, and 8-bit C1 controls.
 */

const ANSI_ESCAPE_RE = new RegExp(
  // ESC-based sequences
  '\\x1b(?:'
  + '\\[[\\x30-\\x3f]*[\\x20-\\x2f]*[\\x40-\\x7e]'        // CSI
  + '|\\][\\s\\S]*?(?:\\x07|\\x1b\\\\)'                      // OSC
  + '|[PX^_][\\s\\S]*?(?:\\x1b\\\\)'                          // DCS/SOS/PM/APC
  + '|[\\x20-\\x2f]+[\\x30-\\x7e]'                           // nF escapes
  + '|[\\x30-\\x7e]'                                          // Fp/Fe/Fs
  + ')'
  + '|\\x9b[\\x30-\\x3f]*[\\x20-\\x2f]*[\\x40-\\x7e]'      // 8-bit CSI
  + '|\\x9d[\\s\\S]*?(?:\\x07|\\x9c)'                        // 8-bit OSC
  + '|[\\x80-\\x9f]',                                         // C1 controls
  'g',
)

const HAS_ESCAPE = /[\x1b\x80-\x9f]/

/** Remove ANSI escape sequences from text. Fast-path when no escapes present. */
export function stripAnsi(text: string): string {
  if (!text || !HAS_ESCAPE.test(text)) return text
  return text.replace(ANSI_ESCAPE_RE, '')
}
