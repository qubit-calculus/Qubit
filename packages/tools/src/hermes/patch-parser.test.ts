import { describe, expect, test } from 'bun:test'
import { parseV4aPatch, OperationType } from './patch-parser.js'

describe('parseV4aPatch', () => {
  test('parses add file operation', () => {
    const patch = `*** Begin Patch
*** Add File: src/new.ts
+export const x = 1
+export const y = 2
*** End Patch`
    const result = parseV4aPatch(patch)
    expect(result.error).toBeNull()
    expect(result.operations).toHaveLength(1)
    expect(result.operations[0].operation).toBe(OperationType.ADD)
    expect(result.operations[0].filePath).toBe('src/new.ts')
  })

  test('parses delete file operation', () => {
    const patch = `*** Begin Patch
*** Delete File: src/old.ts
*** End Patch`
    const result = parseV4aPatch(patch)
    expect(result.operations).toHaveLength(1)
    expect(result.operations[0].operation).toBe(OperationType.DELETE)
  })

  test('parses move file operation', () => {
    const patch = `*** Begin Patch
*** Move File: src/old.ts -> src/new.ts
*** End Patch`
    const result = parseV4aPatch(patch)
    expect(result.operations).toHaveLength(1)
    expect(result.operations[0].operation).toBe(OperationType.MOVE)
    expect(result.operations[0].filePath).toBe('src/old.ts')
    expect(result.operations[0].newPath).toBe('src/new.ts')
  })

  test('parses update file with hunks', () => {
    const patch = `*** Begin Patch
*** Update File: src/main.ts
@@ export function main @@
 const a = 1
-const b = 2
+const b = 3
 const c = 4
*** End Patch`
    const result = parseV4aPatch(patch)
    expect(result.operations).toHaveLength(1)
    expect(result.operations[0].operation).toBe(OperationType.UPDATE)
    expect(result.operations[0].hunks).toHaveLength(1)
    expect(result.operations[0].hunks[0].contextHint).toBe('export function main')
    expect(result.operations[0].hunks[0].lines).toHaveLength(4)
  })

  test('parses multiple operations', () => {
    const patch = `*** Begin Patch
*** Add File: a.ts
+const a = 1
*** Delete File: b.ts
*** Update File: c.ts
 line1
-line2
+line3
*** End Patch`
    const result = parseV4aPatch(patch)
    expect(result.operations).toHaveLength(3)
  })

  test('handles empty patch', () => {
    const patch = `*** Begin Patch
*** End Patch`
    const result = parseV4aPatch(patch)
    expect(result.operations).toHaveLength(0)
  })
})
