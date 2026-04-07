import { describe, expect, test, beforeEach } from 'bun:test'
import { TodoStore } from './todo-tool.js'

describe('TodoStore', () => {
  let store: TodoStore

  beforeEach(() => { store = new TodoStore() })

  test('initially empty', () => {
    expect(store.read()).toEqual([])
    expect(store.hasItems()).toBe(false)
  })

  test('write replaces entire list', () => {
    store.write([{ id: '1', content: 'task A', status: 'pending' }])
    expect(store.read()).toHaveLength(1)
    store.write([{ id: '2', content: 'task B', status: 'pending' }])
    expect(store.read()).toHaveLength(1)
    expect(store.read()[0].id).toBe('2')
  })

  test('merge mode updates by id', () => {
    store.write([
      { id: '1', content: 'task A', status: 'pending' },
      { id: '2', content: 'task B', status: 'pending' },
    ])
    store.write([{ id: '1', status: 'completed' }], true)
    const items = store.read()
    expect(items[0].status).toBe('completed')
    expect(items[0].content).toBe('task A')
    expect(items[1].status).toBe('pending')
  })

  test('merge mode appends new items', () => {
    store.write([{ id: '1', content: 'A', status: 'pending' }])
    store.write([{ id: '2', content: 'B', status: 'pending' }], true)
    expect(store.read()).toHaveLength(2)
  })

  test('validates invalid status to pending', () => {
    store.write([{ id: '1', content: 'X', status: 'invalid_status' }])
    expect(store.read()[0].status).toBe('pending')
  })

  test('formatForInjection returns null when empty', () => {
    expect(store.formatForInjection()).toBeNull()
  })

  test('formatForInjection shows only active items', () => {
    store.write([
      { id: '1', content: 'done', status: 'completed' },
      { id: '2', content: 'working', status: 'in_progress' },
      { id: '3', content: 'todo', status: 'pending' },
    ])
    const text = store.formatForInjection()!
    expect(text).toContain('working')
    expect(text).toContain('todo')
    expect(text).not.toContain('done')
  })
})
