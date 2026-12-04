// mirrors backend PasswordPolicy
export const passwordChecks = (password, email = '') => {
  const local = (email.split('@')[0] || '').toLowerCase()
  return [
    { ok: password.length >= 8 && password.length <= 72, label: '8+ characters' },
    { ok: /[A-Za-z]/.test(password), label: 'a letter' },
    { ok: /[0-9]/.test(password), label: 'a number' },
    { ok: !(local.length >= 4 && password.toLowerCase().includes(local)), label: 'not your e-mail name' },
  ]
}
