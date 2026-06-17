import { create } from 'zustand'
import api from '@/lib/api'

interface User {
  id: string
  email: string
  name: string
  avatar: string
  role: string
}

interface AuthState {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string, name: string) => Promise<void>
  logout: () => void
  fetchMe: () => Promise<void>
  init: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: localStorage.getItem('vod_token'),
  isAuthenticated: !!localStorage.getItem('vod_token'),

  login: async (email, password) => {
    const data: any = await api.post('/auth/login', { email, password })
    localStorage.setItem('vod_token', data.data.token)
    set({ user: data.data.user, token: data.data.token, isAuthenticated: true })
  },

  register: async (email, password, name) => {
    const data: any = await api.post('/auth/register', { email, password, name })
    localStorage.setItem('vod_token', data.data.token)
    set({ user: data.data.user, token: data.data.token, isAuthenticated: true })
  },

  logout: () => {
    localStorage.removeItem('vod_token')
    set({ user: null, token: null, isAuthenticated: false })
  },

  fetchMe: async () => {
    try {
      const data: any = await api.get('/auth/me')
      set({ user: data.data, isAuthenticated: true })
    } catch {
      localStorage.removeItem('vod_token')
      set({ user: null, token: null, isAuthenticated: false })
    }
  },

  init: () => {
    const token = localStorage.getItem('vod_token')
    if (token) {
      set({ token, isAuthenticated: true })
    }
  },
}))
