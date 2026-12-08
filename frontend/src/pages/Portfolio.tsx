import { useCallback, useEffect, useState } from 'react'
import { ADDR, ETF_DECIMALS, LRWD_DECIMALS, TOKENS } from '../config'
import { IMG } from '../assets'
import { erc20Abi, etfMiningAbi, etfQuoterAbi } from '../abi'
import { publicClient, useWallet } from '../lib/wallet'
import { fmt } from '../lib/format'
import { ConnectGate } from '../components/ConnectGate'

interface Row {
  key: string
  name: string
  amount: string
}

export function PortfolioPage() {
  const { account, refreshKey } = useWallet()
  const [ethBalance, setEthBalance] = useState<bigint>()
  const [etfBalance, setEtfBalance] = useState<bigint>()
  const [staked, setStaked] = useState<bigint>()
  const [claimable, setClaimable] = useState<bigint>()
  const [lrwBalance, setLrwBalance] = useState<bigint>()
  const [balances, setBalances] = useState<Record<string, bigint>>({})

  const load = useCallback(async () => {
    if (!account) return
    const [eth, etf, st, cl, lrw, ltc, lth, lnk, usdc] = await Promise.all([
      publicClient.getBalance({ address: account }),
      publicClient.readContract({ address: ADDR.ETF, abi: erc20Abi, functionName: 'balanceOf', args: [account] }),
      publicClient.readContract({ address: ADDR.MINING, abi: etfMiningAbi, functionName: 'stakedBalances', args: [account] }).catch(() => 0n),
      publicClient.readContract({ address: ADDR.MINING, abi: etfMiningAbi, functionName: 'getClaimableReward', args: [account] }).catch(() => 0n),
      publicClient.readContract({ address: ADDR.LRWD, abi: erc20Abi, functionName: 'balanceOf', args: [account] }).catch(() => 0n),
      publicClient.readContract({ address: ADDR.LBTC, abi: erc20Abi, functionName: 'balanceOf', args: [account] }),
      publicClient.readContract({ address: ADDR.LETH, abi: erc20Abi, functionName: 'balanceOf', args: [account] }),
      publicClient.readContract({ address: ADDR.LINK, abi: erc20Abi, functionName: 'balanceOf', args: [account] }),
      publicClient.readContract({ address: ADDR.USDC, abi: erc20Abi, functionName: 'balanceOf', args: [account] }),
    ])
    setEthBalance(eth)
    setEtfBalance(etf)
    setStaked(st)
    setClaimable(cl)
    setLrwBalance(lrw)
    setBalances({ LBTC: ltc, LETH: lth, LINK: lnk, USDC: usdc })
  }, [account])

  useEffect(() => {
    load().catch(console.error)
  }, [load, refreshKey])

  if (!account) {
    return <ConnectGate title="Welcome to LeapETF" desc="Connect your wallet to view your portfolio" />
  }

  const rows: Row[] = [
    { key: 'ETF', name: 'Leap ETF Token', amount: `${fmt(etfBalance, ETF_DECIMALS)} LETF` },
    { key: 'LETH', name: 'Leap Ethereum', amount: `${fmt(balances.LETH, 18)} LETH` },
    { key: 'LBTC', name: 'Leap Bitcoin', amount: `${fmt(balances.LBTC, 8)} LBTC` },
    { key: 'LINK', name: 'Chainlink', amount: `${fmt(balances.LINK, 18)} LINK` },
    { key: 'USDC', name: 'USD Coin', amount: `${fmt(balances.USDC, 6)} USDC` },
    { key: 'LRWD', name: 'LeapETF Reward', amount: `${fmt(lrwBalance, LRWD_DECIMALS)} LRWD` },
    { key: 'STAKED', name: '已质押 LETF', amount: `${fmt(staked, ETF_DECIMALS)} LETF` },
    { key: 'CLAIMABLE', name: '待领取 LRWD', amount: `${fmt(claimable, LRWD_DECIMALS)} LRWD` },
  ]

  return (
    <div className="flex justify-center px-6 py-8">
      <div className="w-full max-w-4xl">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-lg border border-line p-5">
            <div className="flex items-center">
              <div className="mr-2 flex h-8 w-8 items-center justify-center rounded-full bg-blue-100">
                <svg width="16" height="16" viewBox="0 0 256 417" xmlns="http://www.w3.org/2000/svg" className="text-blue-500">
                  <path fill="currentColor" d="M127.9611 0.0369453L125.1661 9.5877V285.168L127.9611 288.007L223.2481 228.257L127.9611 0.0369453Z" />
                  <path fill="currentColor" d="M127.962 0.0369453L32.6751 228.257L127.962 288.007V154.509V0.0369453Z" />
                  <path fill="currentColor" d="M127.9609 312.1866L126.3859 314.1056V413.2976L127.9609 416.9026L223.2979 252.7956L127.9609 312.1866Z" />
                  <path fill="currentColor" d="M127.962 416.9023V312.1863L32.6751 252.7953L127.962 416.9023Z" />
                </svg>
              </div>
              <p className="text-sm font-medium text-blue-500">Sepolia Balance</p>
            </div>
            <p className="mt-4 text-2xl font-bold">{fmt(ethBalance, 18, 4)}</p>
            <p className="text-sm text-muted">SepoliaETH</p>
          </div>

          <div className="rounded-lg border border-line p-5">
            <div className="flex items-center">
              <div className="mr-2 flex h-8 w-8 items-center justify-center rounded-full bg-purple-100">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-purple-500">
                  <path d="M2 6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6z" />
                  <path d="M16 14h4M18 12v4M2 10h20" />
                </svg>
              </div>
              <p className="text-sm font-medium text-purple-500">LeapETF Balance</p>
            </div>
            <p className="mt-4 text-2xl font-bold">{fmt(etfBalance, ETF_DECIMALS)}</p>
            <p className="text-sm text-muted">LETF</p>
          </div>

          <div className="rounded-lg border border-line p-5">
            <div className="flex items-center">
              <div className="mr-2 flex h-8 w-8 items-center justify-center rounded-full bg-green-100">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-green-500">
                  <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                </svg>
              </div>
              <p className="text-sm font-medium text-green-500">ETF Allocation</p>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {TOKENS.map((t) => (
                <div key={t.key} className="flex items-center">
                  <span className="mr-2 h-2.5 w-2.5 rounded-full" style={{ background: t.color }} />
                  <span className="text-sm">
                    {t.key} {t.perShare}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-6 overflow-hidden rounded-lg border border-line">
          <div className="border-b border-line px-6 py-3.5 text-lg">Your Assets</div>
          {rows.map((r) => (
            <div key={r.key} className="flex items-center border-b border-line px-6 py-3.5 last:border-b-0">
              {r.key in IMG ? (
                <img src={IMG[r.key as keyof typeof IMG]} alt={r.key} width={36} height={36} />
              ) : (
                <div className="h-9 w-9 rounded-full bg-slate-100" />
              )}
              <div className="flex flex-col pl-6">
                <p className="font-medium">{r.key}</p>
                <p className="text-sm text-muted">{r.name}</p>
              </div>
              <div className="ml-auto w-44 truncate text-right font-medium">{r.amount}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}