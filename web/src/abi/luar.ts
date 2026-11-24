// ABI kontrak pihak lain yang dipakai web. Hanya fungsi yang benar-benar dipakai.
// Sumber nama dan bentuk fungsi:
// - Aave V4 Spoke & Hub: repo resmi github.com/aave/aave-v4, commit 4885a7a
//   (src/spoke/interfaces/ISpoke.sol, src/hub/interfaces/IHub.sol, IHubBase.sol).
// - USDC: standar ERC-20.
// - Coinbase Smart Wallet: github.com/coinbase/smart-wallet (CoinbaseSmartWallet.sol). Hanya untuk wallet
//   simulasi di fork lokal.
import { parseAbi } from 'viem'

export const erc20Abi = parseAbi([
  'function balanceOf(address account) view returns (uint256)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
])

export const spokeAbi = parseAbi([
  'function supply(uint256 reserveId, uint256 amount, address onBehalfOf) returns (uint256, uint256)',
  'function withdraw(uint256 reserveId, uint256 amount, address onBehalfOf) returns (uint256, uint256)',
  'function getUserSuppliedAssets(uint256 reserveId, address user) view returns (uint256)',
  'struct Reserve { address underlying; address hub; uint16 assetId; uint8 decimals; uint24 collateralRisk; uint8 flags; uint32 dynamicConfigKey; }',
  'function getReserve(uint256 reserveId) view returns (Reserve)',
  'error ReservePaused()',
  'error ReserveFrozen()',
  'error ReserveNotListed()',
  'error Unauthorized()',
  'error HealthFactorBelowThreshold()',
  'error InvalidAddress()',
])

export const hubAbi = parseAbi([
  'function getAssetLiquidity(uint256 assetId) view returns (uint256)',
  'function getSpokeAddedAssets(uint256 assetId, address spoke) view returns (uint256)',
  'struct SpokeConfig { uint40 addCap; uint40 drawCap; uint24 riskPremiumThreshold; bool active; bool halted; }',
  'function getSpokeConfig(uint256 assetId, address spoke) view returns (SpokeConfig)',
  'error InsufficientLiquidity(uint256 liquidity)',
  'error AddCapExceeded(uint256 addCap)',
  'error SpokeNotActive()',
  'error SpokeHalted()',
  'error InvalidAmount()',
])

export const smartWalletAbi = parseAbi([
  'struct Call { address target; uint256 value; bytes data; }',
  'function executeBatch(Call[] calls) payable',
  'function execute(address target, uint256 value, bytes data) payable',
])
