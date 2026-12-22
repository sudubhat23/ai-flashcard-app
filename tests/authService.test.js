import { describe, it, expect, beforeEach } from 'vitest'
import { authService } from '../src/services/authService.js'

// Minimal in-memory localStorage for the Node test environment.
const memory = new Map()
globalThis.localStorage = {
  getItem: k => (memory.has(k) ? memory.get(k) : null),
  setItem: (k, v) => memory.set(k, String(v)),
  removeItem: k => memory.delete(k)
}

const readDb = () => JSON.parse(memory.get('fc-users-db') || '{}')

describe('authService', () => {
  beforeEach(() => {
    memory.clear()
  })

  it('registers a user without exposing credentials', async () => {
    const user = await authService.register({ username: 'Alex_Dev', password: 'secret123' })
    expect(user.username).toBe('alex_dev')
    expect(user).not.toHaveProperty('passwordHash')
    expect(user).not.toHaveProperty('salt')
    expect(user).not.toHaveProperty('password')
  })

  it('never stores the plaintext password', async () => {
    await authService.register({ username: 'alex_dev', password: 'secret123' })
    const stored = readDb().alex_dev
    expect(stored.passwordHash).toBeTruthy()
    expect(stored.salt).toBeTruthy()
    expect(JSON.stringify(stored)).not.toContain('secret123')
  })

  it('rejects short passwords and short usernames', async () => {
    await expect(authService.register({ username: 'abc', password: '12345' })).rejects.toThrow('at least 6')
    await expect(authService.register({ username: 'ab', password: '123456' })).rejects.toThrow('at least 3')
  })

  it('rejects duplicate usernames', async () => {
    await authService.register({ username: 'alex_dev', password: 'secret123' })
    await expect(authService.register({ username: 'alex_dev', password: 'other123' })).rejects.toThrow('already exists')
  })

  it('logs in with the right password and rejects the wrong one', async () => {
    await authService.register({ username: 'alex_dev', password: 'secret123' })
    authService.logout()
    await expect(authService.login('alex_dev', 'secret123')).resolves.toMatchObject({ username: 'alex_dev' })
    authService.logout()
    await expect(authService.login('alex_dev', 'wrong-pass')).rejects.toThrow('Invalid username or password')
  })

  it('upgrades a legacy plaintext account on first login', async () => {
    memory.set('fc-users-db', JSON.stringify({
      legacy: { username: 'legacy', password: 'oldpass1', settings: {}, lastActiveDate: new Date().toISOString().split('T')[0] }
    }))
    await authService.login('legacy', 'oldpass1')
    const upgraded = readDb().legacy
    expect(upgraded.passwordHash).toBeTruthy()
    expect(upgraded).not.toHaveProperty('password')
    await expect(authService.login('legacy', 'oldpass1')).resolves.toBeTruthy()
  })

  it('applies a password change and drops the old one', async () => {
    await authService.register({ username: 'alex_dev', password: 'secret123' })
    await authService.updateProfile('alex_dev', { password: 'newpass99' })
    await expect(authService.login('alex_dev', 'newpass99')).resolves.toBeTruthy()
    authService.logout()
    await expect(authService.login('alex_dev', 'secret123')).rejects.toThrow()
  })
})
