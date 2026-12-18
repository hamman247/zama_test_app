# CipherYield — Confidential Yield on Zama

A static, no-backend frontend that shows how a yield aggregator can integrate **Zama Confidential Vaults** into its own dApp. Users connect a standard browser wallet (MetaMask, Rabby, or any EIP-1193 wallet), deposit USDC into curated confidential vaults on Ethereum Sepolia, withdraw confidentially, and move funds between vaults without ever unshielding to a public balance.

Built with raw HTML, CSS, and JavaScript. No framework, no server, no API keys.

## Run it

```bash
cd zama_test
python3 -m http.server 4173 --bind 127.0.0.1
# open http://127.0.0.1:4173
```

Any static file server works. Because the app loads `app.js` as an ES module, open it over `http://` rather than `file://`.

### Requirements for live mode

- A browser wallet that injects `window.ethereum` (MetaMask, Rabby, etc.).
- The wallet on **Ethereum Sepolia** (chain ID `11155111`). The app offers to switch/add the network.
- Sepolia ETH for gas. Test USDC can be minted from the in-app **Faucet** (`mint(address,uint256)` on the mock USDC token).
- The first browser encryption takes roughly **20 seconds** (single-threaded FHE WASM). Later encryptions are faster.

No API key is needed: the app uses the public Sepolia RPC (`https://ethereum-sepolia-rpc.publicnode.com`) and Zama's testnet relayer (`https://relayer.testnet.zama.org`) through the SDK's `web({ offloadEncrypt: false })` transport.

## Demo mode

Click **Demo** in the top bar or **Watch demo** in the hero to enter a fully simulated wallet with:

- 12,500 public USDC, 4,200 confidential cUSDC, 3,800 Steakhouse High Yield shares.
- One finalized deposit ready to claim and one pending vault-to-vault move.
- Simulated batch lifecycle actions (dispatch, settle, claim, cancel, continue move) so every flow can be clicked through without a wallet or transactions.
- A mock faucet that adds 1,000 USDC.

**Watch demo** (and **Guided tour** in the demo banner) starts a 10-step click-through spotlight tour that explains the wallet, network, encrypted portfolio, vault cards, a confidential deposit modal, private vault-to-vault moves, and the batch lifecycle. Demo state is stored in `localStorage` and can be reset from the demo banner.

## What is implemented

### Wallet & network

- EIP-1193 wallet connection, account/chain change listeners, disconnect, and automatic Sepolia network switching/adding.
- Graceful no-wallet modal with an option to try demo mode.
- SDK contexts are recreated on account or chain change; the live SDK uses `indexedDBStorage` for transport keys/permits so decryptions can be reused across reloads.

### Portfolio

- Public USDC balance read from the mock USDC ERC-20.
- Confidential cUSDC and all four vault share balances decrypted together in one batch via `Token.batchBalancesOf` — one wallet permit prompt, and all balances are fetched together so the set of assets you hold is not revealed by which token you decrypt.
- No fabricated APY numbers. The UI shows live TVL (`totalAssets`), share price (`convertToAssets(1e18)`), open batch IDs, and dispatch countdowns read from Sepolia.

### Deposit

- Deposit from **public USDC**: shields through the cUSDC wrapper (`wrappedToken.shield`) first, then deposits into the vault group. The UI warns that shielding reveals the amount publicly.
- Deposit from **existing cUSDC**: fully encrypted end-to-end.
- All deposits go through the four-vault router group (`vaults.deposit(GROUP, { vaultId, amount })`), so every vault receives an encrypted leg and observers cannot tell which vault was chosen.
- Every returned batch leg (including zero legs) is persisted locally.

### Withdraw

- Confidential redemption through the four-vault group (`vaults.redeem(GROUP, { vaultId, amount })`). Proceeds arrive as encrypted **cUSDC**, never public USDC.
- The first redemption from the group may require up to four ERC-7984 operator approvals (one per vault share token) before the router transaction; the UI warns about this.
- Unshield is a separate explicit flow (`wrappedToken.unshield`) with the two-phase unwrap/finalize handled by the SDK, including resuming an interrupted unshield (`getPendingUnshield` / `resumeUnshield`).

### Private vault-to-vault move

1. Redeem shares from the source vault into the confidential batch (no unshield).
2. After settlement, claim the proceeds as cUSDC.
3. Continue the move from **Pending moves** (or Activity) to deposit that cUSDC into the destination vault.

Nothing becomes public at any point in the move.

### Batch activity & lifecycle

- Per-account history in `localStorage` (no backend). Each record stores all encrypted legs, the chosen leg, transaction hashes, and the last observed batch state.
- Batch states are refreshed on load, on manual refresh, every 45 seconds, and after actions: **Queued** → **Processing** → **Ready to claim** → **Completed**, plus **Did not go through** / canceled.
- Manual fallback actions when the SDK reports them in `batch.actions`:
  - **Cancel** / **Cancel deposit** / **Cancel withdrawal**: quits **every** leg of the join (`vaults.quit` per leg), not just the chosen one, so cancellation does not reveal which vault was chosen.
  - **Dispatch** (`vaults.dispatch`) once the minimum batch age has passed.
  - **Settle batch** (`vaults.finalize`); past `cancelsAt` this cancels the batch instead, and the button is relabeled **Cancel and get it back**.
  - **Claim** (`vaults.claim`) when finalized; claiming again is safe if a keeper already paid out.
- **Get it back** on canceled batches via `quit` across all legs.
- Explorer links for every transaction hash.

## Privacy notes reflected in the UI

- Deposit/withdraw amounts and chosen vault are encrypted in the browser and submitted to all vaults in the group.
- Canceling quits every leg of the join.
- Portfolio decryption requests all confidential balances in a single batch.
- Shielding and unshielding are public boundary operations; the UI clearly warns before each.
- Moving between vaults never unshields.
- Batch history is local to the browser and per wallet address; clearing site data loses the local history (the on-chain batches still exist, but this demo does not index past events).

## Contracts & addresses (Ethereum Sepolia)

| Contract | Address |
| --- | --- |
| Mock USDC | `0x9b5Cd13b8eFbB58Dc25A05CF411D8056058aDFfF` |
| Confidential cUSDC (ERC-7984 wrapper) | `0x7c5BF43B851c1dff1a4feE8dB225b87f2C223639` |
| Vault router | `0xD5BBFF95F3401aeC3B111664F6b72EdAe73814e8` |
| Wrapper registry | `0x2f0750Bbb0A246059d80e94c454586a7F27a128e` |

### Vault group (`cipheryield-usdc`)

| Vault | Vault / cShare | Deposit batcher | Redeem batcher |
| --- | --- | --- | --- |
| Steakhouse High Yield USDC | `0x8c309e5F28CA7fAdE124ac2436F8d476bd6C6f74` / `0x9A4Ae4951A756B4742ba3a330911af6c1502eA70` | `0x5964855395836727Cf62E32d534B54Ccd855eB03` | `0xd06F2a95A810F25745f9dCC1EBb8755877A81726` |
| Steakhouse Confidential Prime USDC | `0x3DEcCf4D7C98B573faBA29f695CA06f568E2801f` / `0x3f07Ef5A0C1E633DDfDC59b96218f8ED5b1d6f71` | `0xF66Fc55060DF981449Fa746e8F58bD003370bE28` | `0x9f3cF93246cBf333C6BE65fb7277724eC0c38543` |
| RockawayX RWA Strategy | `0x94D71dfaD007C2F5e9E9340ae72703222489c430` / `0x53565fCE8b9D81CC4000f635aF97f394F0209fCF` | `0x7e07bBa1BC4BD2558D28aE58201652E1c75B8f29` | `0x6319017ee3b68139C1F4DaE4AE789348C5D74fA1` |
| RockawayX USDC Yield | `0x22ecd6Ff385BAA1728ac8F43B4C4bdaEF3B6D2A7` / `0xA88CF3eE286CEAbE600BEc431BbF2Bf4007d78a0` | `0x6d05867023B804760616728F7C761BD5F9ad9545` | `0x63aC66266e435BB859D932080dc00FFE6e4DDE8e` |

Batch minimum age is read from the batcher (`minBatchAge`, ~3,480 seconds / 58 minutes on Sepolia at the time of writing). Keepers normally dispatch, settle, and claim; the manual buttons are permissionless fallbacks.

## Project layout

```
index.html                 Static markup, SVG icon sprite, views, modal/toast/tour roots
styles.css                 Dark responsive theme, components, tour spotlight, reduced-motion support
app.js                     Vanilla ES module app logic (wallet, SDK, flows, demo, tour)
vendor/zama-bundle.js      Minified browser ESM bundle of @zama-fhe/sdk + viem helpers
src/zama-entry.js          Entry file used to build the vendor bundle
src/node-url-stub.js       Browser stub for node:url used by the SDK bundle
package.json               Optional dev tooling for serving/rebuilding the vendor bundle
```

## Rebuilding the vendor bundle (optional)

The shipped app does not need a build step — `vendor/zama-bundle.js` is already committed. To rebuild it after updating the SDK or changing `src/zama-entry.js`:

```bash
npm install
npm run build:vendor
```

This bundles `@zama-fhe/sdk@3.9.2`, `viem`, and the helpers listed in `src/zama-entry.js` into `vendor/zama-bundle.js` with esbuild. The app remains raw HTML/CSS/JS at runtime.

## Notes & limitations

- Testnet only (Sepolia). Vaults, wrappers, and mock USDC are real Sepolia contracts; balances have no real value.
- The app intentionally has no backend. Batch history is stored in the browser, so a new browser/device will not show old local records.
- `web({ offloadEncrypt: false })` runs encryption on the main thread to avoid cross-origin isolation requirements for a dedicated worker; the UI shows progress and the first encryption can take ~20 seconds.
- No APY or yield figures are invented; only on-chain TVL and share price are displayed.
- The live flows require a browser wallet and Sepolia ETH; demo mode exercises the same UI and state transitions without transactions.
- Reference documentation: https://docs.zama.org/protocol
