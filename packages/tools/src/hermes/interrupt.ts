/**
 * Interrupt — Global abort signal for tool cancellation.
 *
 * Ported from srcodes/hermes-agent/tools/interrupt.py.
 * Uses AbortController instead of threading.Event for idiomatic TS.
 */

let _controller = new AbortController()

/** Signal an interrupt (abort all ongoing tool operations). */
export function setInterrupt(active: boolean): void {
  if (active) {
    _controller.abort()
  } else {
    // Reset the controller so future operations aren't pre-aborted
    _controller = new AbortController()
  }
}

/** Check if an interrupt has been requested. */
export function isInterrupted(): boolean {
  return _controller.signal.aborted
}

/** Get the current abort signal for passing to async operations. */
export function getInterruptSignal(): AbortSignal {
  return _controller.signal
}
