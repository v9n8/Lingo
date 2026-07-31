import { createApp } from 'vue'
import PopupApp from './PopupApp.vue'
import { useTheme } from '../composables/use-theme'
import '../assets/main.css'

// The popup is a standalone entry — no router/Pinia, only the theme + one view.
useTheme().init()
createApp(PopupApp).mount('#popup')
