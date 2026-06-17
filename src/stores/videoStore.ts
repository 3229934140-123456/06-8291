import { create } from 'zustand'
import api from '@/lib/api'

export interface Video {
  id: string
  title: string
  description: string
  cover_url: string
  duration: number
  user_id: string
  category: string
  is_paid: boolean
  price: number
  hls_urls: { [resolution: string]: string }
  status: string
  view_count: number
  created_at: string
  creator_name?: string
  creator_avatar?: string
}

interface VideoState {
  videos: Video[]
  currentVideo: Video | null
  total: number
  page: number
  loading: boolean
  searchKeyword: string
  currentCategory: string
  fetchVideos: (params?: { category?: string; keyword?: string; page?: number }) => Promise<void>
  fetchVideoById: (id: string) => Promise<void>
  setSearchKeyword: (keyword: string) => void
  setCurrentCategory: (category: string) => void
}

export const useVideoStore = create<VideoState>((set, get) => ({
  videos: [],
  currentVideo: null,
  total: 0,
  page: 1,
  loading: false,
  searchKeyword: '',
  currentCategory: 'all',

  fetchVideos: async (params) => {
    set({ loading: true })
    try {
      const { currentCategory, searchKeyword } = get()
      const category = params?.category ?? currentCategory
      const keyword = params?.keyword ?? searchKeyword
      const page = params?.page ?? 1

      const data: any = await api.get('/videos', {
        params: { category: category === 'all' ? '' : category, keyword: keyword || '', page, pageSize: 12 },
      })

      set({
        videos: data.data.list,
        total: data.data.total,
        page: data.data.page,
        loading: false,
      })
    } catch {
      set({ loading: false })
    }
  },

  fetchVideoById: async (id) => {
    set({ loading: true })
    try {
      const data: any = await api.get(`/videos/${id}`)
      set({ currentVideo: data.data, loading: false })
    } catch {
      set({ loading: false })
    }
  },

  setSearchKeyword: (keyword) => set({ searchKeyword: keyword }),
  setCurrentCategory: (category) => set({ currentCategory: category }),
}))
