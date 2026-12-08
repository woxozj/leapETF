import { useCallback, useEffect, useState } from 'react'
import type { Address } from 'viem'
import { ADDR, ETF_DECIMALS, LRWD_DECIMALS } from '../config'
import { erc20Abi, etfMiningAbi } from '../abi'
import { publicClient, useWallet } from '../lib/wallet'
import { fmt, parseAmount } from '../lib/format'
import { useToast, errText } from '../lib/toast'
import { StatusBar } from '../components/ui'
import { ConnectGate, WrongNetworkBanner } from '../components/ConnectGate'

interface Status {
  kind: 'idle' | 'info' | 'success' | 'error'
  text: string
  hash?: string
}

export function StakePage() {
  const { account, wrongNetwork, sendTx, refreshKey } = useWallet()
  const { push } = useToast()
  const [etfBalance, setEtfBalance] = useState<bigint>()
  const [staked, setStaked] = useState<bigint>()
  const [claimable, setClaimable] = useState<bigint>()
  const [stakeInput, setStakeInput] = useState('')
  const [unstakeInput, setUnstakeInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<Status>({ kind: 'idle', text: '' })

  const load = useCallback(async () => {
    if (!account) return
    const [etf, st, cl] = await Promise.all([
      publicClient.readContract({ address: ADDR.ETF, abi: erc20Abi, functionName: 'balanceOf', args: [account] }),
      publicClient
        .readContract({ address: ADDR.MINING, abi: etfMiningAbi, functionName: 'stakedBalances', args: [account] })
        .catch(() => 0n),
      publicClient
        .readContract({ address: ADDR.MINING, abi: etfMiningAbi, functionName: 'getClaimableReward', args: [account] })
        .catch(() => 0n),
    ])
    setEtfBalance(etf)
    setStaked(st)
    setClaimable(cl)
  }, [account])

  useEffect(() => {
    load().catch(console.error)
  }, [load, refreshKey])

  const stakeAmt = parseAmount(stakeInput, ETF_DECIMALS)
  const unstakeAmt = parseAmount(unstakeInput, ETF_DECIMALS)
  const stakeTooMuch = stakeAmt !== undefined && etfBalance !== undefined && stakeAmt > etfBalance
  const unstakeTooMuch = unstakeAmt !== undefined && staked !== undefined && unstakeAmt > staked

  const doStake = async () => {
    if (!account || !stakeAmt) return
    try {
      setBusy(true)
      setStatus({ kind: 'info', text: '检查 LETF 授权…' })
      const allowance = (await publicClient.readContract({
        address: ADDR.ETF,
        abi: erc20Abi,
        functionName: 'allowance',
        args: [account, ADDR.MINING],
      })) as bigint
      if (allowance < stakeAmt) {
        setStatus({ kind: 'info', text: '授权 LETF…（请在钱包中确认）' })
        await sendTx({ address: ADDR.ETF as Address, abi: erc20Abi, functionName: 'approve', args: [ADDR.MINING, stakeAmt] })
      }
      setStatus({ kind: 'info', text: '质押中，等待确认…' })
      const hash = await sendTx({ address: ADDR.MINING as Address, abi: etfMiningAbi, functionName: 'stake', args: [stakeAmt] })
      setStatus({ kind: 'success', text: '质押成功', hash })
      push('success', '质押成功')
      setStakeInput('')
      await load()
    } catch (e) {
      setStatus({ kind: 'error', text: '质押失败：' + errText(e) })
    } finally {
      setBusy(false)
    }
  }

  const doUnstake = async () => {
    if (!unstakeAmt) return
    try {
      setBusy(true)
      setStatus({ kind: 'info', text: '解押中，等待确认…' })
      const hash = await sendTx({ address: ADDR.MINING as Address, abi: etfMiningAbi, functionName: 'unstake', args: [unstakeAmt] })
      setStatus({ kind: 'success', text: '解押成功', hash })
      push('success', '解押成功')
      setUnstakeInput('')
      await load()
    } catch (e) {
      setStatus({ kind: 'error', text: '解押失败：' + errText(e) })
    } finally {
      setBusy(false)
    }
  }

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
    return <ConnectGate title="Welcome to LeapETF" desc="Connect your wallet to start staking" />
  }

  return (
    <div className="flex justify-center px-4 py-8">
      <div className="w-full max-w-md space-y-4">
        <WrongNetworkBanner />

        <div className="rounded-lg border border-line p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-medium">质押 LETF</h3>
            <span className="text-xs text-muted">余额 {fmt(etfBalance, ETF_DECIMALS)}</span>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <input
              type="text"
              inputMode="decimal"
              placeholder="0.0"
              value={stakeInput}
              disabled={busy}
              onChange={(e) => setStakeInput(e.target.value)}
              className="h-11 min-w-0 flex-1 rounded-lg border border-line bg-blue-50 px-4 text-right text-lg placeholder:text-slate-400"
            />
            <button
              className="h-11 shrink-0 rounded-lg border border-line px-3 text-xs text-slate-600 hover:bg-slate-50"
              onClick={() => setStakeInput(fmt(etfBalance, ETF_DECIMALS, 18))}
            >
              全部
            </button>
          </div>
          {stakeTooMuch ? <p className="mt-2 text-xs text-rose-500">超过 LETF 余额</p> : null}
          <button
            disabled={!stakeAmt || busy || wrongNetwork || stakeTooMuch}
            onClick={doStake}
            className="mt-4 h-11 w-full rounded-lg bg-blue-500 text-white transition hover:bg-blue-600 disabled:opacity-50"
          >
            {busy ? '处理中…' : '质押'}
          </button>
        </div>

        <div className="rounded-lg border border-line p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-medium">解押 LETF</h3>
            <span className="text-xs text-muted">已质押 {fmt(staked, ETF_DECIMALS)}</span>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <input
              type="text"
              inputMode="decimal"
              placeholder="0.0"
              value={unstakeInput}
              disabled={busy}
              onChange={(e) => setUnstakeInput(e.target.value)}
              className="h-11 min-w-0 flex-1 rounded-lg border border-line bg-blue-50 px-4 text-right text-lg placeholder:text-slate-400"
            />
            <button
              className="h-11 shrink-0 rounded-lg border border-line px-3 text-xs text-slate-600 hover:bg-slate-50"
              onClick={() => setUnstakeInput(fmt(staked, ETF_DECIMALS, 18))}
            >
              全部
            </button>
          </div>
          {unstakeTooMuch ? <p className="mt-2 text-xs text-rose-500">超过质押数量</p> : null}
          <button
            disabled={!unstakeAmt || busy || wrongNetwork || unstakeTooMuch}
            onClick={doUnstake}
            className="mt-4 h-11 w-full rounded-lg border border-line bg-white text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            解押
          </button>
        </div>

        <div className="rounded-lg border border-line p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-medium">领取奖励</h3>
            <span className="text-xs text-muted">
              待领取 <span className="font-semibold text-blue-500">{fmt(claimable, LRWD_DECIMALS)}</span> LRWD
            </span>
          </div>
          <button
            disabled={!claimable || claimable === 0n || busy || wrongNetwork}
            onClick={doClaim}
            className="mt-4 h-11 w-full rounded-lg bg-blue-500 text-white transition hover:bg-blue-600 disabled:opacity-50"
          >
            {busy ? '处理中…' : '领取'}
          </button>
        </div>

        <StatusBar kind={status.kind} text={status.text} hash={status.hash} />
      </div>
    </div>
  )
}
