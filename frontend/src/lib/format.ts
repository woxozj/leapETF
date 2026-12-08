import { formatUnits, parseUnits } from 'viem'

/** 格式化 bigint 数量为可读字符串（保留 maxFrac 位小数，去掉多余 0） */
export function fmt(
  value: bigint | undefined,
  decimals: number,
  maxFrac = 4,
): string {
  if (value === undefined || value === null) return '—'
  const s = formatUnits(value, decimals)
  const [int, frac] = s.split('.')
  if (!frac) return int
  const trimmed = frac.slice(0, maxFrac).replace(/0+$/, '')
  return trimmed ? `${int}.${trimmed}` : int
}

/** 将用户输入的字符串解析为 bigint（无效时返回 undefined） */
export function parseAmount(input: string, decimals: number): bigint | undefined {
  const t = (input ?? '').trim()
  if (!t) return undefined
  try {
    const v = parseUnits(t, decimals)
    return v > 0n ? v : undefined
  } catch {
    return undefined
  }
}

/** 计算两个 bigint 的百分比（用于滑点等） */
export function bigintPct(value: bigint, percent: number): bigint {
  return (value * BigInt(percent)) / 100n
}

export function shortAddr(a?: string): string {
  if (!a) return ''
  return `${a.slice(0, 6)}…${a.slice(-4)}`
}

/** 秒数转人类可读：2:00:30 */
export function secsToHuman(secs: bigint): string {
  const total = Number(secs)
  if (total <= 0) return '可领取'
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  if (h > 0) return `${h}时${m}分`
  if (m > 0) return `${m}分${s}秒`
  return `${s}秒`
}
