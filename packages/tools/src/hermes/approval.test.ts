import { describe, expect, test, beforeEach } from 'bun:test'
import { detectDangerousCommand, approveCommand, isApproved, clearApprovals, clearAllApprovals } from './approval.js'

describe('approval', () => {
  beforeEach(() => clearAllApprovals())

  test('detects rm -rf /', () => {
    const match = detectDangerousCommand('rm -rf / --no-preserve-root')
    expect(match).not.toBeNull()
    expect(match!.description).toContain('delete')
  })

  test('detects recursive delete', () => {
    const match = detectDangerousCommand('rm -rf /tmp/stuff')
    expect(match).not.toBeNull()
    expect(match!.description).toContain('delete')
  })

  test('returns null for safe commands', () => {
    expect(detectDangerousCommand('echo hello')).toBeNull()
    expect(detectDangerousCommand('ls -la')).toBeNull()
    expect(detectDangerousCommand('cat file.txt')).toBeNull()
  })

  test('approval state per session', () => {
    expect(isApproved('s1', 'rm -rf /tmp')).toBe(false)
    approveCommand('s1', 'rm -rf /tmp')
    expect(isApproved('s1', 'rm -rf /tmp')).toBe(true)
    expect(isApproved('s2', 'rm -rf /tmp')).toBe(false)
  })

  test('clearApprovals clears a single session', () => {
    approveCommand('s1', 'cmd1')
    approveCommand('s2', 'cmd2')
    clearApprovals('s1')
    expect(isApproved('s1', 'cmd1')).toBe(false)
    expect(isApproved('s2', 'cmd2')).toBe(true)
  })
})
