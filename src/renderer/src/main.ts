import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { router } from './router'
import { useTheme } from './composables/use-theme'
import './assets/main.css'

const app = createApp(App)
app.use(createPinia())
app.use(router)

useTheme().init()

app.mount('#app')
