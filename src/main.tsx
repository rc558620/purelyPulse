import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { configureHttpRuntime } from '@/app/runtime/httpRuntimeConfig'

// 启动前注入鉴权与全局错误处理，保证首个请求也能携带登录态
configureHttpRuntime()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
