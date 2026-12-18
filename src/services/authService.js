// Authentication & Profile Storage Service
// Accounts live in this browser's localStorage. Passwords are never stored in plain text:
// they are hashed with PBKDF2-SHA256 (salted, 100k iterations) using the browser's Web Crypto API.
// Note: this is still client-side auth. Anyone with access to this browser profile can read the
// stored hashes. Real accounts need a server-side auth provider.

const USERS_DB_KEY = 'fc-users-db'
const ACTIVE_SESSION_KEY = 'fc-active-session'
const PBKDF2_ITERATIONS = 100000

const DEFAULT_AVATARS = ['⚡', '🚀', '🧠', '🔮', '🎓', '🔥', '🌟', '🦊', '🦉', '💎']

const toHex = (buffer) =>
  Array.from(new Uint8Array(buffer)).map(b => b.toString(16).padStart(2, '0')).join('')

const fromHex = (hex) =>
  new Uint8Array(hex.match(/.{2}/g).map(byte => parseInt(byte, 16)))

const deriveHash = async (password, saltBytes) => {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  )
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    256
  )
  return toHex(bits)
}

const hashPassword = async (password) => {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const hash = await deriveHash(password, salt)
  return { salt: toHex(salt), passwordHash: hash }
}

const verifyPassword = async (password, user) => {
  const hash = await deriveHash(password, fromHex(user.salt))
  return hash === user.passwordHash
}

const getUsers = () => {
  try {
    const raw = localStorage.getItem(USERS_DB_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch (e) {
    console.error('Failed to parse users DB:', e)
    return {}
  }
}

const saveUsers = (users) => {
  localStorage.setItem(USERS_DB_KEY, JSON.stringify(users))
}

// Strip credential fields before a user object leaves this service.
const toPublicUser = (user) => {
  if (!user) return null
  const rest = { ...user }
  delete rest.passwordHash
  delete rest.salt
  delete rest.password
  return rest
}

export const authService = {
  DEFAULT_AVATARS,

  getCurrentUser: () => {
    try {
      const activeUsername = localStorage.getItem(ACTIVE_SESSION_KEY)
      if (!activeUsername) return null
      return toPublicUser(getUsers()[activeUsername])
    } catch {
      return null
    }
  },

  register: async ({ username, password, displayName, email }) => {
    const cleanUsername = (username || '').trim().toLowerCase()
    const cleanPassword = (password || '').trim()
    if (!cleanUsername || !cleanPassword) {
      throw new Error('Username and password are required.')
    }
    if (cleanUsername.length < 3) {
      throw new Error('Username must be at least 3 characters.')
    }
    if (cleanPassword.length < 6) {
      throw new Error('Password must be at least 6 characters.')
    }

    const users = getUsers()
    if (users[cleanUsername]) {
      throw new Error('Username already exists. Please pick another one or log in.')
    }

    const credentials = await hashPassword(cleanPassword)
    const newUser = {
      username: cleanUsername,
      displayName: (displayName && displayName.trim()) || cleanUsername,
      email: (email && email.trim()) || '',
      ...credentials,
      avatar: DEFAULT_AVATARS[Math.floor(Math.random() * DEFAULT_AVATARS.length)],
      createdAt: new Date().toISOString(),
      streakCount: 1,
      lastActiveDate: new Date().toISOString().split('T')[0],
      settings: {
        soundEffects: true,
        speechSpeed: 1,
        theme: 'dark'
      }
    }

    users[cleanUsername] = newUser
    saveUsers(users)
    localStorage.setItem(ACTIVE_SESSION_KEY, cleanUsername)
    return toPublicUser(newUser)
  },

  login: async (username, password) => {
    const cleanUsername = (username || '').trim().toLowerCase()
    const cleanPassword = (password || '').trim()
    const users = getUsers()
    const user = users[cleanUsername]

    if (!user) {
      throw new Error('Invalid username or password.')
    }

    if (user.passwordHash && user.salt) {
      if (!(await verifyPassword(cleanPassword, user))) {
        throw new Error('Invalid username or password.')
      }
    } else if (user.password !== undefined) {
      // Legacy account from before hashing: verify once, then upgrade it.
      if (user.password !== cleanPassword) {
        throw new Error('Invalid username or password.')
      }
      const credentials = await hashPassword(cleanPassword)
      delete user.password
      Object.assign(user, credentials)
    } else {
      throw new Error('Invalid username or password.')
    }

    // Update streak logic
    const today = new Date().toISOString().split('T')[0]
    const lastActive = user.lastActiveDate ? user.lastActiveDate.split('T')[0] : null

    if (lastActive) {
      const lastDate = new Date(lastActive)
      const currentDate = new Date(today)
      const diffDays = Math.round(Math.abs(currentDate - lastDate) / (1000 * 60 * 60 * 24))

      if (diffDays === 1) {
        user.streakCount = (user.streakCount || 0) + 1
      } else if (diffDays > 1) {
        user.streakCount = 1
      }
    } else {
      user.streakCount = 1
    }

    user.lastActiveDate = today
    users[cleanUsername] = user
    saveUsers(users)
    localStorage.setItem(ACTIVE_SESSION_KEY, cleanUsername)
    return toPublicUser(user)
  },

  logout: () => {
    localStorage.removeItem(ACTIVE_SESSION_KEY)
  },

  updateProfile: async (username, updates) => {
    const users = getUsers()
    const user = users[username]
    if (!user) throw new Error('User not found')

    const safeUpdates = { ...updates }
    const password = safeUpdates.password
    delete safeUpdates.password
    let credentials = {}
    if (password) {
      credentials = await hashPassword(password.trim())
    }

    const updatedUser = {
      ...user,
      ...safeUpdates,
      ...credentials,
      settings: {
        ...user.settings,
        ...(updates.settings || {})
      }
    }
    delete updatedUser.password // drop any legacy plaintext field

    users[username] = updatedUser
    saveUsers(users)
    return toPublicUser(updatedUser)
  }
}
