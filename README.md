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

Click **Demo** in the top bar or **Watch demo** in the hero to enter a simulated wallet with:

- 12,500 public USDC, 4,200 confidential cUSDC, 3,800 Steakhouse High Yield shares.
- One finalized deposit ready to claim and one pending vault-to-vault move.
- Simulated batch lifecycle actions (dispatch, settle, claim, cancel, continue move) so every flow can be clicked through without a wallet or transactions.
- A mock faucet that adds 1,000 USDC.

The **Playthrough** button appears only while demo mode is active (in the top bar, the hero, and the demo banner). It opens a step-by-step walkthrough of two scenarios that were actually executed on Ethereum Sepolia with wallet `0xb6F74a5F693087CbCA33d931C0D4d1d4FA1641b5`:

1. **Deposit → Withdraw:** 100 USDC into Steakhouse High Yield, then back to public USDC (17 transaction steps).
2. **Deposit → Move → Withdraw:** 150 USDC into Steakhouse Confidential Prime, privately moved to RockawayX RWA Strategy via cUSDC, then withdrawn (21 transaction steps).

Choose either scenario independently with the scenario tabs. Every transaction is its own step, including ERC-20 approvals and the four one-time `setOperator`/enable approvals for the hy, prime, rwa, and yield share tokens. Use **Back** and **Next** in the top panel, the highlighted section popup, or the compact dock to move through the run. Click any entry in the scenario timeline to jump directly to that step.

Each step highlights the matching part of the app the way the guided tour does: it opens the real deposit, withdraw, move, or unshield form with the recorded amount filled in, or shows the matching Activity batch card with its dispatch / settle / claim button, then frames that field or button with a spotlight and a descriptive popup. The popup also links to the real Etherscan transaction, and the top panel stays synchronized with the step counter, scenario ledger, and current transaction. The player stays closed until requested and can be closed again at any time.

**Watch demo** (and **Guided tour** in the demo banner) starts a 10-step click-through spotlight tour that explains the wallet, network, encrypted portfolio, vault cards, a confidential deposit modal, private vault-to-vault moves, and the batch lifecycle. Demo state is stored in `localStorage` and can be reset from the demo banner.

### Real Sepolia transactions linked by the playthrough

Explorer: `https://sepolia.etherscan.io/tx/<hash>`

| Scenario | Step | Transaction |
| --- | --- | --- |
| A | Faucet mint | [`0xdac3c23c…b572a3`](https://sepolia.etherscan.io/tx/0xdac3c23cc6de082a004408b07aa51065543fd25b55ed067372a945c748b572a3) |
| A | Approve USDC for shield | [`0xa3930c0a…8b0c7`](https://sepolia.etherscan.io/tx/0xa3930c0aa752c5653ab42c874a58c30493639c747fe39d4f0b3faec8d888b0c7) |
| A | Shield wrap → cUSDC | [`0xe3d09d89…3c797`](https://sepolia.etherscan.io/tx/0xe3d09d89a22c14a6350384b01980e9c6e55fca13bbff737c887bd81ccc53c797) |
| A | Deposit join (batch 2365) | [`0x81e703d1…cb035`](https://sepolia.etherscan.io/tx/0x81e703d192bc41be344ae63f75c63f87d93d89089ad83c9ec20cf1407f6cb035) |
| A | Deposit dispatch / finalize / claim | [`0xab65ef18…e2b08`](https://sepolia.etherscan.io/tx/0xab65ef18843e804bf63229530b25b023b0eb879af9300f543afa5bc36f8e2b08) · [`0x91f563e0…e9fcd`](https://sepolia.etherscan.io/tx/0x91f563e0ee13605d873e40cf334d4bb38cd73327dd9efef9a9be064ea6fe9fcd) · [`0x251977fc…cf3bd`](https://sepolia.etherscan.io/tx/0x251977fc7012cd4cc34f706b48b45b21ae2086907a778e3733c5b9490cccf3bd) |
| A | Enable hy share token (`setOperator`) | [`0xda7af0cc…079fab`](https://sepolia.etherscan.io/tx/0xda7af0ccd84ac2c8eca2ddd2c1d5c6bad169cac4219c2709ceb0414802079fab) |
| A | Enable prime share token (`setOperator`) | [`0xfd62a916…f9d72`](https://sepolia.etherscan.io/tx/0xfd62a9164bf222de1ba93cac72525cd9fbf9a1a36336c1031067ed9f9fef9d72) |
| A | Enable rwa share token (`setOperator`) | [`0x8a3169a8…b7ada2`](https://sepolia.etherscan.io/tx/0x8a3169a8480c313294e2efc660d7ab761986df9e5542abade169276115b7ada2) |
| A | Enable yield share token (`setOperator`) | [`0x17c2da0d…eb55c6`](https://sepolia.etherscan.io/tx/0x17c2da0da5ada99013424400b844802d1e0bc9d0166ccb23b7a50cf377eb55c6) |
| A | Redeem join (batch 2364) | [`0xda0649cb…c308c`](https://sepolia.etherscan.io/tx/0xda0649cbf5af20217c5a0ee07dbc10852bceb19f5be726cc30ff3819f88c308c) |
| A | Redeem dispatch / finalize / claim | [`0xb36bb9cd…8f5286`](https://sepolia.etherscan.io/tx/0xb36bb9cdd0a3945163f42fba44dcbb2e54872593a8245f4e018b8f03878f5286) · [`0xdd3c2efc…7b9da1`](https://sepolia.etherscan.io/tx/0xdd3c2efc969296eca1be4b22adbf8632b7ff7246d1285e1c20c51741117b9da1) · [`0xfb7f22f1…c83967`](https://sepolia.etherscan.io/tx/0xfb7f22f1cd6bca4c60a8d24969aac4b3bb2a29c0e99828b093f701e4ecc83967) |
| A | Unshield + finalize unwrap | [`0x6980e609…a52a0b`](https://sepolia.etherscan.io/tx/0x6980e60952443643308eeb818eb0826a27823927e0f2e411c104cf0041a52a0b) · [`0xaeda0d28…5e135`](https://sepolia.etherscan.io/tx/0xaeda0d28d9ad194e9717b9628a6a93ef3609836dd8c8a013af6652fe0f15e135) |
| B | Faucet mint | [`0xce43719b…486035`](https://sepolia.etherscan.io/tx/0xce43719badbb473eaf1a9c93775e855c935d74797671eebb166bf5f6dd486035) |
| B | Approve USDC for shield | [`0xd874ba03…233bac`](https://sepolia.etherscan.io/tx/0xd874ba03ed45332184e0b22c6e3d5a7926741e6aea71f97966c7a450c5233bac) |
| B | Shield wrap → cUSDC | [`0xa8d1f36e…9c3ab5`](https://sepolia.etherscan.io/tx/0xa8d1f36ec13309720c75edd719002f9405421cb3236251c4466979eaee9c3ab5) |
| B | Deposit join (batch 2365) | [`0x64035a3c…25a544`](https://sepolia.etherscan.io/tx/0x64035a3c8e6190f0bc4cbb8e5814741f37ed1b7147edd13511e63c1d5e25a544) |
| B | Deposit dispatch / finalize / claim | [`0xf87876aa…81bd9a`](https://sepolia.etherscan.io/tx/0xf87876aa4c86c8ccfb0847b344e5ae8f0d4cb48656a3cf05d4c4c7e7fa81bd9a) · [`0x91f563e0…e9fcd`](https://sepolia.etherscan.io/tx/0x91f563e0ee13605d873e40cf334d4bb38cd73327dd9efef9a9be064ea6fe9fcd) · [`0x1fd01c2a…609044`](https://sepolia.etherscan.io/tx/0x1fd01c2ad237ebd485b3636616286359bf11f687bb0568870e3270c79a609044) |
| B | Redeem join (batch 2364) | [`0xe2635b34…8d39d`](https://sepolia.etherscan.io/tx/0xe2635b34c19d65588f28856cc4a2daff8f39713ff483d783bfab2bb8e9a8d39d) |
| B | Redeem dispatch / finalize / claim | [`0x5f698b5e…684059`](https://sepolia.etherscan.io/tx/0x5f698b5e65740f72a6332d047b8078313adb4b9a51870430bc4af726e1684059) · [`0xdd3c2efc…7b9da1`](https://sepolia.etherscan.io/tx/0xdd3c2efc969296eca1be4b22adbf8632b7ff7246d1285e1c20c51741117b9da1) · [`0x9225d3fb…dfd196`](https://sepolia.etherscan.io/tx/0x9225d3fb2a031f0e5a91168ad0728a75355b2e42a86f1769fe3a3e1b0ddfd196) |
| B | Move-in deposit join (batch 2371) | [`0x071c1a2f…a0761`](https://sepolia.etherscan.io/tx/0x071c1a2f824db46abdb9f1e03abbf7e1f4fa8f880dd018ef5911dc213d2a0761) |
| B | Move-in dispatch / finalize / claim | [`0x69d8a4cb…31a9e`](https://sepolia.etherscan.io/tx/0x69d8a4cb7dba3b1aefaef2c07088e9d6971a191bf9dd98ded096eac9b3e31a9e) · [`0x99023457…1f117`](https://sepolia.etherscan.io/tx/0x990234571e3ab08f48ac7574da0dbde9e447afdf629a9aa77d0f2cc3b8d1f117) · [`0xe51aa1bc…b263`](https://sepolia.etherscan.io/tx/0xe51aa1bc9fe2adf2ac4c8de11c8b2665d690e4458c6714112818865bc099b263) |
| B | Final redeem join (batch 2370) | [`0x1d57a319…03a2f6`](https://sepolia.etherscan.io/tx/0x1d57a319e3552a37e09e67881e7df0a225cdacb5f6c5489abc6e356e2703a2f6) |
| B | Final redeem dispatch / finalize / claim | [`0x98db8e76…69fe70`](https://sepolia.etherscan.io/tx/0x98db8e7632032aa48e160919c51da4e7c15c110f6960344f26f06f09f369fe70) · [`0x8f527cf0…cf8718`](https://sepolia.etherscan.io/tx/0x8f527cf09930f5865187706f5a86f270237a911d32ae05eba3d769626acf8718) · [`0x1302055b…110a82`](https://sepolia.etherscan.io/tx/0x1302055b5ccc61d498fe0a1759811cf851b0a51f392c86231c0c966688110a82) |
| B | Unshield + finalize unwrap | [`0x4298a137…0ccba3`](https://sepolia.etherscan.io/tx/0x4298a1373508c973455ae842cf86efb5f681f76a4512994abae1d65d2f0ccba3) · [`0x077849ab…222518`](https://sepolia.etherscan.io/tx/0x077849abcebd304a96c4057316ca544c2eeebfebafbe885451c0a9fdec222518) |

The finalize transactions are permissionless keeper settlements sent through Multicall3 (`0xca11bde05977b3631167028862be2a173976ca11`); each finalizes the referenced batch. After both scenarios, the proof wallet held 250 public USDC and zero confidential balances.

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
- The live flows require a browser wallet and Sepolia ETH; the interactive demo actions exercise the same UI and state transitions locally without sending transactions, while the demo-only Playthrough player highlights the matching UI for each step and links every transaction to Etherscan.
- Reference documentation: https://docs.zama.org/protocol
