import { describe, expect, it, vi } from 'vitest'
import { retry } from './retry'

describe('retry', () => {
  it('returns what a later attempt returns', async () => {
    const work = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new Error('timeout')).mockResolvedValue('ok')
    await expect(retry(work, 5, 0)).resolves.toBe('ok')
    expect(work).toHaveBeenCalledTimes(2)
  })

  it('gives up with the last error', async () => {
    const work = vi.fn<() => Promise<string>>().mockRejectedValue(new Error('timeout'))
    await expect(retry(work, 3, 0)).rejects.toThrow('timeout')
    expect(work).toHaveBeenCalledTimes(3)
  })
})
