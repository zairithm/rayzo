import { describe, expect, it } from 'vitest'
import { passwordChecks } from '../utils/password'

const ok = (pw, email) => passwordChecks(pw, email).every((c) => c.ok)

describe('passwordChecks (mirrors backend PasswordPolicy)', () => {
  it('accepts a good password', () => expect(ok('lungs2024x', 'riya@example.com')).toBe(true))
  it('needs 8+ chars', () => expect(ok('abc123', 'a@b.co')).toBe(false))
  it('needs a digit', () => expect(ok('onlyletters', 'a@b.co')).toBe(false))
  it('needs a letter', () => expect(ok('12345678', 'a@b.co')).toBe(false))
  it('rejects the e-mail name', () => expect(ok('riyasharma1', 'riyasharma@example.com')).toBe(false))
})
