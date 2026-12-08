import { useCallback, useEffect, useState } from 'react'
import type { Address } from 'viem'
import { ADDR, TOKENS, type TokenKey } from '../config'
import { IMG } from '../assets'
import { erc20Abi, tokenFaucetAbi } from '../abi'
import { publicClient, useWallet } from '../lib/wallet'
import { fmt, secsToHuman } from '../lib/format'
import { useToast, errText } from '../lib/toast'
import { StatusBar } from '../components/ui'
import { ConnectGate, WrongNetworkBanner } from '../components/ConnectGate'

interface Row {
  key: TokenKey
  faucetBalance?: bigint
  claimAmount?: bigint
  cooldown?: bigint
}

interface Status {
  kind: 'idle' | 'info' | 'success' | 'error'
  text: string
  hash?: string
}

export function FaucetPage() {
  const { account, wrongNetwork, sendTx, refreshKey } = useWallet()
  const { push } = useToast()
  const [rows, setRows] = useState<Row[]>([])
  const [busy, setBusy] = useState<TokenKey | 'all' | null>(null)
  const [status, setStatus] = useState<Status>({ kind: 'idle', text: '' })

  const load = useCallback(async () => {
    if (!account) return
    const list = await Promise.all(
      TOKENS.map(async (t) => {
        const [faucetBalance, claimAmount, cooldown] = await Promise.all([
          publicClient.readContract({ address: ADDR[t.key], abi: erc20Abi, functionName: 'balanceOf', args: [ADDR.FAUCET] }),
          publicClient
            .readContract({ address: ADDR.FAUCET, abi: tokenFaucetAbi, functionName: 'getTokenAmount', args: [ADDR[t.key]] })
            .catch(() => undefined),
          publicClient
            .readContract({ address: ADDR.FAUCET, abi: tokenFaucetAbi, functionName: 'getCooldownRemaining', args: [account, ADDR[t.key]] })
            .catch(() => undefined),
        ])
        return { key: t.key, faucetBalance, claimAmount, cooldown }
      }),
    )
    setRows(list)
  }, [account])

  useEffect(() => {
    load().catch(console.error)
  }, [load, refreshKey])

  const claim = async (key: TokenKey | 'all') => {
    try {
      setBusy(key)
      if (key === 'all') {
        setStatus({ kind: 'info', text: '一键领取中…' })
        const hash = await sendTx({ address: ADDR.FAUCET as Address, abi: tokenFaucetAbi, functionName: 'requestAllTokens' })
        setStatus({ kind: 'success', text: '领取成功', hash })
        push('success', '代币已到账')
      } else {
        setStatus({ kind: 'info', text: `领取 ${key} 中…` })
        const hash = await sendTx({ address: ADDR.FAUCET as Address, abi: tokenFaucetAbi, functionName: 'requestTokens', args: [ADDR[key]] })
        setStatus({ kind: 'success', text: `${key} 领取成功`, hash })
        push('success', `${key} 已到账`)
      }
      await load()
    } catch (e) {
      setStatus({ kind: 'error', text: '领取失败：' + errText(e) })
    } finally {
      setBusy(null)
    }
  }

  if (!account) {
    return <ConnectGate title="Welcome to LeapETF" desc="Connect your wallet to get test tokens" />
  }

  return (
    <div className="flex justify-center px-4 py-8">
      <div className="w-full max-w-lg">
        <WrongNetworkBanner />
        <div className="mb-4">
          <button
            disabled={busy !== null || wrongNetwork}
            onClick={() => claim('all')}
            className="h-11 rounded-lg bg-blue-500 px-6 text-white transition hover:bg-blue-600 disabled:opacity-50"
          >
            {busy === 'all' ? '领取中…' : '一键领取'}
          </button>
        </div>

        <div className="overflow-hidden rounded-lg border border-line">
          {TOKENS.map((t) => {
            const row = rows.find((r) => r.key === t.key)
            const onCooldown = (row?.cooldown ?? 0n) > 0n
            return (
              <div key={t.key} className="flex items-center border-b border-line px-5 py-4 last:border-b-0">
                <img src={IMG[t.key]} alt={t.key} width={36} height={36} />
                <div className="flex flex-col pl-4">
                  <p className="text-sm font-medium">{t.key}</p>
                  <p className="text-xs text-muted">{t.name}</p>
                </div>
                <div className="ml-auto flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-[11px] text-muted">每次领取</p>
                    <p className="text-sm font-medium">
                      {fmt(row?.claimAmount, t.decimals)} {t.key}
                    </p>
                  </div>
                  {onCooldown ? (
                    <span className="w-20 text-right text-xs text-muted">{secsToHuman(row!.cooldown!)}</span>
                  ) : (
                    <button
                      disabled={busy !== null || wrongNetwork || (row?.faucetBalance ?? 0n) === 0n}
                      onClick={() => claim(t.key)}
                      className="h-9 w-20 rounded-lg bg-blue-500 text-xs text-white transition hover:bg-blue-600 disabled:opacity-50"
                    >
                      {busy === t.key ? '领取中…' : '领取'}
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        <StatusBar kind={status.kind} text={status.text} hash={status.hash} />
      </div>
    </div>
  )
}
