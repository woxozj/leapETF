import { useCallback, useEffect, useState } from 'react'
import type { Hex } from 'viem'
import { ADDR, ETF_DECIMALS } from '../config'
import { erc20Abi, etfMiningAbi, etfQuoterAbi } from '../abi'
import { publicClient, useWallet } from '../lib/wallet'
import { fmt } from '../lib/format'

export function DashboardPage({ onNavigate }: { onNavigate: (p: 'trade' | 'stake') => void }) {
  const { account, refreshKey } = useWallet()
  const [price, setPrice] = useState<bigint>()
  const [supply, setSupply] = useState<bigint>()
  const [totalStaked, setTotalStaked] = useState<bigint>()
  const [mine, setMine] = useState<{ etf?: bigint; staked?: bigint }>({})

  const load = useCallback(async () => {
    const [p, s, ts] = await Promise.all([
      publicClient
        .readContract({
          address: ADDR.QUOTER as `0x${string}`,
          abi: etfQuoterAbi,
          functionName: 'quoteInvestWithToken',
          args: [ADDR.ETF, ADDR.USDC, 10n ** 18n],
        })
        .catch(() => null as unknown as readonly [bigint, readonly Hex[]]),
      publicClient.readContract({ address: ADDR.ETF, abi: erc20Abi, functionName: 'totalSupply' }),
      publicClient
        .readContract({ address: ADDR.MINING, abi: etfMiningAbi, functionName: 'totalStaked' })
        .catch(() => 0n),
    ])
    setPrice(p ? (p[0] as bigint) : undefined)
    setSupply(s)
    setTotalStaked(ts)
  }, [])

  const loadMine = useCallback(async () => {
    if (!account) {
      setMine({})
      return
    }
    const [etf, staked] = await Promise.all([
      publicClient.readContract({ address: ADDR.ETF, abi: erc20Abi, functionName: 'balanceOf', args: [account] }),
      publicClient
        .readContract({ address: ADDR.MINING, abi: etfMiningAbi, functionName: 'stakedBalances', args: [account] })
        .catch(() => 0n),
    ])
    setMine({ etf, staked })
  }, [account])

  useEffect(() => {
    load().catch(console.error)
  }, [load, refreshKey])

  useEffect(() => {
    loadMine().catch(console.error)
  }, [loadMine, refreshKey])

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center px-6 text-center">
      <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
        <span className="text-accent">Leap</span>ETF
      </h1>
      <p className="mt-4 text-sm text-muted">
        1 LETF ≈ {price !== undefined ? fmt(price, 6, 2) : '—'} USDC · 已发行{' '}
        {fmt(supply, ETF_DECIMALS)} LETF · 已质押 {fmt(totalStaked, ETF_DECIMALS)}
      </p>
      {account ? (
        <p className="mt-1 text-xs text-muted">
          我的持仓：{fmt(mine.etf, ETF_DECIMALS)} LETF（质押 {fmt(mine.staked, ETF_DECIMALS)}）
        </p>
      ) : null}

      <div className="mt-10 flex gap-3">
        <button
          onClick={() => onNavigate('trade')}
          className="rounded-lg bg-blue-500 px-6 py-2.5 text-sm font-medium text-white transition hover:bg-blue-600"
        >
          开始交易
        </button>
        <button
          onClick={() => onNavigate('stake')}
          className="rounded-lg border border-line bg-white px-6 py-2.5 text-sm font-medium transition hover:bg-slate-50"
        >
          质押挖矿
        </button>
      </div>
    </div>
  )
}
