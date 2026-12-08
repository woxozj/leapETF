import { useCallback, useEffect, useRef, useState } from 'react'
import type { Address, Hex } from 'viem'
import { ADDR, ETF_DECIMALS, type TokenKey } from '../config'
import { IMG } from '../assets'
import { erc20Abi, etfQuoterAbi, etfTradingAbi } from '../abi'
import { publicClient, useWallet } from '../lib/wallet'
import { fmt, parseAmount, bigintPct } from '../lib/format'
import { useToast, errText } from '../lib/toast'
import { StatusBar } from '../components/ui'
import { TokenSelect } from '../components/TokenSelect'
import { ConnectGate, WrongNetworkBanner } from '../components/ConnectGate'

const DECIMALS: Record<TokenKey, number> = { LBTC: 8, LETH: 18, LINK: 18, USDC: 6 }

interface Quote {
  amount: bigint
  paths: readonly Hex[]
}

interface Status {
  kind: 'idle' | 'info' | 'success' | 'error'
  text: string
  hash?: string
}

export function TradePage() {
  const { account, wrongNetwork, sendTx, refreshKey } = useWallet()
  const { push } = useToast()

  const [mode, setMode] = useState<'invest' | 'redeem'>('invest')
  const [src, setSrc] = useState<TokenKey>('LBTC')
  const [dst, setDst] = useState<TokenKey>('USDC')
  const [investInput, setInvestInput] = useState('')
  const [redeemInput, setRedeemInput] = useState('')
  const [investQuote, setInvestQuote] = useState<Quote | null>(null)
  const [redeemQuote, setRedeemQuote] = useState<Quote | null>(null)
  const [quoteLoading, setQuoteLoading] = useState(false)
  const [quoteError, setQuoteError] = useState('')
  const [balances, setBalances] = useState<Partial<Record<TokenKey, bigint>>>({})
  const [etfBalance, setEtfBalance] = useState<bigint>()
  const [status, setStatus] = useState<Status>({ kind: 'idle', text: '' })
  const [busy, setBusy] = useState(false)
  const quoteTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const loadBalances = useCallback(async () => {
    if (!account) return
    const [lbtc, leth, link, usdc, etf] = await Promise.all([
      publicClient.readContract({ address: ADDR.LBTC, abi: erc20Abi, functionName: 'balanceOf', args: [account] }),
      publicClient.readContract({ address: ADDR.LETH, abi: erc20Abi, functionName: 'balanceOf', args: [account] }),
      publicClient.readContract({ address: ADDR.LINK, abi: erc20Abi, functionName: 'balanceOf', args: [account] }),
      publicClient.readContract({ address: ADDR.USDC, abi: erc20Abi, functionName: 'balanceOf', args: [account] }),
      publicClient.readContract({ address: ADDR.ETF, abi: erc20Abi, functionName: 'balanceOf', args: [account] }),
    ])
    setBalances({ LBTC: lbtc, LETH: leth, LINK: link, USDC: usdc })
    setEtfBalance(etf)
  }, [account])

  useEffect(() => {
    loadBalances().catch(console.error)
  }, [loadBalances, refreshKey])

  useEffect(() => {
    if (mode !== 'invest') return
    const amt = parseAmount(investInput, ETF_DECIMALS)
    if (quoteTimer.current) clearTimeout(quoteTimer.current)
    if (!amt) {
      setInvestQuote(null)
      setQuoteError('')
      return
    }
    setQuoteLoading(true)
    setQuoteError('')
    quoteTimer.current = setTimeout(async () => {
      try {
        const [srcAmount, paths] = (await publicClient.readContract({
          address: ADDR.QUOTER,
          abi: etfQuoterAbi,
          functionName: 'quoteInvestWithToken',
          args: [ADDR.ETF, ADDR[src], amt],
        })) as readonly [bigint, readonly Hex[]]
        setInvestQuote({ amount: srcAmount, paths })
      } catch {
        setInvestQuote(null)
        setQuoteError('暂无可用报价')
      } finally {
        setQuoteLoading(false)
      }
    }, 350)
    return () => {
      if (quoteTimer.current) clearTimeout(quoteTimer.current)
    }
  }, [investInput, src, mode])

  useEffect(() => {
    if (mode !== 'redeem') return
    const amt = parseAmount(redeemInput, ETF_DECIMALS)
    if (quoteTimer.current) clearTimeout(quoteTimer.current)
    if (!amt) {
      setRedeemQuote(null)
      setQuoteError('')
      return
    }
    setQuoteLoading(true)
    setQuoteError('')
    quoteTimer.current = setTimeout(async () => {
      try {
        const [dstAmount, paths] = (await publicClient.readContract({
          address: ADDR.QUOTER,
          abi: etfQuoterAbi,
          functionName: 'quoteRedeemToToken',
          args: [ADDR.ETF, ADDR[dst], amt],
        })) as readonly [bigint, readonly Hex[]]
        setRedeemQuote({ amount: dstAmount, paths })
      } catch {
        setRedeemQuote(null)
        setQuoteError('暂无可用报价')
      } finally {
        setQuoteLoading(false)
      }
    }, 350)
    return () => {
      if (quoteTimer.current) clearTimeout(quoteTimer.current)
    }
  }, [redeemInput, dst, mode])

  const investAmt = parseAmount(investInput, ETF_DECIMALS)
  const redeemAmt = parseAmount(redeemInput, ETF_DECIMALS)
  const srcBalance = balances[src] ?? 0n
  const investInsufficient = investQuote !== null && srcBalance < investQuote.amount
  const redeemTooMuch = redeemAmt !== undefined && etfBalance !== undefined && redeemAmt > etfBalance

  const doInvest = async () => {
    if (!account || !investAmt || !investQuote) return
    const maxSrc = bigintPct(investQuote.amount, 105)
    try {
      setBusy(true)
      setStatus({ kind: 'info', text: '检查代币授权…' })
      const allowance = (await publicClient.readContract({
        address: ADDR[src],
        abi: erc20Abi,
        functionName: 'allowance',
        args: [account, ADDR.ETF],
      })) as bigint
      if (allowance < maxSrc) {
        setStatus({ kind: 'info', text: `授权 ${src}…（请在钱包中确认）` })
        await sendTx({ address: ADDR[src] as Address, abi: erc20Abi, functionName: 'approve', args: [ADDR.ETF, maxSrc] })
      }
      setStatus({ kind: 'info', text: '投资中，等待交易确认…' })
      const hash = await sendTx({
        address: ADDR.ETF as Address,
        abi: etfTradingAbi,
        functionName: 'investWithToken',
        args: [ADDR[src], account, investAmt, maxSrc, investQuote.paths],
      })
      setStatus({ kind: 'success', text: '投资成功', hash })
      push('success', '投资成功')
      setInvestInput('')
      setInvestQuote(null)
      await loadBalances()
    } catch (e) {
      setStatus({ kind: 'error', text: '投资失败：' + errText(e) })
    } finally {
      setBusy(false)
    }
  }

  const doRedeem = async () => {
    if (!account || !redeemAmt || !redeemQuote) return
    const minOut = bigintPct(redeemQuote.amount, 97)
    try {
      setBusy(true)
      setStatus({ kind: 'info', text: '检查 LETF 授权…' })
      const allowance = (await publicClient.readContract({
        address: ADDR.ETF,
        abi: erc20Abi,
        functionName: 'allowance',
        args: [account, ADDR.ETF],
      })) as bigint
      if (allowance < redeemAmt) {
        setStatus({ kind: 'info', text: '授权 LETF…（请在钱包中确认）' })
        await sendTx({ address: ADDR.ETF as Address, abi: erc20Abi, functionName: 'approve', args: [ADDR.ETF, redeemAmt] })
      }
      setStatus({ kind: 'info', text: '赎回中，等待交易确认…' })
      const hash = await sendTx({
        address: ADDR.ETF as Address,
        abi: etfTradingAbi,
        functionName: 'redeemToToken',
        args: [ADDR[dst], account, redeemAmt, minOut, redeemQuote.paths],
      })
      setStatus({ kind: 'success', text: '赎回成功', hash })
      push('success', '赎回成功')
      setRedeemInput('')
      setRedeemQuote(null)
      await loadBalances()
    } catch (e) {
      setStatus({ kind: 'error', text: '赎回失败：' + errText(e) })
    } finally {
      setBusy(false)
    }
  }

  if (!account) {
    return (
      <ConnectGate title="Welcome to LeapETF" desc="Connect your wallet to start trading" />
    )
  }

  const rateOf = (q: Quote | null, amt: bigint | undefined, dec: number) =>
    q && amt ? fmt((q.amount * 10n ** BigInt(dec)) / amt, dec, 6) : '—'
  const rate = rateOf(investQuote ?? redeemQuote, investQuote ? investAmt : redeemAmt, investQuote ? DECIMALS[src] : DECIMALS[dst])

  return (
    <div className="flex justify-center px-4 py-8">
      <div className="w-full max-w-md">
        <WrongNetworkBanner />
        <div className="flex h-12">
          <button
            className={
              'flex-1 rounded-lg text-base transition ' +
              (mode === 'invest' ? 'bg-blue-300/10 text-blue-500' : 'text-slate-600')
            }
            onClick={() => setMode('invest')}
          >
            Invest
          </button>
          <button
            className={
              'flex-1 rounded-lg text-base transition ' +
              (mode === 'redeem' ? 'bg-blue-300/10 text-blue-500' : 'text-slate-600')
            }
            onClick={() => setMode('redeem')}
          >
            Redeem
          </button>
        </div>

        {mode === 'invest' ? (
          <div>
            <div className="mt-5 flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <svg className="h-5 w-5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3v18h18M18 17V9M13 17V5M8 17v-3" />
                </svg>
                <span className="text-sm">Select Token</span>
              </div>
              <span className="text-xs text-muted">Balance: {fmt(balances[src], DECIMALS[src])}</span>
            </div>
            <div className="mt-3 relative">
              <TokenSelect value={src} onChange={setSrc} balances={balances} decimalsMap={DECIMALS} disabled={busy} />
            </div>

            <div className="mt-4 rounded-lg border border-line p-4">
              <div className="flex items-center gap-2">
                <svg className="h-4 w-4 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3l1.9 5.7 5.9 1.9-5.9 1.9L12 18.2 10.1 12.5 4.2 10.6l5.9-1.9L12 3z" />
                </svg>
                <span className="text-sm">ETF Received</span>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <img src={IMG.ETF} alt="ETF" width={36} height={36} />
                <span className="text-sm font-medium">ETF</span>
                <span className="ml-auto text-right text-xs text-muted">输入要铸造的数量</span>
              </div>
              <div className="mt-3">
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="0.0"
                  value={investInput}
                  disabled={busy}
                  onChange={(e) => setInvestInput(e.target.value)}
                  className="h-11 w-full rounded-lg border border-line bg-blue-50 px-4 text-right text-xl placeholder:text-slate-400"
                />
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-line p-4">
              <div className="text-sm">Amount to Invest</div>
              <div className="mt-3 flex items-center gap-3">
                <img src={IMG[src]} alt={src} width={36} height={36} />
                <span className="text-sm font-medium">{src}</span>
                <span className="ml-auto min-w-0 truncate text-right text-lg font-medium">
                  {quoteLoading ? '报价中…' : investQuote ? fmt(investQuote.amount, DECIMALS[src]) : '0.00'}
                </span>
              </div>
              <div className="mt-3 border-t border-line" />
              <div className="mt-2 flex items-center justify-between text-xs text-muted">
                <span>Exchange Rate:</span>
                <span className="truncate pl-4">1 ETF ≈ {rate} {src}</span>
              </div>
            </div>
            {investInsufficient ? <p className="mt-2 px-1 text-xs text-rose-500">余额不足</p> : null}
            {quoteError ? <p className="mt-2 px-1 text-xs text-rose-500">{quoteError}</p> : null}

            <button
              disabled={!investQuote || !investAmt || busy || wrongNetwork || investInsufficient}
              onClick={doInvest}
              className="mt-4 h-11 w-full rounded-lg bg-blue-500 text-white transition hover:bg-blue-600 disabled:opacity-50"
            >
              {busy ? '处理中…' : 'Invest Now'}
            </button>
          </div>
        ) : (
          <div>
            <div className="mt-5 flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <svg className="h-5 w-5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <rect width="18" height="14" x="3" y="5" rx="2" />
                  <path d="M21 12h-7M7 12h.01" />
                </svg>
                <span className="text-sm">Select Receive Token</span>
              </div>
              <span className="text-xs text-muted">ETF Balance: {fmt(etfBalance, ETF_DECIMALS)}</span>
            </div>
            <div className="mt-3 relative">
              <TokenSelect value={dst} onChange={setDst} balances={balances} decimalsMap={DECIMALS} disabled={busy} />
            </div>

            <div className="mt-4 rounded-lg border border-line p-4">
              <div className="flex items-center gap-2">
                <svg className="h-4 w-4 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.5 14.5A2.5 2.5 0 0011 17a2.5 2.5 0 002.5-2.5c0-1.38-2.5-5.5-2.5-5.5s-2.5 4.12-2.5 5.5z" />
                </svg>
                <span className="text-sm">ETF to Burn</span>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <img src={IMG.ETF} alt="ETF" width={36} height={36} />
                <span className="text-sm font-medium">ETF</span>
                <span className="ml-auto text-right text-xs text-muted">输入要赎回的数量</span>
              </div>
              <div className="mt-3">
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="0.0"
                  value={redeemInput}
                  disabled={busy}
                  onChange={(e) => setRedeemInput(e.target.value)}
                  className="h-11 w-full rounded-lg border border-line bg-blue-50 px-4 text-right text-xl placeholder:text-slate-400"
                />
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-line p-4">
              <div className="text-sm">Amount to Receive</div>
              <div className="mt-3 flex items-center gap-3">
                <img src={IMG[dst]} alt={dst} width={36} height={36} />
                <span className="text-sm font-medium">{dst}</span>
                <span className="ml-auto min-w-0 truncate text-right text-lg font-medium">
                  {quoteLoading ? '报价中…' : redeemQuote ? fmt(redeemQuote.amount, DECIMALS[dst]) : '0.00'}
                </span>
              </div>
              <div className="mt-3 border-t border-line" />
              <div className="mt-2 flex items-center justify-between text-xs text-muted">
                <span>Estimated Output:</span>
                <span className="truncate pl-4">1 ETF ≈ {rate} {dst}</span>
              </div>
            </div>
            {redeemTooMuch ? <p className="mt-2 px-1 text-xs text-rose-500">超过 LETF 余额</p> : null}
            {quoteError ? <p className="mt-2 px-1 text-xs text-rose-500">{quoteError}</p> : null}

            <button
              disabled={!redeemQuote || !redeemAmt || busy || wrongNetwork || redeemTooMuch}
              onClick={doRedeem}
              className="mt-4 h-11 w-full rounded-lg bg-blue-500 text-white transition hover:bg-blue-600 disabled:opacity-50"
            >
              {busy ? '处理中…' : 'Redeem Now'}
            </button>
          </div>
        )}

        <StatusBar kind={status.kind} text={status.text} hash={status.hash} />
      </div>
    </div>
  )
}
