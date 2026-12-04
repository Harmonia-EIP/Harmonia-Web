import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useAction } from './useAction'

describe('useAction', () => {
  it('shows the returned success message', async () => {
    const { result } = renderHook(() => useAction())
    await act(() => result.current.run(async () => 'Saved.'))
    expect(result.current.notice).toEqual({ kind: 'ok', text: 'Saved.' })
    expect(result.current.busy).toBe(false)
  })

  it('shows the error message', async () => {
    const { result } = renderHook(() => useAction())
    await act(() =>
      result.current.run(async () => {
        throw new Error('Nope')
      }),
    )
    expect(result.current.notice).toEqual({ kind: 'error', text: 'Nope' })
  })

  it('ignores a second run while the first is in progress', async () => {
    const { result } = renderHook(() => useAction())
    let release!: () => void
    const fn = vi.fn(
      () => new Promise<void>((resolve) => (release = () => resolve())),
    )

    await act(async () => {
      // Deux clics dans le même rendu
      void result.current.run(fn)
      void result.current.run(fn)
    })
    expect(fn).toHaveBeenCalledTimes(1)
    expect(result.current.busy).toBe(true)

    await act(async () => release())
    expect(result.current.busy).toBe(false)
  })
})
