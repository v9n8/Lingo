import { createRouter, createWebHashHistory } from 'vue-router'

// Hash history — the app is served from file:// in production, where HTML5
// history routing has no server to resolve deep links.
export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'translate', component: () => import('@/views/TranslateView.vue') },
    { path: '/document', name: 'document', component: () => import('@/views/DocumentView.vue') },
    { path: '/image', name: 'image', component: () => import('@/views/ImageView.vue') },
    { path: '/meeting', name: 'meeting', component: () => import('@/views/MeetingView.vue') },
    { path: '/settings', name: 'settings', component: () => import('@/views/SettingsView.vue') },
  ],
})
