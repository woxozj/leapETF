import { useCallback, useEffect, useState } from 'react'
import { Sidebar } from './components/Sidebar'
import { Topbar } from './components/Topbar'
import { DashboardPage } from './pages/Dashboard'
import { TradePage } from './pages/Trade'
import { StakePage } from './pages/Stake'
import { RewardsPage } from './pages/Rewards'
import { PortfolioPage } from './pages/Portfolio'
import { FaucetPage } from './pages/Faucet'

export type PageKey = 'dashboard' | 'trade' | 'stake' | 'rewards' | 'portfolio' | 'faucet'

const PAGE_KEYS: PageKey[] = ['dashboard', 'trade', 'stake', 'rewards', 'portfolio', 'faucet']

function parseHash(): PageKey {
  const h = window.location.hash.replace(/^#\/?/, '')
  return (PAGE_KEYS as string[]).includes(h) ? (h as PageKey) : 'dashboard'
}

export default function App() {
  const [page, setPage] = useState<PageKey>(parseHash())

  useEffect(() => {
    const onHash = () => setPage(parseHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const navigate = useCallback((p: PageKey) => {
    if (window.location.hash !== `#/${p}`) {
      window.location.hash = `#/${p}`
    }
    setPage(p)
    window.scrollTo({ top: 0 })
  }, [])

  let content
  switch (page) {
    case 'dashboard':
      content = <DashboardPage onNavigate={navigate} />
      break
    case 'trade':
      content = <TradePage />
      break
    case 'stake':
      content = <StakePage />
      break
    case 'rewards':
      content = <RewardsPage />
      break
    case 'portfolio':
      content = <PortfolioPage />
      break
    case 'faucet':
      content = <FaucetPage />
      break
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Sidebar page={page} onNavigate={navigate} />
      <div className="min-h-screen pl-56 pt-16">
        <div className="fixed top-0 left-56 right-0 z-50 bg-white border-b border-line">
          <Topbar />
        </div>
        {content}
      </div>
    </div>
  )
}
