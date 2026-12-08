// 合约 ABI（viem parseAbi 人类可读格式）
import { parseAbi } from 'viem'

export const erc20Abi = parseAbi([
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function decimals() view returns (uint8)',
  'function totalSupply() view returns (uint256)',
  'function balanceOf(address owner) view returns (uint256)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
])

export const etfQuoterAbi = parseAbi([
  'function quoteInvestWithToken(address etf, address srcToken, uint256 mintAmount) view returns (uint256 srcAmount, bytes[] swapPaths)',
  'function quoteRedeemToToken(address etf, address dstToken, uint256 burnAmount) view returns (uint256 dstAmount, bytes[] swapPaths)',
])

export const etfTradingAbi = parseAbi([
  'function investWithToken(address srcToken, address to, uint256 mintAmount, uint256 maxSrcTokenAmount, bytes[] swapPaths)',
  'function redeemToToken(address dstToken, address to, uint256 burnAmount, uint256 minDstTokenAmount, bytes[] swapPaths)',
  'function getTokens() view returns (address[])',
  'function getInvestTokenAmounts(uint256 mintAmount) view returns (uint256[])',
  'function getRedeemTokenAmounts(uint256 burnAmount) view returns (uint256[])',
  'function getMinMintAmount() view returns (uint256)',
  'function swapRouter() view returns (address)',
])

export const etfMiningAbi = parseAbi([
  'function stake(uint256 amount)',
  'function unstake(uint256 amount)',
  'function claimReward()',
  'function getClaimableReward(address supplier) view returns (uint256)',
  'function stakedBalances(address supplier) view returns (uint256)',
  'function totalStaked() view returns (uint256)',
  'function miningSpeedPerSecond() view returns (uint256)',
  'function miningToken() view returns (address)',
  'function etfAddress() view returns (address)',
])

export const tokenFaucetAbi = parseAbi([
  'function requestTokens(address tokenAddress)',
  'function requestAllTokens()',
  'function getTokenAmount(address tokenAddress) view returns (uint256)',
  'function getCooldownRemaining(address user, address tokenAddress) view returns (uint256)',
  'function cooldownPeriod() view returns (uint256)',
])
