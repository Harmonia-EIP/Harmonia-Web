import { describe, expect, it, vi } from 'vitest'
import * as api from './account'
import { ApiError } from './client'

const BASE = 'http://localhost:8000'

/** Remplace fetch par une réponse unique (status + corps JSON ou texte). */
function mockFetch(status: number, body?: unknown) {
  const fn = vi
    .fn()
    .mockResolvedValue(
      new Response(
        body === undefined
          ? null
          : typeof body === 'string'
            ? body
            : JSON.stringify(body),
        { status },
      ),
    )
  vi.stubGlobal('fetch', fn)
  return fn
}

async function caught(p: Promise<unknown>): Promise<ApiError> {
  try {
    await p
  } catch (e) {
    expect(e).toBeInstanceOf(ApiError)
    return e as ApiError
  }
  throw new Error('expected the promise to reject')
}

const profile = {
  id: 1,
  first_name: 'Ada',
  last_name: 'Lovelace',
  username: 'ada',
  email: 'ada@example.com',
  avatar_url: null,
}

describe('signIn', () => {
  it('posts the credentials as JSON', async () => {
    const fetch = mockFetch(200, { token: 't1' })
    await expect(api.signIn('ada', 'pw')).resolves.toEqual({ token: 't1' })

    const [url, init] = fetch.mock.calls[0]
    expect(url).toBe(`${BASE}/auth/signin`)
    expect(init.method).toBe('POST')
    expect(init.headers['Content-Type']).toBe('application/json')
    expect(JSON.parse(init.body)).toEqual({ identifier: 'ada', password: 'pw' })
  })

  it.each([{ access_token: 't2' }, { accessToken: 't2' }])(
    'accepts the token field %j',
    async (body) => {
      mockFetch(200, body)
      await expect(api.signIn('a', 'b')).resolves.toEqual({ token: 't2' })
    },
  )

  it('fails clearly when the response has no token', async () => {
    mockFetch(200, { ok: true })
    const e = await caught(api.signIn('a', 'b'))
    expect(e.message).toMatch(/no token/)
  })
})

describe('error handling', () => {
  it('reads a plain FastAPI detail', async () => {
    mockFetch(401, { detail: 'Invalid credentials' })
    const e = await caught(api.signIn('a', 'b'))
    expect(e.status).toBe(401)
    expect(e.message).toBe('Invalid credentials')
  })

  it('joins Pydantic validation messages', async () => {
    mockFetch(422, {
      detail: [{ msg: 'field required' }, { msg: 'too short' }],
    })
    const e = await caught(api.signIn('a', 'b'))
    expect(e.message).toBe('field required · too short')
  })

  it('reads custom errors with an error code', async () => {
    mockFetch(409, {
      detail: { error_code: 'USERNAME_TAKEN', message: 'Username taken' },
    })
    const e = await caught(api.signUp({ ...profile, password: 'x' }))
    expect(e.code).toBe('USERNAME_TAKEN')
    expect(e.message).toBe('Username taken')
  })

  it('falls back to a generic message for non-JSON errors', async () => {
    mockFetch(500, '<html>Bad gateway</html>')
    const e = await caught(api.signIn('a', 'b'))
    expect(e.message).toBe('Request failed (500).')
  })

  it('reports network / CORS failures with status 0', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fail')))
    const e = await caught(api.signIn('a', 'b'))
    expect(e.status).toBe(0)
    expect(e.message).toMatch(/Cannot reach the server/)
  })
})

describe('profile', () => {
  it('sends the bearer token and trims extra fields', async () => {
    const fetch = mockFetch(200, { ...profile, password_hash: 'secret' })
    await expect(api.getProfile('tok')).resolves.toEqual(profile)
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer tok')
  })

  it('rejects a response that is not a profile', async () => {
    mockFetch(200, { hello: 'world' })
    const e = await caught(api.getProfile('tok'))
    expect(e.message).toMatch(/profile/)
  })

  it('fills account defaults', async () => {
    mockFetch(200, { ...profile, created_at: '2026-01-01' })
    const acc = await api.getAccount('tok')
    expect(acc.history).toEqual([])
    expect(acc.palette).toEqual([])
    expect(acc.last_color_id).toBeNull()
  })

  it('uploads the avatar as multipart without a JSON content type', async () => {
    const fetch = mockFetch(200, {})
    await api.uploadAvatar('tok', new File(['x'], 'a.png'))
    const init = fetch.mock.calls[0][1]
    expect(init.body).toBeInstanceOf(FormData)
    expect(init.headers['Content-Type']).toBeUndefined()
  })

  it('deletes a single history entry by id', async () => {
    const fetch = mockFetch(204)
    await api.deleteHistoryEntry('tok', 42)
    expect(fetch.mock.calls[0][0]).toBe(`${BASE}/profile/me/history/42`)
    expect(fetch.mock.calls[0][1].method).toBe('DELETE')
  })
})
