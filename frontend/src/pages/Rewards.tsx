import { useCallback, useEffect, useState } from 'react'
import type { Address } from 'viem'
import { ADDR, LRWD_DECIMALS } from '../config'
import { erc20Abi, etfMiningAbi } from '../abi'
import { publicClient, useWallet } from '../lib/wallet'
import { fmt } from '../lib/format'
import { useToast, errText } from '../lib/toast'
import { StatusBar } from '../components/ui'
import { ConnectGate, WrongNetworkBanner } from '../components/ConnectGate'

interface Status {
  kind: 'idle' | 'info' | 'success' | 'error'
  text: string
  hash?: string
}

export function RewardsPage() {
  const { account, wrongNetwork, sendTx, refreshKey } = useWallet()
  const { push } = useToast()
  const [claimable, setClaimable] = useState<bigint>()
  const [lrwBalance, setLrwBalance] = useState<bigint>()
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<Status>({ kind: 'idle', text: '' })

  const load = useCallback(async () => {
    if (!account) return
    const [cl, lrw] = await Promise.all([
      publicClient
        .readContract({ address: ADDR.MINING, abi: etfMiningAbi, functionName: 'getClaimableReward', args: [account] })
        .catch(() => 0n),
      publicClient
        .readContract({ address: ADDR.LRWD, abi: erc20Abi, functionName: 'balanceOf', args: [account] })
        .catch(() => 0n),
    ])
    setClaimable(cl)
    setLrwBalance(lrw)
  }, [account])

  useEffect(() => {
    load().catch(console.error)
  }, [load, refreshKey])

  const doClaim = async () => {
    try {
      setBusy(true)
      setStatus({ kind: 'info', text: '领取中，等待确认…' })
      const hash = await sendTx({ address: ADDR.MINING as Address, abi: etfMiningAbi, functionName: 'claimReward' })
      setStatus({ kind: 'success', text: '领取成功', hash })
      push('success', '奖励已领取')
      await load()
    } catch (e) {
      setStatus({ kind: 'error', text: '领取失败：' + errText(e) })
    } finally {
      setBusy(false)
    }
  }

  if (!account) {
    return <ConnectGate title="Welcome to LeapETF" desc="Connect your wallet to check rewards" />
  }

  return (
    <div className="flex justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <WrongNetworkBanner />
        <div className="rounded-lg border border-line p-8 text-center">
          <p className="text-sm text-muted">待领取</p>
          <p className="mt-2 text-4xl font-bold text-blue-500">{fmt(claimable, LRWD_DECIMALS, 4)}</p>
          <p className="mt-1 text-sm text-muted">LRWD</p>
          <button
            disabled={!claimable || claimable === 0n || busy || wrongNetwork}
            onClick={doClaim}
            className="mt-6 h-11 w-full rounded-lg bg-blue-500 text-white transition hover:bg-blue-600 disabled:opacity-50"
          >
            {busy ? '处理中…' : '领取奖励'}
          </button>
          <p className="mt-4 text-xs text-muted">LRWD 余额：{fmt(lrwBalance, LRWD_DECIMALS)}</p>
        </div>
        <StatusBar kind={status.kind} text={status.text} hash={status.hash} />
      </div>
    </div>
  )
}
