import '@fontsource/m-plus-rounded-1c/400.css'
import '@fontsource/m-plus-rounded-1c/500.css'
import '@fontsource/m-plus-rounded-1c/700.css'
import '@fontsource/m-plus-rounded-1c/800.css'
import './index.css'
import { ThemeProvider } from 'next-themes'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/components/ui/tooltip'
import product from '../../../product.json'
import { App } from '@/App'

document.title = product.displayName

// `npm run demo` serves the interface alone, with fixed data in place of the Rust core.
if (import.meta.env.MODE === 'demo') (await import('@/demo/core')).startDemo()

createRoot(document.getElementById('root')!).render(
  <ThemeProvider attribute="class" defaultTheme="system" enableSystem storageKey="theme" disableTransitionOnChange>
    <TooltipProvider delayDuration={300}>
      <App />
    </TooltipProvider>
  </ThemeProvider>,
)
