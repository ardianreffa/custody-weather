import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { WagmiProvider } from 'wagmi'
// Huruf berlisensi bebas (SIL Open Font License 1.1), dipasang di dalam situs (bukan dari server luar).
// Red Hat Display (judul), Red Hat Text (isi), Red Hat Mono (angka dan alamat): huruf tema Furrow.
import '@fontsource-variable/red-hat-display'
import '@fontsource-variable/red-hat-text'
import '@fontsource-variable/red-hat-mono'
import { wagmiConfig } from './lib/wagmi'
import { PenyediaBahasa } from './lib/bahasa'
import { PenyediaTema } from './lib/tema'
import { App } from './App'
import './gaya.css'

const queryClient = new QueryClient()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <PenyediaTema>
          <PenyediaBahasa>
            <App />
          </PenyediaBahasa>
        </PenyediaTema>
      </QueryClientProvider>
    </WagmiProvider>
  </StrictMode>,
)
