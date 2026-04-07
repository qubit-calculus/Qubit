import { describe, expect, test, beforeEach } from 'bun:test'
import { CronJobStore } from './cronjob-tool.js'

describe('CronJobStore', () => {
  let store: CronJobStore

  beforeEach(() => { store = new CronJobStore() })

  test('create and get', () => {
    const job = store.create({ prompt: 'check weather', schedule: '0 8 * * *' })
    expect(job.id).toBeTruthy()
    expect(job.prompt).toBe('check weather')
    expect(store.get(job.id)).toBe(job)
  })

  test('list excludes disabled by default', () => {
    const j1 = store.create({ prompt: 'A', schedule: '* * * * *' })
    store.create({ prompt: 'B', schedule: '* * * * *' })
    store.pause(j1.id)
    expect(store.list().length).toBe(1)
    expect(store.list(true).length).toBe(2)
  })

  test('update changes fields', () => {
    const job = store.create({ prompt: 'old', schedule: '* * * * *' })
    store.update(job.id, { prompt: 'new' })
    expect(store.get(job.id)!.prompt).toBe('new')
  })

  test('remove deletes job', () => {
    const job = store.create({ prompt: 'X', schedule: '* * * * *' })
    expect(store.remove(job.id)).toBe(true)
    expect(store.get(job.id)).toBeUndefined()
  })

  test('pause and resume', () => {
    const job = store.create({ prompt: 'Y', schedule: '* * * * *' })
    store.pause(job.id)
    expect(store.get(job.id)!.enabled).toBe(false)
    store.resume(job.id)
    expect(store.get(job.id)!.enabled).toBe(true)
  })
})
