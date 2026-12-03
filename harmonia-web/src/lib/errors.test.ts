import { describe, expect, it } from 'vitest'
import { ApiError } from './api/client'
import { errorMessage } from './errors'

describe('errorMessage (based on error_code, never on detail)', () => {
  it.each([
    ['PRESET_NOT_FOUND', 404, 'Preset not found or access denied.'],
    [
      'LIBRARY_FULL',
      409,
      'My presets is full (100, the plugin limit). Remove a preset first.',
    ],
    ['CANNOT_RATE_OWN', 403, "You can't rate your own preset."],
    ['USER_NOT_FOUND', 404, 'No user with this username.'],
    ['COMMENTS_DISABLED', 403, 'Comments are disabled on a private preset.'],
  ])('%s', (code, status, expected) => {
    expect(errorMessage(new ApiError(status, 'raw backend text', code))).toBe(
      expected,
    )
  })

  it('shows the detail for INVALID_COMMENT and VALIDATION_ERROR', () => {
    expect(
      errorMessage(
        new ApiError(
          400,
          'Cannot reply to a deleted comment',
          'INVALID_COMMENT',
        ),
      ),
    ).toBe('Cannot reply to a deleted comment')
    expect(
      errorMessage(
        new ApiError(422, "Invalid value for 'body'", 'VALIDATION_ERROR'),
      ),
    ).toBe("Invalid value for 'body'")
  })

  it('uses Retry-After for RATE_LIMITED', () => {
    expect(errorMessage(new ApiError(429, 'x', 'RATE_LIMITED', 12))).toBe(
      'Too many requests. Try again in 12 s.',
    )
  })

  it('hides unknown server errors', () => {
    expect(errorMessage(new ApiError(500, 'Traceback…'))).toBe(
      'Server error. Please try again later.',
    )
  })
})
