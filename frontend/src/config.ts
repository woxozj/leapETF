// 全局配置：链、RPC、合约地址、代币元数据
export const CHAIN_ID = 11155111 // Sepolia
export const SEPOLIA_RPC_URL = 'https://ethereum-sepolia-rpc.publicnode.com'
export const EXPLORER_URL = 'https://sepolia.etherscan.io'

export const ADDR = {
  LBTC: '0x68c05d239c0626A073eA9d6c5E6339c221f1f13E',
  LETH: '0xBa11006F3A725d4e3a59cdAcbB62966d92100723',
  LINK: '0x37c8B412a7c69AB192F8da2938741D0B37B26b88',
  USDC: '0x776E300c1f099e02E79ef9A08f46d82b136A9d87',
  // 合约
  ETF: '0xeBeB4704Af0F5513E25167fe728b7a2E6c0b912C', // ETFTrading（LETF）
  QUOTER: '0x5d1AE70C8898C767C621eB53AbB79318C139e938', // ETFQuoter
  MINING: '0x23a8BaaB2993A4F742eB62BC7DFeC5E3BEf371D6', // ETFMining
  LRWD: '0xF8Ae7b483A6535D4cA3b1dECAf96F6912689Fb94', // 挖矿奖励代币
  FAUCET: '0xEb5AE2C66F2002D34a2D3076846bd0890200FA48', // TokenFaucet
} as const

export type TokenKey = 'LBTC' | 'LETH' | 'LINK' | 'USDC'

export const TOKENS: {
  key: TokenKey
  name: string
  symbol: string
  decimals: number
  color: string
  perShare: string // 1 份 ETF 对应的初始代币数量（展示用）
}[] = [
  { key: 'LBTC', name: 'Leap Bitcoin', symbol: 'LBTC', decimals: 8, color: '#f7931a', perShare: '0.000477' },
  { key: 'LETH', name: 'Leap Ethereum', symbol: 'LETH', decimals: 18, color: '#8b9df7', perShare: '0.015' },
  { key: 'LINK', name: 'Chainlink', symbol: 'LINK', decimals: 18, color: '#2a5ada', perShare: '1.43' },
  { key: 'USDC', name: 'USD Coin', symbol: 'USDC', decimals: 6, color: '#2775ca', perShare: '10' },
]

export const ETF_DECIMALS = 18
export const ETF_NAME = 'Leap ETF'
export const ETF_SYMBOL = 'LETF'
export const LRWD_DECIMALS = 18

export function tokenInfo(key: TokenKey) {
  return TOKENS.find((t) => t.key === key)!
}
