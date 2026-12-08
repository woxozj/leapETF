import ETFImg from './assets/img/ETF.svg'
import LBTCImg from './assets/img/LBTC.svg'
import LETHImg from './assets/img/LETH.svg'
import LINKImg from './assets/img/LINK.svg'
import USDCImg from './assets/img/USDC.svg'
import type { TokenKey } from './config'

export const IMG: Record<TokenKey | 'ETF', string> = {
  ETF: ETFImg,
  LBTC: LBTCImg,
  LETH: LETHImg,
  LINK: LINKImg,
  USDC: USDCImg,
}
