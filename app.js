/* ==========================================================================
   CipherYield — Confidential Yield on Zama
   Vanilla JS single-page app. No backend, no runtime build step.
   ========================================================================== */

import {
  ZamaSDK,
  Token,
  memoryStorage,
  indexedDBStorage,
  createConfig,
  web,
  zamaSepolia,
  createVaultClient,
  defineVault,
  defineVaultGroup,
  createPublicClient,
  createWalletClient,
  custom,
  http,
  parseAbi,
  erc20Abi,
  formatUnits,
  parseUnits,
  getAddress,
  sepolia,
} from "./vendor/zama-bundle.js";

/* ==========================================================================
   Configuration & constants
   ========================================================================== */

const CHAIN_ID = 11155111;
const CHAIN_ID_HEX = "0xaa36a7";
const RPC_URL = "https://ethereum-sepolia-rpc.publicnode.com";
const EXPLORER = "https://sepolia.etherscan.io";
const MIN_BATCH_FALLBACK_SEC = 3480;
const DEMO_ADDRESS = "0x7a3f9c2e5b1d4e8a6f0c3d9b2a1e7c4f8b6d5e20";
const DEMO_STORAGE_KEY = "cy_demo_v1";
const DEMO_FAUCET_AMOUNT = 1000n * 10n ** 6n;

const ADDR = {
  usdc: "0x9b5Cd13b8eFbB58Dc25A05CF411D8056058aDFfF",
  cUsdc: "0x7c5BF43B851c1dff1a4feE8dB225b87f2C223639",
  router: "0xD5BBFF95F3401aeC3B111664F6b72EdAe73814e8",
};

const VAULTS = [
  {
    id: "hy",
    name: "Steakhouse High Yield USDC",
    shortName: "Steakhouse High Yield",
    provider: "Steakhouse Financial",
    initials: "SH",
    logoBg: "linear-gradient(135deg, #5b47d6, #8b5cf6)",
    accent: "linear-gradient(90deg, #7c5cff, #22d3ee)",
    tags: ["Steakhouse", "High yield"],
    desc: "A Steakhouse Financial USDC vault aimed at higher-yielding institutional credit strategies.",
    vault: "0x8c309e5F28CA7fAdE124ac2436F8d476bd6C6f74",
    cShare: "0x9A4Ae4951A756B4742ba3a330911af6c1502eA70",
    depositBatcher: "0x5964855395836727Cf62E32d534B54Ccd855eB03",
    redeemBatcher: "0xd06F2a95A810F25745f9dCC1EBb8755877A81726",
  },
  {
    id: "prime",
    name: "Steakhouse Confidential Prime USDC",
    shortName: "Steakhouse Prime",
    provider: "Steakhouse Financial",
    initials: "SP",
    logoBg: "linear-gradient(135deg, #0e7490, #22d3ee)",
    accent: "linear-gradient(90deg, #22d3ee, #34d399)",
    tags: ["Steakhouse", "Prime"],
    desc: "Steakhouse Financial's prime-focused USDC vault for conservative, blue-chip strategies.",
    vault: "0x3DEcCf4D7C98B573faBA29f695CA06f568E2801f",
    cShare: "0x3f07Ef5A0C1E633DDfDC59b96218f8ED5b1d6f71",
    depositBatcher: "0xF66Fc55060DF981449Fa746e8F58bD003370bE28",
    redeemBatcher: "0x9f3cF93246cBf333C6BE65fb7277724eC0c38543",
  },
  {
    id: "rwa",
    name: "RockawayX RWA Strategy",
    shortName: "RockawayX RWA",
    provider: "RockawayX",
    initials: "RX",
    logoBg: "linear-gradient(135deg, #b45309, #f59e0b)",
    accent: "linear-gradient(90deg, #fbbf24, #fb7185)",
    tags: ["RockawayX", "RWA"],
    desc: "A RockawayX vault focused on real-world asset and private-credit strategies denominated in USDC.",
    vault: "0x94D71dfaD007C2F5e9E9340ae72703222489c430",
    cShare: "0x53565fCE8b9D81CC4000f635aF97f394F0209fCF",
    depositBatcher: "0x7e07bBa1BC4BD2558D28aE58201652E1c75B8f29",
    redeemBatcher: "0x6319017ee3b68139C1F4DaE4AE789348C5D74fA1",
  },
  {
    id: "yield",
    name: "RockawayX USDC Yield",
    shortName: "RockawayX Yield",
    provider: "RockawayX",
    initials: "RY",
    logoBg: "linear-gradient(135deg, #047857, #34d399)",
    accent: "linear-gradient(90deg, #34d399, #22d3ee)",
    tags: ["RockawayX", "Lending"],
    desc: "A RockawayX USDC vault pursuing on-chain lending and liquid yield strategies.",
    vault: "0x22ecd6Ff385BAA1728ac8F43B4C4bdaEF3B6D2A7",
    cShare: "0xA88CF3eE286CEAbE600BEc431BbF2Bf4007d78a0",
    depositBatcher: "0x6d05867023B804760616728F7C761BD5F9ad9545",
    redeemBatcher: "0x63aC66266e435BB859D932080dc00FFE6e4DDE8e",
  },
];

const VAULT_MAP = Object.fromEntries(VAULTS.map((v) => [v.id, v]));

const ZAMA_VAULTS = VAULTS.map((v) =>
  defineVault({
    id: v.id,
    chainId: CHAIN_ID,
    batchers: { deposit: v.depositBatcher, redeem: v.redeemBatcher },
  }),
);
const GROUP = defineVaultGroup({ id: "cipheryield-usdc", vaults: ZAMA_VAULTS });
const ZAMA_CHAIN = { ...zamaSepolia, network: RPC_URL };

const VAULT_ABI = parseAbi([
  "function totalAssets() view returns (uint256)",
  "function convertToAssets(uint256 shares) view returns (uint256)",
]);
const BATCHER_ABI = parseAbi(["function minBatchAge() view returns (uint256)"]);
const MOCK_USDC_ABI = parseAbi(["function mint(address to, uint256 amount)"]);

/* ==========================================================================
   Real Sepolia run (two scenarios executed with the demo proof wallet).
   Each step carries the real transaction hash of the matching operation.
   ========================================================================== */

const REAL_RUN = {
  "wallet": "0xb6F74a5F693087CbCA33d931C0D4d1d4FA1641b5",
  "startedAt": "2026-12-18T01:56:36.000Z",
  "completedAt": "2026-12-18T04:25:48.000Z",
  "scenarios": {
    "A": {
      "id": "A",
      "title": "Deposit → Withdraw",
      "subtitle": "100 USDC into Steakhouse High Yield, then back to public USDC",
      "vaultId": "hy",
      "steps": [
        {
          "id": "faucet",
          "kind": "faucet",
          "label": "Faucet",
          "title": "Mint 100 test USDC",
          "detail": "Sepolia mock USDC faucet",
          "tx": "0xdac3c23cc6de082a004408b07aa51065543fd25b55ed067372a945c748b572a3",
          "at": "2026-12-18T01:56:36.000Z",
          "block": 12359830,
          "effect": {
            "usdc": "100000000"
          }
        },
        {
          "id": "shield",
          "kind": "shield",
          "label": "Shield",
          "title": "Shield 100 USDC → cUSDC",
          "detail": "Approve USDC then wrap into confidential cUSDC",
          "tx": "0xe3d09d89a22c14a6350384b01980e9c6e55fca13bbff737c887bd81ccc53c797",
          "at": "2026-12-18T01:58:00.000Z",
          "block": 12359837,
          "extra": [
            {
              "label": "Approve USDC",
              "hash": "0xa3930c0aa752c5653ab42c874a58c30493639c747fe39d4f0b3faec8d888b0c7",
              "at": "2026-12-18T01:56:48.000Z",
              "block": 12359831
            }
          ],
          "effect": {
            "usdc": "-100000000",
            "cUsdc": "100000000"
          }
        },
        {
          "id": "deposit",
          "kind": "deposit",
          "label": "Deposit",
          "title": "Deposit into Steakhouse High Yield",
          "detail": "Encrypted four-vault join · batch #2365",
          "tx": "0x81e703d192bc41be344ae63f75c63f87d93d89089ad83c9ec20cf1407f6cb035",
          "at": "2026-12-18T01:59:00.000Z",
          "block": 12359842,
          "effect": {
            "cUsdc": "-100000000"
          }
        },
        {
          "id": "dispatch",
          "kind": "dispatch",
          "label": "Dispatch",
          "title": "Dispatch deposit batch #2365",
          "detail": "Batch reached its 58 minute minimum age",
          "tx": "0xab65ef18843e804bf63229530b25b023b0eb879af9300f543afa5bc36f8e2b08",
          "at": "2026-12-18T02:23:24.000Z",
          "block": 12359954
        },
        {
          "id": "finalize",
          "kind": "finalize",
          "label": "Finalize",
          "title": "Finalize deposit batch #2365",
          "detail": "Keeper settles the batch at one exchange rate",
          "tx": "0x91f563e0ee13605d873e40cf334d4bb38cd73327dd9efef9a9be064ea6fe9fcd",
          "at": "2026-12-18T02:25:00.000Z",
          "block": 12359962
        },
        {
          "id": "claim",
          "kind": "claim",
          "label": "Claim",
          "title": "Claim 100 hy shares",
          "detail": "Steakhouse High Yield USDC shares",
          "tx": "0x251977fc7012cd4cc34f706b48b45b21ae2086907a778e3733c5b9490cccf3bd",
          "at": "2026-12-18T02:25:24.000Z",
          "block": 12359963,
          "effect": {
            "shares": {
              "hy": "100000000"
            }
          }
        },
        {
          "id": "redeem",
          "kind": "redeem",
          "label": "Redeem",
          "title": "Redeem 100 hy shares",
          "detail": "Withdrawal join · batch #2364",
          "tx": "0xda0649cbf5af20217c5a0ee07dbc10852bceb19f5be726cc30ff3819f88c308c",
          "at": "2026-12-18T02:27:36.000Z",
          "block": 12359971,
          "extra": [
            {
              "label": "Enable hy",
              "hash": "0xda7af0ccd84ac2c8eca2ddd2c1d5c6bad169cac4219c2709ceb0414802079fab",
              "at": "2026-12-18T02:26:00.000Z",
              "block": 12359965
            },
            {
              "label": "Enable prime",
              "hash": "0xfd62a9164bf222de1ba93cac72525cd9fbf9a1a36336c1031067ed9f9fef9d72",
              "at": "2026-12-18T02:26:48.000Z",
              "block": 12359968
            },
            {
              "label": "Enable rwa",
              "hash": "0x8a3169a8480c313294e2efc660d7ab761986df9e5542abade169276115b7ada2",
              "at": "2026-12-18T02:27:12.000Z",
              "block": 12359969
            },
            {
              "label": "Enable yield",
              "hash": "0x17c2da0da5ada99013424400b844802d1e0bc9d0166ccb23b7a50cf377eb55c6",
              "at": "2026-12-18T02:27:24.000Z",
              "block": 12359970
            }
          ],
          "effect": {
            "shares": {
              "hy": "-100000000"
            }
          }
        },
        {
          "id": "dispatch",
          "kind": "dispatch",
          "label": "Dispatch",
          "title": "Dispatch withdrawal batch #2364",
          "detail": "Batch reached its 58 minute minimum age",
          "tx": "0xb36bb9cdd0a3945163f42fba44dcbb2e54872593a8245f4e018b8f03878f5286",
          "at": "2026-12-18T03:23:12.000Z",
          "block": 12360237
        },
        {
          "id": "finalize",
          "kind": "finalize",
          "label": "Finalize",
          "title": "Finalize withdrawal batch #2364",
          "detail": "Keeper settles the batch at one exchange rate",
          "tx": "0xdd3c2efc969296eca1be4b22adbf8632b7ff7246d1285e1c20c51741117b9da1",
          "at": "2026-12-18T03:25:00.000Z",
          "block": 12360246
        },
        {
          "id": "claim",
          "kind": "claim",
          "label": "Claim",
          "title": "Claim 100 cUSDC",
          "detail": "Confidential proceeds returned to wallet",
          "tx": "0xfb7f22f1cd6bca4c60a8d24969aac4b3bb2a29c0e99828b093f701e4ecc83967",
          "at": "2026-12-18T03:25:12.000Z",
          "block": 12360247,
          "effect": {
            "cUsdc": "100000000"
          }
        },
        {
          "id": "unwrap",
          "kind": "unshield",
          "label": "Unshield",
          "title": "Request unshield of 100 cUSDC",
          "detail": "unwrap() starts public decryption",
          "tx": "0x6980e60952443643308eeb818eb0826a27823927e0f2e411c104cf0041a52a0b",
          "at": "2026-12-18T03:26:00.000Z",
          "block": 12360251,
          "effect": {
            "cUsdc": "-100000000"
          }
        },
        {
          "id": "finalize_unwrap",
          "kind": "finalize_unwrap",
          "label": "Finalize unshield",
          "title": "Finalize unshield → 100 USDC",
          "detail": "Public USDC returned to wallet",
          "tx": "0xaeda0d28d9ad194e9717b9628a6a93ef3609836dd8c8a013af6652fe0f15e135",
          "at": "2026-12-18T03:26:24.000Z",
          "block": 12360253,
          "effect": {
            "usdc": "100000000"
          }
        }
      ]
    },
    "B": {
      "id": "B",
      "title": "Deposit → Move → Withdraw",
      "subtitle": "150 USDC into Steakhouse Confidential Prime, privately moved to RockawayX RWA Strategy, then withdrawn",
      "vaultId": "prime",
      "toVaultId": "rwa",
      "steps": [
        {
          "id": "faucet",
          "kind": "faucet",
          "label": "Faucet",
          "title": "Mint 150 test USDC",
          "detail": "Sepolia mock USDC faucet",
          "tx": "0xce43719badbb473eaf1a9c93775e855c935d74797671eebb166bf5f6dd486035",
          "at": "2026-12-18T01:59:24.000Z",
          "block": 12359844,
          "effect": {
            "usdc": "150000000"
          }
        },
        {
          "id": "shield",
          "kind": "shield",
          "label": "Shield",
          "title": "Shield 150 USDC → cUSDC",
          "detail": "Approve USDC then wrap into confidential cUSDC",
          "tx": "0xa8d1f36ec13309720c75edd719002f9405421cb3236251c4466979eaee9c3ab5",
          "at": "2026-12-18T02:00:12.000Z",
          "block": 12359848,
          "extra": [
            {
              "label": "Approve USDC",
              "hash": "0xd874ba03ed45332184e0b22c6e3d5a7926741e6aea71f97966c7a450c5233bac",
              "at": "2026-12-18T02:00:00.000Z",
              "block": 12359847
            }
          ],
          "effect": {
            "usdc": "-150000000",
            "cUsdc": "150000000"
          }
        },
        {
          "id": "deposit",
          "kind": "deposit",
          "label": "Deposit",
          "title": "Deposit into Steakhouse Confidential Prime",
          "detail": "Encrypted four-vault join · batch #2365",
          "tx": "0x64035a3c8e6190f0bc4cbb8e5814741f37ed1b7147edd13511e63c1d5e25a544",
          "at": "2026-12-18T02:00:36.000Z",
          "block": 12359850,
          "effect": {
            "cUsdc": "-150000000"
          }
        },
        {
          "id": "dispatch",
          "kind": "dispatch",
          "label": "Dispatch",
          "title": "Dispatch deposit batch #2365",
          "detail": "Batch reached its 58 minute minimum age",
          "tx": "0xf87876aa4c86c8ccfb0847b344e5ae8f0d4cb48656a3cf05d4c4c7e7fa81bd9a",
          "at": "2026-12-18T02:23:36.000Z",
          "block": 12359955
        },
        {
          "id": "finalize",
          "kind": "finalize",
          "label": "Finalize",
          "title": "Finalize deposit batch #2365",
          "detail": "Keeper settles the batch at one exchange rate",
          "tx": "0x91f563e0ee13605d873e40cf334d4bb38cd73327dd9efef9a9be064ea6fe9fcd",
          "at": "2026-12-18T02:25:00.000Z",
          "block": 12359962
        },
        {
          "id": "claim",
          "kind": "claim",
          "label": "Claim",
          "title": "Claim 150 prime shares",
          "detail": "Steakhouse Confidential Prime USDC shares",
          "tx": "0x1fd01c2ad237ebd485b3636616286359bf11f687bb0568870e3270c79a609044",
          "at": "2026-12-18T02:25:36.000Z",
          "block": 12359964,
          "effect": {
            "shares": {
              "prime": "150000000"
            }
          }
        },
        {
          "id": "redeem",
          "kind": "redeem",
          "label": "Redeem",
          "title": "Redeem 150 prime shares (move out)",
          "detail": "Confidential withdrawal join · batch #2364",
          "tx": "0xe2635b34c19d65588f28856cc4a2daff8f39713ff483d783bfab2bb8e9a8d39d",
          "at": "2026-12-18T02:27:48.000Z",
          "block": 12359972,
          "effect": {
            "shares": {
              "prime": "-150000000"
            }
          }
        },
        {
          "id": "dispatch",
          "kind": "dispatch",
          "label": "Dispatch",
          "title": "Dispatch withdrawal batch #2364",
          "detail": "Batch reached its 58 minute minimum age",
          "tx": "0x5f698b5e65740f72a6332d047b8078313adb4b9a51870430bc4af726e1684059",
          "at": "2026-12-18T03:23:24.000Z",
          "block": 12360238
        },
        {
          "id": "finalize",
          "kind": "finalize",
          "label": "Finalize",
          "title": "Finalize withdrawal batch #2364",
          "detail": "Keeper settles the batch at one exchange rate",
          "tx": "0xdd3c2efc969296eca1be4b22adbf8632b7ff7246d1285e1c20c51741117b9da1",
          "at": "2026-12-18T03:25:00.000Z",
          "block": 12360246
        },
        {
          "id": "claim",
          "kind": "claim",
          "label": "Claim",
          "title": "Claim 150 cUSDC",
          "detail": "Kept confidential — no unshield",
          "tx": "0x9225d3fb2a031f0e5a91168ad0728a75355b2e42a86f1769fe3a3e1b0ddfd196",
          "at": "2026-12-18T03:25:36.000Z",
          "block": 12360249,
          "effect": {
            "cUsdc": "150000000"
          }
        },
        {
          "id": "deposit_move",
          "kind": "move_in",
          "label": "Move deposit",
          "title": "Deposit 150 cUSDC into RockawayX RWA Strategy",
          "detail": "Move step 2 · private vault-to-vault deposit · batch #2371",
          "tx": "0x071c1a2f824db46abdb9f1e03abbf7e1f4fa8f880dd018ef5911dc213d2a0761",
          "at": "2026-12-18T03:26:36.000Z",
          "block": 12360254,
          "effect": {
            "cUsdc": "-150000000"
          }
        },
        {
          "id": "dispatch",
          "kind": "dispatch",
          "label": "Dispatch",
          "title": "Dispatch move-in batch #2371",
          "detail": "Batch reached its 58 minute minimum age",
          "tx": "0x69d8a4cb7dba3b1aefaef2c07088e9d6971a191bf9dd98ded096eac9b3e31a9e",
          "at": "2026-12-18T04:21:12.000Z",
          "block": 12360507
        },
        {
          "id": "finalize",
          "kind": "finalize",
          "label": "Finalize",
          "title": "Finalize move-in batch #2371",
          "detail": "Keeper settles the batch at one exchange rate",
          "tx": "0x990234571e3ab08f48ac7574da0dbde9e447afdf629a9aa77d0f2cc3b8d1f117",
          "at": "2026-12-18T04:23:12.000Z",
          "block": 12360516
        },
        {
          "id": "claim",
          "kind": "claim",
          "label": "Claim",
          "title": "Claim 150 rwa shares",
          "detail": "RockawayX RWA Strategy shares",
          "tx": "0xe51aa1bc9fe2adf2ac4c8de11c8b2665d690e4458c6714112818865bc099b263",
          "at": "2026-12-18T04:23:24.000Z",
          "block": 12360517,
          "effect": {
            "shares": {
              "rwa": "150000000"
            }
          }
        },
        {
          "id": "redeem",
          "kind": "redeem",
          "label": "Redeem",
          "title": "Redeem 150 rwa shares",
          "detail": "Final withdrawal join · batch #2370",
          "tx": "0x1d57a319e3552a37e09e67881e7df0a225cdacb5f6c5489abc6e356e2703a2f6",
          "at": "2026-12-18T04:23:48.000Z",
          "block": 12360519,
          "effect": {
            "shares": {
              "rwa": "-150000000"
            }
          }
        },
        {
          "id": "dispatch",
          "kind": "dispatch",
          "label": "Dispatch",
          "title": "Dispatch withdrawal batch #2370",
          "detail": "Batch reached its 58 minute minimum age",
          "tx": "0x98db8e7632032aa48e160919c51da4e7c15c110f6960344f26f06f09f369fe70",
          "at": "2026-12-18T04:24:00.000Z",
          "block": 12360520
        },
        {
          "id": "finalize",
          "kind": "finalize",
          "label": "Finalize",
          "title": "Finalize withdrawal batch #2370",
          "detail": "Keeper settles the batch at one exchange rate",
          "tx": "0x8f527cf09930f5865187706f5a86f270237a911d32ae05eba3d769626acf8718",
          "at": "2026-12-18T04:25:00.000Z",
          "block": 12360525
        },
        {
          "id": "claim",
          "kind": "claim",
          "label": "Claim",
          "title": "Claim 150 cUSDC",
          "detail": "Confidential proceeds returned to wallet",
          "tx": "0x1302055b5ccc61d498fe0a1759811cf851b0a51f392c86231c0c966688110a82",
          "at": "2026-12-18T04:25:12.000Z",
          "block": 12360526,
          "effect": {
            "cUsdc": "150000000"
          }
        },
        {
          "id": "unwrap",
          "kind": "unshield",
          "label": "Unshield",
          "title": "Request unshield of 150 cUSDC",
          "detail": "unwrap() starts public decryption",
          "tx": "0x4298a1373508c973455ae842cf86efb5f681f76a4512994abae1d65d2f0ccba3",
          "at": "2026-12-18T04:25:36.000Z",
          "block": 12360528,
          "effect": {
            "cUsdc": "-150000000"
          }
        },
        {
          "id": "finalize_unwrap",
          "kind": "finalize_unwrap",
          "label": "Finalize unshield",
          "title": "Finalize unshield → 150 USDC",
          "detail": "Public USDC returned to wallet",
          "tx": "0x077849abcebd304a96c4057316ca544c2eeebfebafbe885451c0a9fdec222518",
          "at": "2026-12-18T04:25:48.000Z",
          "block": 12360529,
          "effect": {
            "usdc": "150000000"
          }
        }
      ]
    }
  }
};

/* --------------------------------------------------------------------------
   Expand the recorded run into one step per real transaction.

   The raw run bundles wallet prompts (ERC-20 approvals and share-token
   setOperator calls) with the transaction that follows them. The playthrough
   treats every hash as its own step, so the UI can explain each wallet prompt.
   -------------------------------------------------------------------------- */

function playthroughBatchId(step) {
  const match = `${step.title || ""} ${step.detail || ""}`.match(/batch #(\d+)/i);
  return match ? match[1] : "—";
}

function expandPlaythroughSteps() {
  for (const sid of Object.keys(REAL_RUN.scenarios)) {
    const sc = REAL_RUN.scenarios[sid];
    const expanded = [];
    for (const step of sc.steps) {
      const extras = Array.isArray(step.extra) ? step.extra : [];
      if (step.id === "shield") {
        for (const extra of extras) {
          if (!/approve/i.test(extra.label)) continue;
          expanded.push({
            id: "approve",
            kind: "approve",
            label: "Approve",
            title: "Approve USDC for shielding",
            detail: "ERC-20 allowance for the cUSDC wrapper",
            tx: extra.hash,
            at: extra.at,
            block: extra.block,
            effect: {},
          });
        }
      } else if (step.id === "redeem" && extras.length) {
        for (const extra of extras) {
          const key = extra.label.replace(/^Enable\s+/i, "").trim().toLowerCase();
          expanded.push({
            id: `enable_${key}`,
            kind: "enable",
            label: "Enable",
            title: extra.label,
            detail: `Authorize the router to move your ${key} share token`,
            tx: extra.hash,
            at: extra.at,
            block: extra.block,
            effect: {},
          });
        }
      }
      expanded.push({ ...step, extra: [] });
    }
    sc.steps = expanded;

    // Attach the batch context to dispatch / finalize / claim steps so the
    // activity preview can render the right card and action button.
    let flow = null;
    let moveOutDone = false;
    for (const step of sc.steps) {
      if (step.id === "deposit") {
        flow = { type: "deposit", vaultId: sc.vaultId, batchId: playthroughBatchId(step) };
      } else if (step.id === "deposit_move") {
        flow = { type: "move_in", vaultId: sc.toVaultId, batchId: playthroughBatchId(step) };
      } else if (step.id === "redeem") {
        if (sc.toVaultId && !moveOutDone) {
          flow = { type: "move_out", vaultId: sc.vaultId, toVaultId: sc.toVaultId, batchId: playthroughBatchId(step) };
          moveOutDone = true;
        } else {
          const currentVaultId = moveOutDone ? sc.toVaultId : sc.vaultId;
          flow = { type: "redeem", vaultId: currentVaultId, batchId: playthroughBatchId(step) };
        }
      }
      if (flow && ["deposit", "deposit_move", "redeem", "dispatch", "finalize", "claim"].includes(step.id)) {
        step.flow = { ...flow };
      }
    }
  }
}
expandPlaythroughSteps();

function playthroughAmount(sid) {
  return sid === "A" ? "100" : "150";
}

function playthroughAmountWei(sid) {
  return sid === "A" ? "100000000" : "150000000";
}

function playthroughVaultName(vaultId) {
  return VAULT_MAP[vaultId]?.shortName || vaultId;
}

function playthroughStepUi(step, sid) {
  const sc = REAL_RUN.scenarios[sid];
  const amount = playthroughAmount(sid);
  const from = sc.vaultId;
  const to = sc.toVaultId || null;
  const fromName = playthroughVaultName(from);
  const toName = to ? playthroughVaultName(to) : "";

  const depositPrepare = (opts = {}) => ({
    type: "deposit",
    vaultId: opts.vaultId || from,
    source: opts.source || "usdc",
    amount,
    shielded: Boolean(opts.shielded),
    lockSource: Boolean(opts.lockSource),
    lockVault: Boolean(opts.lockVault),
    fromVaultId: opts.fromVaultId || null,
  });
  const redeemPrepare = (opts = {}) => ({
    type: "redeem",
    vaultId: opts.vaultId || from,
    toVaultId: opts.toVaultId || null,
    amount,
  });

  const base = {
    view: "vaults",
    target: null,
    targetLabel: "Playthrough panel",
    title: step.title,
    body: escapeHtml(step.detail),
    prepare: null,
    activity: null,
  };

  if (step.id === "faucet") {
    return {
      ...base,
      target: '#portfolio-card [data-action="faucet"]',
      targetLabel: "Faucet button",
      body: `Mint test USDC from the portfolio card. The real run minted <strong>${amount} USDC</strong> to the proof wallet, then used that balance for the rest of the scenario.`,
    };
  }

  if (step.id === "approve") {
    return {
      ...base,
      target: '#modal-root [data-action="modal-submit"]',
      targetLabel: "Shield & deposit button",
      prepare: depositPrepare(),
      body: `The deposit modal is filled with <strong>${amount} USDC</strong>. Before the wrapper can shield it, the wallet asks for an ERC-20 approval. This is an allowance, not a transfer — the next step is the actual shield.`,
    };
  }

  if (step.id === "shield") {
    return {
      ...base,
      target: '#modal-root [data-action="modal-submit"]',
      targetLabel: "Shield & deposit button",
      prepare: depositPrepare(),
      body: `With the allowance in place, the wrapper pulls <strong>${amount} USDC</strong> and mints confidential cUSDC. The shield amount is public once; from here on your cUSDC balance is encrypted.`,
    };
  }

  if (step.id === "deposit") {
    return {
      ...base,
      target: '#modal-root [data-action="modal-submit"]',
      targetLabel: "Deposit confidentially button",
      prepare: depositPrepare({ shielded: true, lockSource: true }),
      body: `The USDC is already shielded, so this modal only queues the encrypted four-vault join into <strong>${fromName}</strong>. The router sends encrypted legs to all four vaults so observers cannot tell which strategy you picked.`,
    };
  }

  if (step.kind === "enable") {
    const vaultKey = step.id.replace(/^enable_/, "");
    return {
      ...base,
      target: "#modal-root .callout-warn",
      targetLabel: "One-time operator approval",
      prepare: redeemPrepare(),
      body: `The first redemption from this group needs a one-time <strong>setOperator</strong> approval for the <strong>${escapeHtml(vaultKey)}</strong> share token. It lets the router move shares for that vault; it does not move funds by itself. The withdraw modal is filled with <strong>${amount} cShare</strong>.`,
    };
  }

  if (step.id === "redeem") {
    if (to) {
      return {
        ...base,
        view: "move",
        target: '[data-tour="start-move"]',
        targetLabel: "Queue withdrawal & start move button",
        prepare: {
          type: "move-form",
          fromVaultId: from,
          toVaultId: to,
          amount,
        },
        body: `Queue the confidential withdrawal from <strong>${fromName}</strong> and keep the destination as <strong>${toName}</strong>. The form never unshields: the payout stays as cUSDC and continues into the next vault after the batch settles.${sid === "B" ? " The four share-token operator approvals were already granted in Scenario A, so this run only needs the redemption transaction." : ""}`,
      };
    }
    return {
      ...base,
      target: '#modal-root [data-action="modal-submit"]',
      targetLabel: "Queue withdrawal button",
      prepare: redeemPrepare(),
      body: `Queue the withdrawal from <strong>${fromName}</strong> with <strong>${amount} cShare</strong>. The payout returns as confidential cUSDC, not public USDC, so the redeemed amount stays encrypted.`,
    };
  }

  if (step.id === "deposit_move") {
    return {
      ...base,
      view: "move",
      target: '#modal-root [data-action="modal-submit"]',
      targetLabel: "Deposit confidentially button",
      prepare: depositPrepare({
        vaultId: to,
        source: "cusdc",
        lockVault: true,
        lockSource: true,
        fromVaultId: from,
      }),
      body: `After claiming the confidential cUSDC, deposit it into <strong>${toName}</strong>. This is the second leg of the private move: no public USDC is involved and the amount stays encrypted end-to-end.`,
    };
  }

  if (step.id === "dispatch") {
    return {
      ...base,
      view: "activity",
      target: '[data-record-id="playthrough-preview"] [data-action="dispatch"]',
      targetLabel: "Dispatch batch button",
      activity: "dispatch",
      body: `Anyone can dispatch the batch once it reaches its minimum age. The Activity card shows the real <strong>Dispatch batch</strong> fallback that the proof wallet used when the keeper had not picked it up yet.`,
    };
  }

  if (step.id === "finalize") {
    return {
      ...base,
      view: "activity",
      target: '[data-record-id="playthrough-preview"] [data-action="finalize"]',
      targetLabel: "Settle batch button",
      activity: "finalize",
      body: `After dispatch, the batch is settled at one exchange rate. If the keeper is slow, the <strong>Settle batch</strong> button in Activity lets you finalize it yourself.`,
    };
  }

  if (step.id === "claim") {
    return {
      ...base,
      view: "activity",
      target: '[data-record-id="playthrough-preview"] [data-action="claim"]',
      targetLabel: "Claim payout button",
      activity: "claim",
      body: `Claim the settled batch. Deposits return encrypted vault shares; withdrawals return confidential cUSDC. Keepers often claim for you, and claiming again is safe.`,
    };
  }

  if (step.id === "unwrap") {
    return {
      ...base,
      target: '#modal-root [data-action="modal-submit"]',
      targetLabel: "Unshield to USDC button",
      prepare: { type: "unshield", amount, busy: false, stage: null },
      body: `Request an unshield of <strong>${amount} cUSDC</strong>. This is the first of two transactions. The amount becomes public only after the second transaction finalizes the decryption.`,
    };
  }

  if (step.id === "finalize_unwrap") {
    return {
      ...base,
      target: "#modal-root .modal-progress",
      targetLabel: "Finalizing public decryption",
      prepare: { type: "unshield", amount, busy: true, stage: "Finalizing public decryption…" },
      body: `The second transaction finalizes the public decryption and releases <strong>${amount} USDC</strong> to the wallet. This is the only point in the scenario where the withdrawn amount becomes public.`,
    };
  }

  return base;
}

function buildPlaythroughPreview(step, sid) {
  const sc = REAL_RUN.scenarios[sid];
  const flow = step.flow || { type: "deposit", vaultId: sc.vaultId, batchId: playthroughBatchId(step) };
  const vault = VAULT_MAP[flow.vaultId] || VAULTS[0];
  const direction = flow.type === "deposit" || flow.type === "move_in" ? "deposit" : "redeem";
  const nowSec = Math.floor(Date.now() / 1000);
  const batchId = flow.batchId && flow.batchId !== "—" ? flow.batchId : "2364";
  const baseBatch = {
    state: "pending",
    actions: ["dispatch"],
    dispatchableAt: String(nowSec - 60),
    cancelsAt: null,
    nextChangeAt: null,
    paused: false,
    observedAt: String(nowSec),
    exchangeRate: { rate: "1000000", decimals: 6 },
  };
  if (step.kind === "finalize") {
    baseBatch.state = "dispatched";
    baseBatch.actions = ["finalize"];
    baseBatch.cancelsAt = "0";
  } else if (step.kind === "claim") {
    baseBatch.state = "finalized";
    baseBatch.actions = ["claim"];
  }
  const legs = demoLegs(direction);
  return {
    id: "playthrough-preview",
    type: flow.type,
    vaultId: flow.vaultId,
    toVaultId: flow.toVaultId || null,
    amount: playthroughAmountWei(sid),
    source: "cusdc",
    createdAt: Date.now(),
    account: DEMO_ADDRESS,
    legs,
    chosenLeg: {
      chainId: CHAIN_ID,
      batcher: direction === "deposit" ? vault.depositBatcher : vault.redeemBatcher,
      batchId,
    },
    txHashes: [],
    batch: baseBatch,
    claimed: false,
    refunded: false,
    completed: false,
    demo: true,
    playthroughPreview: true,
  };
}

function clearPlaythroughPreview() {
  if (!state.playthroughPreviewActive) return;
  state.activity = getDemo().activity;
  state.playthroughPreviewActive = false;
}

function ensurePlaythroughPreview(step, sid) {
  clearPlaythroughPreview();
  const preview = buildPlaythroughPreview(step, sid);
  state.activity = [preview, ...getDemo().activity];
  state.playthroughPreviewActive = true;
  return preview;
}

function applyPlaythroughPrepare(prepare) {
  if (!prepare) return;
  if (prepare.type === "deposit") {
    openModal(
      {
        type: "deposit",
        vaultId: prepare.vaultId,
        source: prepare.source,
        amount: prepare.amount,
        shielded: prepare.shielded,
        lockSource: prepare.lockSource,
        lockVault: prepare.lockVault,
        fromVaultId: prepare.fromVaultId,
        moveFromRecordId: prepare.fromVaultId ? "playthrough-move" : null,
        busy: false,
        error: null,
        success: null,
        stage: null,
        canRetry: true,
      },
      { focus: false },
    );
    return;
  }
  if (prepare.type === "redeem") {
    openModal(
      {
        type: "redeem",
        vaultId: prepare.vaultId,
        toVaultId: prepare.toVaultId,
        amount: prepare.amount,
        busy: false,
        error: null,
        success: null,
        stage: null,
        canRetry: true,
      },
      { focus: false },
    );
    return;
  }
  if (prepare.type === "unshield") {
    openModal(
      {
        type: "unshield",
        amount: prepare.amount,
        busy: Boolean(prepare.busy),
        error: null,
        success: null,
        stage: prepare.stage || null,
        canRetry: true,
      },
      { focus: false },
    );
  }
}

function applyPlaythroughUi(sid, index) {
  const p = state.playthrough;
  if (!p?.open) return;
  const step = REAL_RUN.scenarios[sid].steps[index];
  if (!step) return;
  const ui = playthroughStepUi(step, sid);
  state.playthroughUi = { sid, index, ui };

  if (state.tour) exitTour(false);
  if (state.modal) closeModal(true);
  clearPlaythroughPreview();

  if (ui.view === "move") {
    const sc = REAL_RUN.scenarios[sid];
    const isMoveDeposit = step.id === "deposit_move";
    state.moveForm.fromVaultId = isMoveDeposit ? sc.vaultId : step.flow?.vaultId || sc.vaultId;
    state.moveForm.toVaultId = isMoveDeposit ? sc.toVaultId : step.flow?.toVaultId || sc.toVaultId || VAULTS[1].id;
    state.moveForm.amount = playthroughAmount(sid);
    state.moveForm.error = null;
  }

  if (ui.view === "activity") {
    state.activityFilter = "all";
    ensurePlaythroughPreview(step, sid);
  }

  if (state.view !== ui.view) switchView(ui.view, { fromTour: true });
  renderAll();
  if (ui.view === "move") renderMoveForm();
  if (ui.view === "activity") renderActivity();
  applyPlaythroughPrepare(ui.prepare);
  if (state.modal) renderModal();
  renderPlaythroughOverlay(sid, index);
}

let playthroughPositionBound = false;

function onPlaythroughReposition() {
  if (state.playthrough?.open) positionPlaythroughOverlay();
}

function bindPlaythroughPosition() {
  if (playthroughPositionBound) return;
  window.addEventListener("resize", onPlaythroughReposition);
  window.addEventListener("scroll", onPlaythroughReposition, true);
  window.addEventListener("scrollend", onPlaythroughReposition);
  playthroughPositionBound = true;
}

function unbindPlaythroughPosition() {
  if (!playthroughPositionBound) return;
  window.removeEventListener("resize", onPlaythroughReposition);
  window.removeEventListener("scroll", onPlaythroughReposition, true);
  window.removeEventListener("scrollend", onPlaythroughReposition);
  playthroughPositionBound = false;
}

function playthroughStepLink(step) {
  return `<a class="real-tx-link" href="${escapeHtml(txUrl(step.tx))}" target="_blank" rel="noreferrer" title="${escapeHtml(step.tx)}">${icon("external")}<span class="real-tx-label">Etherscan</span><span class="real-tx-hash">${escapeHtml(shortHash(step.tx))}</span></a>`;
}

function renderPlaythroughOverlay(sid, index) {
  const root = $("#playthrough-layer");
  if (!root) return;
  const p = state.playthrough;
  if (!p?.open) {
    root.innerHTML = "";
    root.classList.add("hidden");
    const mask = $("#playthrough-mask");
    if (mask) mask.classList.add("hidden");
    unbindPlaythroughPosition();
    return;
  }
  const steps = REAL_RUN.scenarios[sid].steps;
  const step = steps[index];
  if (!step) return;
  const ui = playthroughStepUi(step, sid);
  const count = steps.length;
  const isFirst = index === 0;
  const isLast = index === count - 1;
  root.classList.remove("hidden");
  const mask = $("#playthrough-mask");
  if (mask) mask.classList.remove("hidden");
  root.innerHTML = `
    <div class="playthrough-spotlight" data-playthrough-spotlight></div>
    <div class="playthrough-tooltip" data-playthrough-tooltip role="dialog" aria-label="${escapeHtml(step.title)}">
      <div class="playthrough-tooltip-top">
        <span class="playthrough-tooltip-step">Scenario ${sid} · Step ${index + 1} of ${count}</span>
        <button class="playthrough-tooltip-close" type="button" data-action="close-playthrough" aria-label="Close playthrough">${icon("x")}</button>
      </div>
      <div class="playthrough-tooltip-kind">
        <span class="real-step-kind kind-${escapeHtml(step.kind)}">${escapeHtml(step.label)}</span>
        <span class="playthrough-tooltip-target">${icon("eye")} ${escapeHtml(ui.targetLabel || "Playthrough panel")}</span>
      </div>
      <h3>${escapeHtml(step.title)}</h3>
      <p>${ui.body}</p>
      <div class="playthrough-tooltip-meta">
        <span>${icon("clock")} ${escapeHtml(replayClock(Date.parse(step.at)))}</span>
        <span>${icon("layers")} Block ${escapeHtml(step.block)}</span>
      </div>
      <div class="playthrough-tooltip-links">${playthroughStepLink(step)}</div>
      <div class="playthrough-tooltip-nav">
        <button class="btn btn-outline btn-sm" type="button" data-action="playthrough-prev"${isFirst ? " disabled" : ""}>${icon("arrow-left")} Back</button>
        <span class="playthrough-tooltip-counter">${index + 1} / ${count}</span>
        <button class="btn btn-primary btn-sm" type="button" data-action="playthrough-next"${isLast ? " disabled" : ""}>Next ${icon("arrow-right")}</button>
      </div>
    </div>
    <div class="playthrough-dock" data-playthrough-dock>
      <div class="playthrough-dock-copy">
        <span class="playthrough-dock-kicker">Scenario ${sid} · Step ${index + 1} of ${count}</span>
        <strong>${escapeHtml(step.title)}</strong>
      </div>
      <div class="playthrough-dock-actions">
        <button class="btn btn-ghost btn-sm" type="button" data-action="playthrough-panel">${icon("layers")} Panel</button>
        <button class="btn btn-outline btn-sm" type="button" data-action="playthrough-prev"${isFirst ? " disabled" : ""}>${icon("arrow-left")} Back</button>
        <button class="btn btn-primary btn-sm" type="button" data-action="playthrough-next"${isLast ? " disabled" : ""}>Next ${icon("arrow-right")}</button>
      </div>
    </div>`;
  bindPlaythroughPosition();
  positionPlaythroughOverlay();
}

function positionPlaythroughMask(x, y, w, h) {
  const mask = $("#playthrough-mask");
  if (!mask) return;
  if (x == null) {
    mask.classList.add("is-full");
    return;
  }
  mask.classList.remove("is-full");
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const top = $('[data-mask-panel="top"]', mask);
  const right = $('[data-mask-panel="right"]', mask);
  const bottom = $('[data-mask-panel="bottom"]', mask);
  const left = $('[data-mask-panel="left"]', mask);
  if (top) {
    top.style.left = "0px";
    top.style.top = "0px";
    top.style.width = `${vw}px`;
    top.style.height = `${Math.max(0, y)}px`;
  }
  if (bottom) {
    bottom.style.left = "0px";
    bottom.style.top = `${Math.min(vh, y + h)}px`;
    bottom.style.width = `${vw}px`;
    bottom.style.height = `${Math.max(0, vh - (y + h))}px`;
  }
  if (left) {
    left.style.left = "0px";
    left.style.top = `${Math.max(0, y)}px`;
    left.style.width = `${Math.max(0, x)}px`;
    left.style.height = `${Math.min(vh - y, h)}px`;
  }
  if (right) {
    right.style.left = `${Math.min(vw, x + w)}px`;
    right.style.top = `${Math.max(0, y)}px`;
    right.style.width = `${Math.max(0, vw - (x + w))}px`;
    right.style.height = `${Math.min(vh - y, h)}px`;
  }
}

function positionPlaythroughOverlay() {
  const root = $("#playthrough-layer");
  const p = state.playthrough;
  if (!root || !p?.open) return;
  const spot = $("[data-playthrough-spotlight]", root);
  const tip = $("[data-playthrough-tooltip]", root);
  if (!spot || !tip) return;
  const sid = p.scenario;
  const index = Math.min(
    REAL_RUN.scenarios[sid].steps.length - 1,
    Math.max(0, p.indices[sid] || 0),
  );
  const step = REAL_RUN.scenarios[sid].steps[index];
  const ui = playthroughStepUi(step, sid);

  const centerTooltip = () => {
    spot.classList.add("is-hidden");
    tip.classList.add("is-centered");
    tip.style.left = "";
    tip.style.top = "";
    tip.style.transform = "";
    positionPlaythroughMask(null);
  };

  const target = ui.target ? document.querySelector(ui.target) : null;
  if (!target) {
    centerTooltip();
    return;
  }
  const rect = target.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) {
    centerTooltip();
    return;
  }
  const pad = 8;
  const sx = Math.max(4, rect.left - pad);
  const sy = Math.max(4, rect.top - pad);
  const sw = Math.min(window.innerWidth - 8 - sx, rect.width + pad * 2);
  const sh = Math.min(window.innerHeight - 8 - sy, rect.height + pad * 2);
  spot.classList.remove("is-hidden");
  spot.style.top = `${sy}px`;
  spot.style.left = `${sx}px`;
  spot.style.width = `${sw}px`;
  spot.style.height = `${sh}px`;
  positionPlaythroughMask(sx, sy, sw, sh);

  tip.classList.remove("is-centered");
  tip.style.transform = "none";
  const tipRect = tip.getBoundingClientRect();
  const margin = 12;
  const topLimit = 150;
  const maxLeft = Math.max(margin, window.innerWidth - tipRect.width - margin);
  const left = Math.min(Math.max(margin, rect.left), maxLeft);
  let top;
  if (rect.bottom + 14 + tipRect.height <= window.innerHeight - margin && rect.bottom + 14 >= topLimit) {
    top = rect.bottom + 14;
  } else if (rect.top - 14 - tipRect.height >= topLimit) {
    top = rect.top - 14 - tipRect.height;
  } else {
    top = Math.max(
      topLimit,
      Math.min(window.innerHeight - tipRect.height - margin, (window.innerHeight - tipRect.height) / 2),
    );
  }
  tip.style.left = `${left}px`;
  tip.style.top = `${top}px`;
}

let playthroughTrackToken = 0;

function trackPlaythroughPosition(duration = 1400) {
  const token = ++playthroughTrackToken;
  const start = performance.now();
  const tick = () => {
    if (token !== playthroughTrackToken || !state.playthrough?.open) return;
    positionPlaythroughOverlay();
    if (performance.now() - start < duration) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function focusPlaythroughTarget(ui, { smooth = true } = {}) {
  if (!ui?.target) return;
  const target = document.querySelector(ui.target);
  if (!target) return;
  try {
    target.scrollIntoView({ block: "center", inline: "nearest", behavior: smooth ? "smooth" : "auto" });
  } catch {
    /* ignore */
  }
  trackPlaythroughPosition(smooth ? 1400 : 250);
}

function goToPlaythroughStep(index, { scroll = true } = {}) {
  const p = state.playthrough;
  if (!p?.open) return;
  const sid = p.scenario === "B" ? "B" : "A";
  const steps = REAL_RUN.scenarios[sid].steps;
  const clamped = Math.min(steps.length - 1, Math.max(0, Number(index) || 0));
  p.indices[sid] = clamped;
  applyPlaythroughUi(sid, clamped);
  renderPlaythrough();
  const ui = playthroughStepUi(steps[clamped], sid);
  if (scroll) {
    requestAnimationFrame(() => focusPlaythroughTarget(ui));
  }
}

function scrollToPlaythroughPanel() {
  const slot = $("#playthrough-slot");
  if (!slot) return;
  const topbar = $(".topbar");
  const offset = (topbar?.getBoundingClientRect().height || 0) + 14;
  const top = window.scrollY + slot.getBoundingClientRect().top - offset;
  window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  trackPlaythroughPosition(900);
}

/* ==========================================================================
   Small utilities
   ========================================================================== */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function icon(name, cls = "") {
  return `<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function uid() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function dedupe(arr) {
  return Array.from(new Set(arr.filter(Boolean)));
}

function shortAddr(addr) {
  if (!addr) return "";
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

function shortHash(hash) {
  if (!hash) return "";
  return `${hash.slice(0, 8)}…${hash.slice(-4)}`;
}

function txUrl(hash) {
  return `${EXPLORER}/tx/${hash}`;
}

function formatUsd(value, maxFrac = 2) {
  const n = Number(value) || 0;
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: maxFrac,
  });
}

function formatUsdCompact(value) {
  const n = Number(value) || 0;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 10_000) return `$${(n / 1_000).toFixed(1)}K`;
  if (n >= 1_000) return `$${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
  return formatUsd(n);
}

function formatUnitsNumber(value, decimals = 6) {
  if (value == null) return 0;
  return Number(formatUnits(BigInt(value), decimals));
}

function formatTokenAmount(value, decimals = 6, maxFrac = 2) {
  if (value == null) return "—";
  return formatUnitsNumber(value, decimals).toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFrac,
  });
}

function formatAmountPlain(value, decimals = 6) {
  if (value == null) return "";
  const s = formatUnits(BigInt(value), decimals);
  if (!s.includes(".")) return s;
  return s.replace(/\.?0+$/, "");
}

function parseAmountInput(raw) {
  const s = String(raw ?? "").trim();
  if (!s) return { error: "Enter an amount." };
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(s)) return { error: "Enter a valid amount." };
  const frac = s.includes(".") ? s.split(".")[1] : "";
  if (frac.length > 6) return { error: "Use at most 6 decimal places." };
  try {
    const value = parseUnits(s, 6);
    if (value <= 0n) return { error: "Amount must be greater than 0." };
    return { value };
  } catch {
    return { error: "Enter a valid amount." };
  }
}

function fmtDuration(seconds) {
  const sec = Math.max(0, Math.ceil(seconds));
  if (sec >= 3600) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    return `${h}h ${m}m`;
  }
  if (sec >= 60) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}m ${String(s).padStart(2, "0")}s`;
  }
  return `${sec}s`;
}

function timeAgo(ms) {
  const diff = Math.max(0, Date.now() - Number(ms || 0));
  if (diff < 60_000) return "just now";
  const m = Math.floor(diff / 60_000);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(Number(ms)).toLocaleDateString();
}

function updateCountdowns() {
  const nowSec = Math.floor(Date.now() / 1000);
  $$("[data-countdown-until]").forEach((el) => {
    const until = Number(el.dataset.countdownUntil);
    const rem = until - nowSec;
    if (rem > 0) {
      el.textContent = `${el.dataset.countdownPrefix || "in "}${fmtDuration(rem)}${el.dataset.countdownSuffix || ""}`;
    } else {
      el.textContent = el.dataset.countdownDone || "now";
    }
  });
  $$("[data-batch-until]").forEach((el) => {
    const until = Number(el.dataset.batchUntil);
    const prefix = el.dataset.batchPrefix || "Batch";
    const rem = until - nowSec;
    el.textContent =
      rem > 0
        ? `${prefix} · dispatchable in ${fmtDuration(rem)}`
        : `${prefix} · ready to dispatch`;
  });
}

function storageGet(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function storageSet(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
}

function storageRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

function copyText(text) {
  const done = () => toast("Copied to clipboard.", "success");
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
  } else {
    fallbackCopy(text, done);
  }
}

function fallbackCopy(text, done) {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    done();
  } catch {
    toast("Could not copy automatically.", "error");
  }
}

/* ==========================================================================
   Application state
   ========================================================================== */

function freshPortfolio() {
  return { usdc: null, cUsdc: null, shares: {}, decrypted: false, decrypting: false };
}

const state = {
  view: "vaults",
  demo: false,
  wallet: { address: null, chainId: null, connecting: false },
  portfolio: freshPortfolio(),
  pendingUnshield: null,
  busyFaucet: false,
  busyAction: null, // { recordId, action }
  activity: [],
  activityFilter: "all",
  vaultMeta: {},
  openDeposit: {},
  openRedeem: {},
  minBatchAge: MIN_BATCH_FALLBACK_SEC,
  metaLoaded: false,
  metaError: null,
  lastUpdated: null,
  refreshing: false,
  modal: null,
  moveForm: { fromVaultId: "hy", toVaultId: "prime", amount: "" },
  tour: null,
  playthrough: null,
  elapsedTimer: null,
  workingStartedAt: null,
  tourPositionTimer: null,
};

let publicClient = null;
let readSdk = null;
let readVaults = null;
let connectedCtx = null;
let providerListenersAttached = false;

/* ==========================================================================
   Demo state
   ========================================================================== */

function demoLegs(direction) {
  return VAULTS.map((v, i) => ({
    vaultId: v.id,
    chainId: CHAIN_ID,
    batcher: direction === "deposit" ? v.depositBatcher : v.redeemBatcher,
    batchId: String(2400 + i),
  }));
}

function createDemoSeed() {
  const now = Date.now();
  const nowSec = Math.floor(now / 1000);
  const depLegs = demoLegs("deposit");
  const depChosen = depLegs.find((l) => l.vaultId === "hy");
  const depRecord = {
    id: "demo-deposit-ready",
    type: "deposit",
    vaultId: "hy",
    amount: String(2500n * 10n ** 6n),
    source: "usdc",
    createdAt: now - 3 * 3600 * 1000,
    account: DEMO_ADDRESS,
    legs: depLegs,
    chosenLeg: { chainId: CHAIN_ID, batcher: depChosen.batcher, batchId: depChosen.batchId },
    txHashes: [],
    batch: {
      state: "finalized",
      actions: ["claim"],
      dispatchableAt: String(nowSec - 9000),
      cancelsAt: String(nowSec - 5000),
      nextChangeAt: null,
      paused: false,
      observedAt: String(nowSec),
      exchangeRate: { rate: "1000000", decimals: 6 },
    },
    claimed: false,
    refunded: false,
    completed: false,
    demo: true,
  };

  const redLegs = demoLegs("redeem");
  const redChosen = redLegs.find((l) => l.vaultId === "hy");
  const moveRecord = {
    id: "demo-move-1",
    type: "move_out",
    vaultId: "hy",
    toVaultId: "rwa",
    moveId: "demo-move-1",
    amount: String(1200n * 10n ** 6n),
    createdAt: now - 8 * 60 * 1000,
    account: DEMO_ADDRESS,
    legs: redLegs,
    chosenLeg: { chainId: CHAIN_ID, batcher: redChosen.batcher, batchId: redChosen.batchId },
    txHashes: [],
    batch: {
      state: "pending",
      actions: ["quit"],
      dispatchableAt: String(nowSec + 2880),
      cancelsAt: null,
      nextChangeAt: String(nowSec + 2880),
      paused: false,
      observedAt: String(nowSec),
    },
    claimed: false,
    refunded: false,
    completed: false,
    demo: true,
  };

  return {
    usdc: String(12500n * 10n ** 6n),
    cUsdc: String(4200n * 10n ** 6n),
    shares: {
      hy: String(3800n * 10n ** 6n),
      prime: "0",
      rwa: "0",
      yield: "0",
    },
    activity: [moveRecord, depRecord],
    seeded: true,
  };
}

let demoCache = null;

function getDemo() {
  if (demoCache) return demoCache;
  let d = storageGet(DEMO_STORAGE_KEY, null);
  if (!d || typeof d !== "object" || !d.activity || !d.shares) {
    d = createDemoSeed();
    demoCache = d;
    saveDemo();
  } else {
    demoCache = d;
  }
  return demoCache;
}

function saveDemo() {
  if (demoCache) storageSet(DEMO_STORAGE_KEY, demoCache);
}

function resetDemoState() {
  demoCache = createDemoSeed();
  saveDemo();
}

/* ==========================================================================
   Real Sepolia run playthrough (step-by-step, hidden until requested)
   ========================================================================== */

function freshPlaythroughState() {
  return { open: false, scenario: "A", indices: { A: 0, B: 0 } };
}

function ensurePlaythrough() {
  if (!state.playthrough) state.playthrough = freshPlaythroughState();
  return state.playthrough;
}

function openPlaythrough() {
  if (!state.demo) enterDemo();
  const p = ensurePlaythrough();
  p.open = true;
  goToPlaythroughStep(p.indices[p.scenario] || 0, { scroll: true });
}

function closePlaythrough() {
  const p = state.playthrough;
  if (!p) return;
  p.open = false;
  clearPlaythroughPreview();
  if (state.modal) closeModal(true);
  state.playthroughUi = null;
  renderPlaythrough();
  renderPlaythroughOverlay("A", 0);
  renderAll();
}

function selectPlaythroughScenario(sid) {
  if (!REAL_RUN.scenarios[sid]) return;
  const p = ensurePlaythrough();
  p.scenario = sid;
  goToPlaythroughStep(p.indices[sid] || 0, { scroll: true });
}

function stepPlaythrough(delta) {
  const p = state.playthrough;
  if (!p || !p.open) return;
  const current = p.indices[p.scenario] || 0;
  goToPlaythroughStep(current + delta, { scroll: true });
}

function applyReplayEffect(balances, effect) {
  if (!effect) return;
  if (effect.usdc) balances.usdc += BigInt(effect.usdc);
  if (effect.cUsdc) balances.cUsdc += BigInt(effect.cUsdc);
  if (effect.shares) {
    for (const [vaultId, delta] of Object.entries(effect.shares)) {
      balances.shares[vaultId] = (balances.shares[vaultId] || 0n) + BigInt(delta);
    }
  }
}

function scenarioBalances(sid, index) {
  const balances = {
    usdc: 0n,
    cUsdc: 0n,
    shares: { hy: 0n, prime: 0n, rwa: 0n, yield: 0n },
  };
  const steps = REAL_RUN.scenarios[sid].steps;
  for (let i = 0; i <= index && i < steps.length; i++) {
    applyReplayEffect(balances, steps[i].effect);
  }
  return balances;
}

function replayClock(ms) {
  return `${new Date(ms).toISOString().slice(11, 16)} UTC`;
}

function replayTxLink(hash, label) {
  return `<a class="real-tx-link" href="${escapeHtml(txUrl(hash))}" target="_blank" rel="noreferrer" title="${escapeHtml(hash)}">${icon("external")}<span class="real-tx-label">${escapeHtml(label)}</span><span class="real-tx-hash">${escapeHtml(shortHash(hash))}</span></a>`;
}

function replayLedgerChip(label, value, unit) {
  return `<div class="real-ledger-chip">
    <span class="real-ledger-name">${escapeHtml(label)}</span>
    <span class="real-ledger-value">${escapeHtml(formatTokenAmount(value, 6, 2))} <small>${escapeHtml(unit)}</small></span>
  </div>`;
}

function playthroughTab(sid, activeSid) {
  const sc = REAL_RUN.scenarios[sid];
  const active = sid === activeSid;
  return `<button class="playthrough-tab${active ? " is-active" : ""}" type="button" role="tab" aria-selected="${active}" data-action="playthrough-scenario" data-scenario="${sid}">
    <span class="playthrough-tab-title">${escapeHtml(sc.title)}</span>
    <span class="playthrough-tab-sub">Scenario ${sid} · ${sc.steps.length} steps · ${sid === "A" ? "100" : "150"} USDC</span>
  </button>`;
}

function renderPlaythrough() {
  const slot = $("#playthrough-slot");
  if (!slot) return;
  const p = state.playthrough;
  document.body.classList.toggle("playthrough-open", Boolean(p?.open));
  if (!p || !p.open) {
    slot.innerHTML = "";
    slot.classList.add("hidden");
    const layer = $("#playthrough-layer");
    if (layer) {
      layer.innerHTML = "";
      layer.classList.add("hidden");
    }
    const mask = $("#playthrough-mask");
    if (mask) mask.classList.add("hidden");
    unbindPlaythroughPosition();
    return;
  }
  slot.classList.remove("hidden");

  const sid = p.scenario === "B" ? "B" : "A";
  const sc = REAL_RUN.scenarios[sid];
  const steps = sc.steps;
  const count = steps.length;
  const index = Math.min(count - 1, Math.max(0, p.indices[sid] || 0));
  p.indices[sid] = index;
  const step = steps[index];
  const ui = playthroughStepUi(step, sid);
  const atMs = Date.parse(step.at);
  const isFirst = index === 0;
  const isLast = index === count - 1;
  const nextStep = isLast ? null : steps[index + 1];
  const progress = ((index + 1) / count) * 100;
  const balances = scenarioBalances(sid, index);
  const fromVault = VAULT_MAP[sc.vaultId];
  const toVault = sc.toVaultId ? VAULT_MAP[sc.toVaultId] : null;

  const tabs = ["A", "B"].map((id) => playthroughTab(id, sid)).join("");

  const timeline = steps
    .map((s, i) => {
      const stateClass = i < index ? "is-done" : i === index ? "is-active" : "is-upcoming";
      const markerState = i < index ? "done" : i === index ? "active" : "upcoming";
      const markerIcon = i < index ? icon("check") : i === index ? icon("zap") : icon("clock");
      return `<li class="real-step ${stateClass}" data-playthrough-step="${i}" data-action="playthrough-jump" data-step="${i}" role="button" tabindex="0" aria-current="${i === index ? "step" : "false"}" aria-label="Go to step ${i + 1}: ${escapeHtml(s.title)}">
        <span class="real-step-marker" data-state="${markerState}">${markerIcon}</span>
        <div class="real-step-body">
          <div class="real-step-head">
            <span class="real-step-kind kind-${escapeHtml(s.kind)}">${escapeHtml(s.label)}</span>
            <span class="real-step-title">${escapeHtml(s.title)}</span>
          </div>
          <div class="real-step-detail">${escapeHtml(replayClock(Date.parse(s.at)))} · block ${escapeHtml(s.block)}</div>
        </div>
      </li>`;
    })
    .join("");

  const extraLinks = (step.extra || [])
    .map((extra) => replayTxLink(extra.hash, extra.label))
    .join("");

  slot.innerHTML = `
    <section class="real-run playthrough" aria-labelledby="playthrough-title" data-playthrough-root>
      <div class="real-run-card">
        <div class="real-run-head">
          <div class="real-run-head-copy">
            <div class="eyebrow"><span class="eyebrow-dot"></span> REAL SEPOLIA RUN · STEP-BY-STEP</div>
            <h2 id="playthrough-title">Transaction playthrough</h2>
            <p>
              Two real scenarios executed on Ethereum Sepolia with wallet
              <a class="inline-link" href="${escapeHtml(`${EXPLORER}/address/${REAL_RUN.wallet}`)}" target="_blank" rel="noreferrer">${escapeHtml(shortAddr(REAL_RUN.wallet))} ${icon("external")}</a>
              on 2026-12-18 (01:56–04:25 UTC). Choose a scenario, then use <strong>Back</strong> and <strong>Next</strong> to walk the real UI. Every step highlights the field or button used, opens the matching form, and links to its Etherscan transaction.
            </p>
          </div>
          <div class="playthrough-head-actions">
            <span class="pill pill-info">${icon("layers")} ${count} real transactions</span>
            <button class="btn btn-ghost btn-sm" type="button" data-action="close-playthrough">${icon("x")} Close</button>
          </div>
        </div>

        <div class="playthrough-tabs" role="tablist" aria-label="Choose a real Sepolia scenario">
          ${tabs}
        </div>

        <div class="real-run-ledger">
          <div class="real-ledger-label">${icon("wallet")} Scenario ledger <span>· after selected step</span></div>
          <div class="real-ledger-items">
            ${replayLedgerChip("Public USDC", balances.usdc, "USDC")}
            ${replayLedgerChip("Confidential cUSDC", balances.cUsdc, "cUSDC")}
            ${replayLedgerChip("Steakhouse High Yield", balances.shares.hy, "hy shares")}
            ${replayLedgerChip("Steakhouse Prime", balances.shares.prime, "prime shares")}
            ${replayLedgerChip("RockawayX RWA", balances.shares.rwa, "rwa shares")}
          </div>
        </div>

        <div class="playthrough-stage">
          <article class="playthrough-current" aria-live="polite">
            <div class="playthrough-current-top">
              <span class="real-step-kind kind-${escapeHtml(step.kind)}">${escapeHtml(step.label)}</span>
              <span class="playthrough-counter">Step ${index + 1} of ${count}</span>
            </div>
            <h3>${escapeHtml(step.title)}</h3>
            <p class="playthrough-detail">${escapeHtml(step.detail)}</p>
            <div class="playthrough-target-row">
              <span class="playthrough-target-label">${icon("eye")} On page: <strong>${escapeHtml(ui.targetLabel || "Playthrough panel")}</strong></span>
              <button class="btn btn-ghost btn-sm playthrough-focus-btn" type="button" data-action="playthrough-focus">${icon("route")} Show on page</button>
            </div>
            <div class="playthrough-meta">
              <span>${icon("clock")} ${escapeHtml(replayClock(atMs))}</span>
              <span>${icon("layers")} Block ${escapeHtml(step.block)}</span>
              <span class="pill pill-private">${icon("route")} ${escapeHtml(fromVault?.shortName || sc.vaultId)}${toVault ? ` → ${escapeHtml(toVault.shortName)}` : ""}</span>
            </div>
            <div class="real-step-links">
              ${replayTxLink(step.tx, "View transaction")}
              ${extraLinks}
            </div>
            <div class="playthrough-progress-row">
              <div class="real-run-progress" aria-hidden="true"><span style="width:${progress.toFixed(2)}%"></span></div>
              <span class="playthrough-progress-label">${index + 1} / ${count}</span>
            </div>
            <div class="playthrough-nav">
              <button class="btn btn-outline btn-sm" type="button" data-action="playthrough-prev"${isFirst ? " disabled" : ""}>${icon("arrow-left")} Back</button>
              <span class="playthrough-hint">${isLast ? `${icon("check")} Final transaction` : `Next: ${escapeHtml(nextStep.title)}`}</span>
              <button class="btn btn-primary btn-sm" type="button" data-action="playthrough-next"${isLast ? " disabled" : ""}>Next ${icon("arrow-right")}</button>
            </div>
          </article>

          <aside class="playthrough-timeline">
            <div class="playthrough-timeline-head">
              <span>Scenario ${sid} timeline</span>
              <span>${count} steps</span>
            </div>
            <ol class="real-run-steps" data-playthrough-list>${timeline}</ol>
          </aside>
        </div>
      </div>
    </section>`;

  const list = slot.querySelector("[data-playthrough-list]");
  const active = list?.querySelector(".real-step.is-active");
  if (list && active) {
    requestAnimationFrame(() => {
      const listRect = list.getBoundingClientRect();
      const activeRect = active.getBoundingClientRect();
      const target =
        list.scrollTop + (activeRect.top - listRect.top) - list.clientHeight / 2 + active.offsetHeight / 2;
      list.scrollTo({ top: Math.max(0, target), behavior: "smooth" });
    });
  }
  renderPlaythroughOverlay(sid, index);
}

function demoPortfolioView() {
  const d = getDemo();
  const shares = {};
  for (const v of VAULTS) shares[v.id] = BigInt(d.shares?.[v.id] || "0");
  return {
    usdc: BigInt(d.usdc || "0"),
    cUsdc: BigInt(d.cUsdc || "0"),
    shares,
    decrypted: true,
    demo: true,
  };
}

/* ==========================================================================
   Demo sync + activity persistence
   ========================================================================== */

function syncDemoActivity() {
  state.activity = getDemo().activity;
  state.portfolio = demoPortfolioView();
}

function activityKey(address) {
  return `cy_activity_v1_${String(address).toLowerCase()}`;
}

function loadActivityForAccount() {
  if (state.demo) {
    state.activity = getDemo().activity;
    return;
  }
  if (!state.wallet.address) {
    state.activity = [];
    return;
  }
  const stored = storageGet(activityKey(state.wallet.address), []);
  state.activity = Array.isArray(stored) ? stored : [];
  state.activity.sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
}

function persistActivity() {
  if (state.demo) {
    saveDemo();
    return;
  }
  if (!state.wallet.address) return;
  storageSet(activityKey(state.wallet.address), state.activity);
}

/* ==========================================================================
   SDK contexts & error handling
   ========================================================================== */

publicClient = createPublicClient({
  chain: sepolia,
  transport: http(RPC_URL),
});

function ensureReadSdk() {
  if (readSdk && readVaults) return { sdk: readSdk, vaults: readVaults };
  const dummyProvider = {
    request: async () => {
      throw new Error("Read-only context");
    },
  };
  const walletClient = createWalletClient({
    chain: sepolia,
    transport: custom(dummyProvider),
    account: "0x0000000000000000000000000000000000000001",
  });
  const config = createConfig({
    chains: [ZAMA_CHAIN],
    relayers: { [CHAIN_ID]: web({ offloadEncrypt: false }) },
    publicClient,
    walletClient,
    storage: memoryStorage,
  });
  readSdk = new ZamaSDK(config);
  readVaults = createVaultClient(readSdk);
  return { sdk: readSdk, vaults: readVaults };
}

function clearConnectedCtx() {
  if (connectedCtx?.sdk) {
    try {
      connectedCtx.sdk.terminate();
    } catch {
      /* ignore */
    }
  }
  connectedCtx = null;
}

async function ensureConnectedCtx() {
  if (state.demo) throw new Error("Demo mode uses simulated transactions.");
  if (!state.wallet.address) throw new Error("Connect a wallet first.");
  if (state.wallet.chainId !== CHAIN_ID) throw new Error("Switch your wallet to Sepolia first.");
  if (
    connectedCtx &&
    connectedCtx.address === state.wallet.address &&
    connectedCtx.chainId === state.wallet.chainId
  ) {
    return connectedCtx;
  }
  clearConnectedCtx();
  const walletClient = createWalletClient({
    account: state.wallet.address,
    chain: sepolia,
    transport: custom(window.ethereum),
  });
  const config = createConfig({
    chains: [ZAMA_CHAIN],
    relayers: { [CHAIN_ID]: web({ offloadEncrypt: false }) },
    publicClient,
    walletClient,
    ethereum: window.ethereum,
    storage: indexedDBStorage,
    clearCredentialsOnWalletChange: true,
  });
  const sdk = new ZamaSDK(config);
  connectedCtx = {
    sdk,
    walletClient,
    vaults: createVaultClient(sdk),
    wrapped: sdk.createWrappedToken(ADDR.cUsdc),
    address: state.wallet.address,
    chainId: state.wallet.chainId,
  };
  return connectedCtx;
}

function describeError(err) {
  if (!err) return "Something went wrong. Please try again.";
  const code = err.code || err.cause?.code;
  const messages = {
    SIGNING_REJECTED: "Signature request was rejected in your wallet.",
    SIGNING_FAILED: "Wallet signature failed. Please try again.",
    USER_REJECTED: "Request was rejected in your wallet.",
    CHAIN_MISMATCH: "Your wallet is on the wrong network. Switch to Sepolia and try again.",
    INSUFFICIENT_CONFIDENTIAL_BALANCE: "Your confidential balance is lower than this amount.",
    INSUFFICIENT_ERC20_BALANCE: "Your public USDC balance is lower than this amount.",
    INSUFFICIENT_ALLOWANCE: "Token approval is missing. Please try again and approve the transaction.",
    VAULT_BATCHER_PAUSED: "This vault is not accepting joins right now.",
    VAULT_JOIN_UNCONFIRMED:
      "The join was mined, but the SDK could not confirm every batch leg. Do not retry blindly — check your wallet activity first.",
    UNSHIELD_ALREADY_FINALIZED:
      "This unshield was already finalized. Your public USDC has arrived.",
    TRANSACTION_REVERTED: "The transaction reverted on-chain.",
    TRANSACTION_OUTCOME_UNKNOWN:
      "The transaction was sent, but its outcome could not be confirmed. Check your wallet activity before retrying.",
    ENCRYPTION_FAILED: "Encryption failed in the browser. Please try again.",
  };
  if (code && messages[code]) return messages[code];
  if (err.shortMessage) return String(err.shortMessage).slice(0, 240);
  if (err.message) return String(err.message).slice(0, 240);
  return "Something went wrong. Please try again.";
}

function isUnconfirmedJoin(err) {
  return err?.code === "VAULT_JOIN_UNCONFIRMED" || err?.name === "VaultJoinUnconfirmedError";
}

function isUnshieldAlreadyFinalized(err) {
  return (
    err?.code === "UNSHIELD_ALREADY_FINALIZED" ||
    err?.name === "UnshieldAlreadyFinalizedError" ||
    String(err?.message || "").includes("already finalized")
  );
}

/* ==========================================================================
   Wallet & network
   ========================================================================== */

async function switchToSepolia() {
  if (state.demo) return true;
  if (!window.ethereum) return false;
  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: CHAIN_ID_HEX }],
    });
  } catch (err) {
    if (err?.code === 4902) {
      try {
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [
            {
              chainId: CHAIN_ID_HEX,
              chainName: "Sepolia",
              nativeCurrency: { name: "Sepolia Ether", symbol: "ETH", decimals: 18 },
              rpcUrls: [RPC_URL],
              blockExplorerUrls: [EXPLORER],
            },
          ],
        });
      } catch (addErr) {
        toast(describeError(addErr), "error");
        return false;
      }
    } else {
      if (err?.code !== 4001) toast(describeError(err), "error");
      return false;
    }
  }
  try {
    const hex = await window.ethereum.request({ method: "eth_chainId" });
    state.wallet.chainId = parseInt(hex, 16);
  } catch {
    /* ignore */
  }
  renderWallet();
  return state.wallet.chainId === CHAIN_ID;
}

async function connectWallet() {
  if (state.demo) return;
  if (!window.ethereum) {
    openNoWalletModal();
    return;
  }
  if (state.wallet.connecting) return;
  state.wallet.connecting = true;
  renderWallet();
  try {
    const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
    if (!accounts?.length) throw new Error("No account returned by wallet.");
    const chainHex = await window.ethereum.request({ method: "eth_chainId" });
    clearConnectedCtx();
    state.wallet.address = getAddress(accounts[0]);
    state.wallet.chainId = parseInt(chainHex, 16);
    state.portfolio = freshPortfolio();
    state.pendingUnshield = null;
    loadActivityForAccount();
    attachProviderListeners();
    if (state.wallet.chainId !== CHAIN_ID) {
      await switchToSepolia();
    }
    await refreshAll();
    if (state.wallet.chainId === CHAIN_ID) {
      toast("Wallet connected.", "success");
    } else {
      toast("Wallet connected, but it is not on Sepolia yet. Switch networks to transact.", "warning", 6000);
    }
  } catch (err) {
    if (err?.code !== 4001) toast(describeError(err), "error");
  } finally {
    state.wallet.connecting = false;
    renderAll();
  }
}

function disconnectWallet() {
  if (state.demo) return;
  clearConnectedCtx();
  state.wallet.address = null;
  state.wallet.chainId = null;
  state.portfolio = freshPortfolio();
  state.pendingUnshield = null;
  state.activity = [];
  state.lastUpdated = null;
  renderAll();
  toast("Wallet disconnected.", "info");
}

async function requireReady() {
  if (state.demo) return true;
  if (!state.wallet.address) {
    toast("Connect a wallet first, or try demo mode.", "warning");
    return false;
  }
  if (state.wallet.chainId !== CHAIN_ID) {
    const ok = await switchToSepolia();
    if (!ok || state.wallet.chainId !== CHAIN_ID) {
      toast("Switch your wallet to Sepolia to continue.", "warning");
      return false;
    }
  }
  return true;
}

function attachProviderListeners() {
  if (providerListenersAttached || !window.ethereum?.on) return;
  providerListenersAttached = true;
  window.ethereum.on("accountsChanged", async (accounts) => {
    if (state.demo) return;
    clearConnectedCtx();
    if (!accounts?.length) {
      state.wallet.address = null;
      state.wallet.chainId = null;
      state.portfolio = freshPortfolio();
      state.pendingUnshield = null;
      state.activity = [];
      renderAll();
      return;
    }
    try {
      state.wallet.address = getAddress(accounts[0]);
    } catch {
      state.wallet.address = accounts[0];
    }
    state.portfolio = freshPortfolio();
    state.pendingUnshield = null;
    loadActivityForAccount();
    renderAll();
    await refreshAll();
    toast("Wallet account changed.", "info");
  });
  window.ethereum.on("chainChanged", async (hex) => {
    if (state.demo) return;
    state.wallet.chainId = parseInt(hex, 16);
    clearConnectedCtx();
    renderAll();
    if (state.wallet.chainId === CHAIN_ID && state.wallet.address) {
      await refreshAll();
      toast("Connected to Sepolia.", "success");
    } else if (state.wallet.address) {
      toast("Wrong network. Switch to Sepolia to transact.", "warning");
    }
  });
}

/* ==========================================================================
   On-chain reads & portfolio
   ========================================================================== */

function normalizeBatch(batch) {
  return {
    state: batch.state,
    actions: Array.isArray(batch.actions) ? [...batch.actions] : [],
    createdAt: batch.createdAt != null ? String(batch.createdAt) : null,
    dispatchableAt: batch.dispatchableAt != null ? String(batch.dispatchableAt) : null,
    dispatchedAt: batch.dispatchedAt != null ? String(batch.dispatchedAt) : null,
    cancelsAt: batch.cancelsAt != null ? String(batch.cancelsAt) : null,
    nextChangeAt: batch.nextChangeAt != null ? String(batch.nextChangeAt) : null,
    paused: Boolean(batch.paused),
    observedAt: batch.observedAt != null ? String(batch.observedAt) : String(Math.floor(Date.now() / 1000)),
    exchangeRate: batch.exchangeRate
      ? { rate: String(batch.exchangeRate.rate), decimals: Number(batch.exchangeRate.decimals) }
      : null,
  };
}

function toBatchRef(leg) {
  return {
    chainId: Number(leg.chainId) || CHAIN_ID,
    batcher: leg.batcher,
    batchId: BigInt(leg.batchId),
  };
}

function mapValue(map, address) {
  if (!map) return null;
  const target = String(address).toLowerCase();
  for (const [key, value] of map.entries()) {
    if (String(key).toLowerCase() === target) return value;
  }
  return null;
}

async function loadVaultMeta() {
  try {
    const { vaults: vr } = ensureReadSdk();
    const [depositOpen, redeemOpen, minAge] = await Promise.all([
      vr.readOpenBatches(GROUP, "deposit"),
      vr.readOpenBatches(GROUP, "redeem"),
      publicClient
        .readContract({
          address: VAULTS[0].depositBatcher,
          abi: BATCHER_ABI,
          functionName: "minBatchAge",
        })
        .catch(() => BigInt(MIN_BATCH_FALLBACK_SEC)),
    ]);
    state.minBatchAge = Number(minAge) || MIN_BATCH_FALLBACK_SEC;
    state.openDeposit = Object.fromEntries(
      depositOpen.map((b) => [
        b.vaultId,
        {
          batchId: String(b.batchId),
          dispatchableAt: Number(b.dispatchableAt),
          paused: Boolean(b.paused),
          batcher: b.batcher,
          observedAt: Number(b.observedAt),
        },
      ]),
    );
    state.openRedeem = Object.fromEntries(
      redeemOpen.map((b) => [
        b.vaultId,
        {
          batchId: String(b.batchId),
          dispatchableAt: Number(b.dispatchableAt),
          paused: Boolean(b.paused),
          batcher: b.batcher,
          observedAt: Number(b.observedAt),
        },
      ]),
    );
    const results = await Promise.allSettled(
      VAULTS.map(async (v) => {
        const [totalAssets, assetsPerShare] = await Promise.all([
          publicClient.readContract({
            address: v.vault,
            abi: VAULT_ABI,
            functionName: "totalAssets",
          }),
          publicClient.readContract({
            address: v.vault,
            abi: VAULT_ABI,
            functionName: "convertToAssets",
            args: [10n ** 18n],
          }),
        ]);
        return {
          id: v.id,
          tvl: totalAssets,
          sharePrice: Number(formatUnits(assetsPerShare, 6)),
        };
      }),
    );
    for (const result of results) {
      if (result.status === "fulfilled") {
        state.vaultMeta[result.value.id] = {
          tvl: result.value.tvl,
          sharePrice: result.value.sharePrice,
        };
      }
    }
    for (const v of VAULTS) {
      if (!state.vaultMeta[v.id]) {
        state.vaultMeta[v.id] = { tvl: null, sharePrice: null };
      }
    }
    state.metaLoaded = true;
    state.metaError = null;
  } catch (err) {
    console.warn("loadVaultMeta failed", err);
    state.metaLoaded = true;
    state.metaError = describeError(err);
    for (const v of VAULTS) {
      if (!state.vaultMeta[v.id]) state.vaultMeta[v.id] = { tvl: null, sharePrice: null };
    }
  }
}

function isDepositPaused(vaultId) {
  if (state.metaLoaded && !state.metaError) {
    const open = state.openDeposit[vaultId];
    return !open || open.paused;
  }
  return false;
}

function isRedeemPaused(vaultId) {
  if (state.metaLoaded && !state.metaError) {
    const open = state.openRedeem[vaultId];
    return !open || open.paused;
  }
  return false;
}

async function refreshPublicUsdc() {
  if (state.demo) {
    state.portfolio.usdc = BigInt(getDemo().usdc || "0");
    return;
  }
  if (!state.wallet.address) {
    state.portfolio.usdc = null;
    return;
  }
  try {
    const balance = await publicClient.readContract({
      address: ADDR.usdc,
      abi: erc20Abi,
      functionName: "balanceOf",
      args: [state.wallet.address],
    });
    state.portfolio.usdc = balance;
  } catch (err) {
    console.warn("USDC balance read failed", err);
  }
}

function needsBatchPoll(record) {
  if (!record.chosenLeg) return false;
  if (record.refunded) return false;
  if (record.type === "move_out") return !record.moveInCreated;
  return !record.completed && !record.claimed;
}

async function refreshActivityBatches() {
  if (state.demo || !state.wallet.address) return;
  const targets = state.activity.filter(needsBatchPoll);
  if (!targets.length) return;
  const { vaults: vr } = ensureReadSdk();
  let changed = false;
  await Promise.allSettled(
    targets.map(async (record) => {
      try {
        const batch = await vr.readBatch(toBatchRef(record.chosenLeg), state.wallet.address);
        record.batch = normalizeBatch(batch);
        changed = true;
      } catch (err) {
        console.warn("readBatch failed", record.id, err);
      }
    }),
  );
  if (changed) persistActivity();
}

async function refreshPendingUnshield() {
  if (state.demo || !state.wallet.address || state.wallet.chainId !== CHAIN_ID) return;
  try {
    const ctx = await ensureConnectedCtx();
    const pending = await ctx.wrapped.getPendingUnshield();
    state.pendingUnshield = typeof pending === "string" && pending ? pending : null;
  } catch (err) {
    console.warn("pending unshield check failed", err);
  }
}

async function refreshAll() {
  if (state.refreshing) return;
  if (state.demo) {
    state.portfolio = demoPortfolioView();
    syncDemoActivity();
    state.lastUpdated = Date.now();
    renderAll();
    return;
  }
  state.refreshing = true;
  renderUpdatedAt();
  try {
    await Promise.allSettled([
      loadVaultMeta(),
      refreshPublicUsdc(),
      refreshActivityBatches(),
      refreshPendingUnshield(),
    ]);
    state.lastUpdated = Date.now();
  } finally {
    state.refreshing = false;
    renderAll();
  }
}

async function decryptPortfolio() {
  if (state.demo || state.portfolio.decrypting) return;
  if (!(await requireReady())) return;
  state.portfolio.decrypting = true;
  renderPortfolio();
  renderVaults();
  if (state.modal) renderModal();
  try {
    const ctx = await ensureConnectedCtx();
    toast("Confirm the signature request to decrypt your balances.", "info", 4000);
    const tokens = [ctx.wrapped, ...VAULTS.map((v) => ctx.sdk.createToken(v.cShare))];
    const result = await Token.batchBalancesOf(tokens, state.wallet.address);
    const cUsdc = mapValue(result.results, ADDR.cUsdc);
    if (cUsdc != null) state.portfolio.cUsdc = cUsdc;
    for (const v of VAULTS) {
      const val = mapValue(result.results, v.cShare);
      if (val != null) state.portfolio.shares[v.id] = val;
      else if (state.portfolio.shares[v.id] == null) state.portfolio.shares[v.id] = null;
    }
    state.portfolio.decrypted = true;
    if (result.errors?.size) {
      toast("Some encrypted balances could not be decrypted. Try refreshing.", "warning");
    } else {
      toast("Balances decrypted privately for this session.", "success");
    }
  } catch (err) {
    console.error(err);
    toast(describeError(err), "error");
  } finally {
    state.portfolio.decrypting = false;
    if (state.modal) renderModal();
    renderAll();
  }
}

async function handleFaucet() {
  if (state.busyFaucet) return;
  if (state.demo) {
    const d = getDemo();
    d.usdc = String(BigInt(d.usdc || "0") + DEMO_FAUCET_AMOUNT);
    saveDemo();
    state.portfolio = demoPortfolioView();
    renderAll();
    toast("Minted 1,000 demo USDC to your simulated wallet.", "success");
    return;
  }
  if (!(await requireReady())) return;
  state.busyFaucet = true;
  renderPortfolio();
  try {
    const ctx = await ensureConnectedCtx();
    const hash = await ctx.walletClient.writeContract({
      address: ADDR.usdc,
      abi: MOCK_USDC_ABI,
      functionName: "mint",
      args: [state.wallet.address, DEMO_FAUCET_AMOUNT],
      account: state.wallet.address,
      chain: sepolia,
    });
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    if (receipt.status === "reverted") throw new Error("Faucet transaction reverted.");
    await refreshPublicUsdc();
    toast("Minted 1,000 test USDC to your wallet.", "success");
  } catch (err) {
    if (err?.code !== 4001) toast(describeError(err), "error");
  } finally {
    state.busyFaucet = false;
    renderAll();
  }
}

/* ==========================================================================
   Modal helpers & builders
   ========================================================================== */

function knownUsdcBalance() {
  if (state.demo) return BigInt(getDemo().usdc || "0");
  return state.portfolio.usdc != null ? state.portfolio.usdc : null;
}

function knownCusdcBalance() {
  if (state.demo) return BigInt(getDemo().cUsdc || "0");
  return state.portfolio.decrypted && state.portfolio.cUsdc != null ? state.portfolio.cUsdc : null;
}

function knownSharesBalance(vaultId) {
  if (state.demo) return BigInt(getDemo().shares?.[vaultId] || "0");
  if (!state.portfolio.decrypted) return null;
  const val = state.portfolio.shares?.[vaultId];
  return val != null ? val : null;
}

function inlineDecryptControl() {
  if (state.demo) return "";
  if (state.portfolio.decrypting) {
    return `<span class="progress-inline"><span class="spinner spinner-violet"></span> Decrypting…</span>`;
  }
  return `<button class="inline-btn" type="button" data-action="modal-decrypt">Decrypt balance</button>`;
}

function balanceLineHtml(label, value, unit, opts = {}) {
  const known = value != null;
  const showDecrypt = opts.encrypted && !known;
  let right;
  if (known) {
    right = `<strong>${formatTokenAmount(value, 6, 2)} ${unit}</strong>`;
  } else if (showDecrypt) {
    right = `<span class="hidden-value">••••••</span> ${unit} ${inlineDecryptControl()}`;
  } else {
    right = `<span class="hidden-value">••••••</span> ${unit}`;
  }
  return `<div class="form-balance"><span>${label}</span><span>${right}</span></div>`;
}

function modalShell({ iconName, iconClass = "", title, sub, body, foot = "", busy = false }) {
  return `
    <div class="modal-overlay" data-modal-overlay>
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div class="modal-head">
          <span class="modal-icon ${iconClass}">${icon(iconName)}</span>
          <div class="modal-title-wrap">
            <div class="modal-title" id="modal-title">${title}</div>
            <div class="modal-sub">${sub}</div>
          </div>
          <button class="modal-close" type="button" data-action="modal-close" aria-label="Close" ${busy ? "disabled" : ""}>${icon("x")}</button>
        </div>
        <div class="modal-body">${body}</div>
        ${foot ? `<div class="modal-foot">${foot}</div>` : ""}
      </div>
    </div>`;
}

function vaultSelectOptions(selectedId, direction, disabled = false) {
  return VAULTS.map((v) => {
    const paused = direction === "deposit" ? isDepositPaused(v.id) : isRedeemPaused(v.id);
    const sel = v.id === selectedId ? "selected" : "";
    const dis = paused && v.id !== selectedId ? "disabled" : "";
    return `<option value="${v.id}" ${sel} ${dis}>${escapeHtml(v.name)}${paused ? " (paused)" : ""}</option>`;
  }).join("");
}

function buildDepositModal(m) {
  const vault = VAULT_MAP[m.vaultId] || VAULTS[0];
  const isMove = Boolean(m.moveFromRecordId);
  const title = isMove ? `Continue move into ${escapeHtml(vault.shortName)}` : `Deposit into ${escapeHtml(vault.shortName)}`;
  const sub = isMove ? "Final step · deposit claimed cUSDC" : "Confidential deposit · settles in a batch";
  const busy = Boolean(m.busy);

  if (m.success) {
    const s = m.success;
    const isMoveDeposit = Boolean(s.moveFromRecordId);
    const body = `
      <div class="modal-success">
        ${icon("check")}
        <div>
          <strong>${isMoveDeposit ? "Move deposit queued!" : "Deposit queued!"}</strong><br />
          Your encrypted join is in the batch. You do not hold shares yet — claim them after the batch settles.
        </div>
      </div>
      <div class="detail-list">
        <div class="detail-row"><span class="detail-label">${icon("layers")} Vault</span><span class="detail-value">${escapeHtml((VAULT_MAP[s.vaultId] || vault).name)}</span></div>
        <div class="detail-row"><span class="detail-label">${icon("coins")} Amount</span><span class="detail-value">${formatTokenAmount(BigInt(s.amount), 6, 2)} ${s.source === "usdc" ? "USDC" : "cUSDC"}</span></div>
        <div class="detail-row"><span class="detail-label">${icon("lock")} Privacy</span><span class="detail-value">${s.source === "usdc" ? "Amount public at shield" : "Encrypted end-to-end"}</span></div>
        <div class="detail-row"><span class="detail-label">${icon("clock")} Status</span><span class="detail-value">Queued · Batch #${escapeHtml(s.batchId)}</span></div>
      </div>
      <div class="callout callout-info">${icon("info")}<div>Track the batch in <strong>Activity</strong>. A keeper normally settles and claims for you; you can dispatch, settle or claim manually if needed.</div></div>`;
    const foot = `
      <button class="btn btn-primary" type="button" data-action="modal-view-activity">${icon("clock")} View activity</button>
      <button class="btn btn-ghost" type="button" data-action="modal-close">Done</button>`;
    return modalShell({ iconName: "layers", title, sub, body, foot });
  }

  if (busy) {
    const body = `
      <div class="detail-list">
        <div class="detail-row"><span class="detail-label">${icon("layers")} Vault</span><span class="detail-value">${escapeHtml(vault.name)}</span></div>
        <div class="detail-row"><span class="detail-label">${icon("coins")} Amount</span><span class="detail-value">${escapeHtml(m.amount || "0")} ${m.source === "usdc" ? "USDC" : "cUSDC"}</span></div>
        <div class="detail-row"><span class="detail-label">${icon("lock")} Privacy</span><span class="detail-value">${m.source === "usdc" ? "Shield is public, deposit encrypted" : "Encrypted end-to-end"}</span></div>
      </div>
      <div class="modal-progress"><span class="spinner"></span><span data-modal-stage>${escapeHtml(m.stage || "Working…")}</span></div>
      <div class="form-hint">Keep this window open. First encryption can take about 20 seconds in your browser.</div>`;
    const foot = `<button class="btn btn-primary btn-block" type="button" disabled><span class="spinner"></span> Working…</button>`;
    return modalShell({ iconName: "layers", title, sub, body, foot, busy: true });
  }

  const source = m.source === "cusdc" ? "cusdc" : "usdc";
  const alreadyShielded = source === "usdc" && Boolean(m.shielded);
  const sourceLocked = Boolean(m.lockSource || isMove || alreadyShielded);
  const vaultLocked = Boolean(m.lockVault || isMove);
  const usdcBal = knownUsdcBalance();
  const cusdcBal = knownCusdcBalance();
  const sourceBalance = source === "usdc" ? usdcBal : cusdcBal;
  const sharePrice = state.vaultMeta[m.vaultId]?.sharePrice;
  const estimate =
    sharePrice != null && parseAmountInput(m.amount).value != null
      ? `≈ ${formatUsd(Number(formatUnits(parseAmountInput(m.amount).value, 6)) * sharePrice)} in vault shares`
      : "Vault shares accrue yield; value is encrypted.";
  const vaultPaused = isDepositPaused(m.vaultId);
  const fromVault = m.fromVaultId ? VAULT_MAP[m.fromVaultId] : null;

  const body = `
    ${isMove && fromVault ? `<div class="callout callout-violet">${icon("move")}<div><strong>Continuing a private move</strong> from ${escapeHtml(fromVault.shortName)}. Only confidential cUSDC is used here — nothing is unshielded or made public.</div></div>` : ""}
    ${!vaultLocked ? `
    <div class="field">
      <div class="field-label"><span>Vault</span><span class="label-hint">Four-vault router group</span></div>
      <div class="select-wrap">
        <select class="select" id="deposit-vault">${vaultSelectOptions(m.vaultId, "deposit")}</select>
      </div>
      ${vaultPaused ? `<div class="form-hint is-warn">This vault's deposit batcher is paused. Choose another vault or wait for it to reopen.</div>` : ""}
    </div>` : `
    <div class="detail-list">
      <div class="detail-row"><span class="detail-label">${icon("layers")} Destination vault</span><span class="detail-value">${escapeHtml(vault.name)}</span></div>
    </div>`}

    <div class="field">
      <div class="field-label"><span>Deposit from</span><span class="label-hint">${alreadyShielded ? "Already shielded to cUSDC" : source === "usdc" ? "Shield public USDC first" : "Already confidential"}</span></div>
      <div class="segmented">
        <button class="segmented-btn ${source === "usdc" ? "is-active" : ""}" type="button" data-action="set-deposit-source" data-source="usdc" ${sourceLocked ? "disabled" : ""}>${icon("globe")} Public USDC</button>
        <button class="segmented-btn ${source === "cusdc" ? "is-active" : ""}" type="button" data-action="set-deposit-source" data-source="cusdc" ${sourceLocked ? "disabled" : ""}>${icon("lock")} cUSDC</button>
      </div>
      ${balanceLineHtml(
        source === "usdc" ? "Wallet balance" : "Confidential balance",
        sourceBalance,
        source === "usdc" ? "USDC" : "cUSDC",
        { encrypted: source === "cusdc" },
      )}
    </div>

    <div class="field">
      <div class="field-label"><span>Amount</span><span class="label-hint">${source === "usdc" ? "Shielded then deposited" : "Deposited encrypted"}</span></div>
      <div class="input-wrap">
        <input class="amount-input" id="deposit-amount" type="text" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${escapeHtml(m.amount || "")}" />
        <button class="max-btn" type="button" data-action="set-max" data-target="deposit">MAX</button>
        <span class="input-suffix">${source === "usdc" ? "USDC" : "cUSDC"}</span>
      </div>
      <div class="form-hint" data-deposit-estimate>${estimate}</div>
    </div>

    <div class="move-summary">
      <div class="summary-row"><span>Route</span><span>4-vault router · private</span></div>
      <div class="summary-row"><span>You receive</span><span>Vault shares (encrypted)</span></div>
      <div class="summary-row"><span>Settlement</span><span>Batch ~${fmtDuration(state.minBatchAge)} + claim</span></div>
    </div>

    ${alreadyShielded
      ? `<div class="callout callout-info">${icon("check")}<div><strong>Your USDC is already shielded.</strong> The first step succeeded earlier — continuing will only send the encrypted deposit, with no second shield transaction.</div></div>`
      : source === "usdc"
        ? `<div class="callout callout-warn">${icon("eye")}<div><strong>Shielding is public.</strong> The amount you shield is visible on-chain, and shielding right before depositing reveals its size. Deposit existing confidential cUSDC for full privacy.</div></div>`
        : `<div class="callout callout-info">${icon("lock")}<div><strong>Fully confidential.</strong> Your deposit amount and chosen vault are encrypted end-to-end and routed through the four-vault group.</div></div>`}

    ${m.error ? `<div class="form-error">${icon("alert")}<div>${escapeHtml(m.error)}</div></div>` : ""}`;

  const foot = `
    <button class="btn btn-ghost" type="button" data-action="modal-close">Cancel</button>
    <button class="btn btn-primary" type="button" data-action="modal-submit">
      ${icon(source === "usdc" && !alreadyShielded ? "shield" : "lock")} ${alreadyShielded ? "Deposit confidentially" : source === "usdc" ? "Shield & deposit" : "Deposit confidentially"}
    </button>`;
  return modalShell({ iconName: "layers", title, sub, body, foot });
}

function buildNoWalletModal() {
  const body = `
    <div class="callout callout-info">${icon("wallet")}<div>Install a browser wallet such as <strong>MetaMask</strong> or <strong>Rabby</strong>, then reload this page and connect to Ethereum Sepolia.</div></div>
    <div class="callout callout-violet">${icon("sparkles")}<div>No wallet handy? Try <strong>Demo mode</strong> to explore every flow with simulated funds and batches.</div></div>`;
  const foot = `
    <button class="btn btn-primary" type="button" data-action="try-demo-from-modal">${icon("play")} Try demo instead</button>
    <button class="btn btn-ghost" type="button" data-action="modal-close">Close</button>`;
  return modalShell({
    iconName: "wallet",
    title: "No browser wallet found",
    sub: "A standard EIP-1193 wallet is required for live transactions",
    body,
    foot,
  });
}

function buildRedeemModal(m) {
  const vault = VAULT_MAP[m.vaultId] || VAULTS[0];
  const isMove = Boolean(m.toVaultId);
  const toVault = isMove ? VAULT_MAP[m.toVaultId] : null;
  const title = isMove ? "Start a private move" : `Withdraw from ${escapeHtml(vault.shortName)}`;
  const sub = isMove
    ? `Redeem ${escapeHtml(vault.shortName)} shares · proceeds stay confidential`
    : "Confidential redemption · settles into cUSDC";
  const busy = Boolean(m.busy);

  if (m.success) {
    const s = m.success;
    const body = `
      <div class="modal-success">
        ${icon("check")}
        <div>
          <strong>${isMove ? "Move step 1 queued!" : "Withdrawal queued!"}</strong><br />
          Your encrypted redemption is in the batch. Claim the confidential cUSDC after the batch settles.
        </div>
      </div>
      <div class="detail-list">
        <div class="detail-row"><span class="detail-label">${icon("layers")} From vault</span><span class="detail-value">${escapeHtml(vault.name)}</span></div>
        ${isMove && toVault ? `<div class="detail-row"><span class="detail-label">${icon("move")} Move to</span><span class="detail-value">${escapeHtml(toVault.name)}</span></div>` : ""}
        <div class="detail-row"><span class="detail-label">${icon("coins")} Shares redeemed</span><span class="detail-value">${formatTokenAmount(BigInt(s.amount), 6, 2)} cShare</span></div>
        <div class="detail-row"><span class="detail-label">${icon("lock")} Payout</span><span class="detail-value">cUSDC (confidential)</span></div>
        <div class="detail-row"><span class="detail-label">${icon("clock")} Status</span><span class="detail-value">Queued · Batch #${escapeHtml(s.batchId)}</span></div>
      </div>
      <div class="callout ${isMove ? "callout-violet" : "callout-info"}">${icon(isMove ? "move" : "info")}<div>${
        isMove
          ? `After claiming cUSDC, continue the move into <strong>${escapeHtml(toVault?.shortName || "your destination")}</strong> from <strong>Pending moves</strong>. Nothing is unshielded.`
          : "Withdrawals return confidential <strong>cUSDC</strong>, not public USDC. Keep it private or unshield separately when you need public funds."
      }</div></div>`;
    const foot = `
      <button class="btn btn-primary" type="button" data-action="modal-view-activity">${icon("clock")} View activity</button>
      <button class="btn btn-ghost" type="button" data-action="modal-close">Done</button>`;
    return modalShell({ iconName: isMove ? "move" : "arrow-down", iconClass: "is-redeem", title, sub, body, foot });
  }

  if (busy) {
    const body = `
      <div class="detail-list">
        <div class="detail-row"><span class="detail-label">${icon("layers")} From vault</span><span class="detail-value">${escapeHtml(vault.name)}</span></div>
        ${isMove && toVault ? `<div class="detail-row"><span class="detail-label">${icon("move")} Move to</span><span class="detail-value">${escapeHtml(toVault.name)}</span></div>` : ""}
        <div class="detail-row"><span class="detail-label">${icon("coins")} Shares</span><span class="detail-value">${escapeHtml(m.amount || "0")} cShare</span></div>
        <div class="detail-row"><span class="detail-label">${icon("lock")} Payout</span><span class="detail-value">cUSDC (confidential)</span></div>
      </div>
      <div class="modal-progress"><span class="spinner"></span><span data-modal-stage>${escapeHtml(m.stage || "Working…")}</span></div>
      <div class="form-hint">Keep this window open. A first redemption may ask for up to 4 token approvals, then one router transaction.</div>`;
    const foot = `<button class="btn btn-primary btn-block" type="button" disabled><span class="spinner"></span> Working…</button>`;
    return modalShell({ iconName: isMove ? "move" : "arrow-down", iconClass: "is-redeem", title, sub, body, foot, busy: true });
  }

  const sharesBal = knownSharesBalance(m.vaultId);
  const sharePrice = state.vaultMeta[m.vaultId]?.sharePrice;
  const parsed = parseAmountInput(m.amount);
  const estimate =
    sharePrice != null && parsed.value != null
      ? `≈ ${formatUsd(Number(formatUnits(parsed.value, 6)) * sharePrice)} at current share price`
      : "Enter shares to see an estimated USDC value.";
  const redeemPaused = isRedeemPaused(m.vaultId);
  const destPaused = isMove ? isDepositPaused(m.toVaultId) : false;

  const body = `
    ${isMove && toVault ? `
    <div class="move-summary">
      <div class="summary-row"><span>From</span><span>${escapeHtml(vault.name)}</span></div>
      <div class="summary-row"><span>To</span><span>${escapeHtml(toVault.name)}</span></div>
      <div class="summary-row"><span>Privacy</span><span>Stays as cUSDC · no unshield</span></div>
    </div>` : `
    <div class="detail-list">
      <div class="detail-row"><span class="detail-label">${icon("layers")} Vault</span><span class="detail-value">${escapeHtml(vault.name)}</span></div>
      <div class="detail-row"><span class="detail-label">${icon("lock")} Payout</span><span class="detail-value">Confidential cUSDC</span></div>
    </div>`}

    <div class="field">
      <div class="field-label"><span>Shares to redeem</span><span class="label-hint">Amount in cShare</span></div>
      <div class="input-wrap">
        <input class="amount-input" id="withdraw-amount" type="text" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${escapeHtml(m.amount || "")}" />
        <button class="max-btn" type="button" data-action="set-max" data-target="withdraw">MAX</button>
        <span class="input-suffix">cShare</span>
      </div>
      ${balanceLineHtml(`${escapeHtml(vault.shortName)} shares`, sharesBal, "cShare", { encrypted: true })}
      <div class="form-hint" data-estimate="withdraw">${estimate}</div>
    </div>

    ${redeemPaused ? `<div class="callout callout-warn">${icon("alert")}<div>This vault's redemption batcher is paused right now. Try again when it reopens.</div></div>` : ""}
    ${destPaused ? `<div class="callout callout-warn">${icon("alert")}<div>The destination vault's deposit batcher is paused right now. Choose another destination or wait for it to reopen.</div></div>` : ""}

    <div class="move-summary">
      <div class="summary-row"><span>Route</span><span>4-vault router · private</span></div>
      <div class="summary-row"><span>You receive</span><span>cUSDC (encrypted)</span></div>
      <div class="summary-row"><span>Settlement</span><span>Batch ~${fmtDuration(state.minBatchAge)} + claim</span></div>
    </div>

    <div class="callout callout-warn">${icon("alert")}<div><strong>Wallet prompts:</strong> the first redemption from this group may ask for up to 4 token approvals (one per vault share token), followed by the redemption transaction.</div></div>
    ${isMove
      ? `<div class="callout callout-violet">${icon("route")}<div><strong>No public exit.</strong> The redeemed cUSDC is claimed confidentially and deposited straight into ${escapeHtml(toVault?.shortName || "the destination")}.</div></div>`
      : `<div class="callout callout-info">${icon("lock")}<div><strong>Confidential payout.</strong> Withdrawals return encrypted cUSDC, not public USDC. Unshield separately only when you need public funds.</div></div>`}
    ${m.error ? `<div class="form-error">${icon("alert")}<div>${escapeHtml(m.error)}</div></div>` : ""}`;

  const foot = `
    <button class="btn btn-ghost" type="button" data-action="modal-close">Cancel</button>
    <button class="btn btn-primary" type="button" data-action="modal-submit">
      ${icon(isMove ? "move" : "arrow-down")} ${isMove ? "Queue withdrawal & start move" : "Queue withdrawal"}
    </button>`;
  return modalShell({ iconName: isMove ? "move" : "arrow-down", iconClass: "is-redeem", title, sub, body, foot });
}

function buildUnshieldModal(m) {
  const title = "Unshield cUSDC to USDC";
  const sub = "Two-phase exit · amount becomes public";
  const busy = Boolean(m.busy);

  if (m.success) {
    const s = m.success;
    const body = `
      <div class="modal-success">
        ${icon("check")}
        <div>
          <strong>Unshield complete!</strong><br />
          ${s.amount ? `<strong>${formatTokenAmount(BigInt(s.amount), 6, 2)} USDC</strong> is now public in your wallet.` : "Your public USDC has arrived in your wallet."}
        </div>
      </div>
      <div class="callout callout-warn">${icon("eye")}<div>Unshielding reveals the amount on-chain. Your remaining confidential balances stay encrypted.</div></div>`;
    const foot = `<button class="btn btn-primary" type="button" data-action="modal-close">Done</button>`;
    return modalShell({ iconName: "unlock", title, sub, body, foot });
  }

  if (busy) {
    const body = `
      <div class="detail-list">
        <div class="detail-row"><span class="detail-label">${icon("lock")} From</span><span class="detail-value">Confidential cUSDC</span></div>
        <div class="detail-row"><span class="detail-label">${icon("globe")} To</span><span class="detail-value">Public USDC</span></div>
        ${m.amount ? `<div class="detail-row"><span class="detail-label">${icon("coins")} Amount</span><span class="detail-value">${escapeHtml(m.amount)} cUSDC</span></div>` : ""}
      </div>
      <div class="modal-progress"><span class="spinner"></span><span data-modal-stage>${escapeHtml(m.stage || "Working…")}</span></div>
      <div class="form-hint">Unshielding takes two transactions: request the unwrap, wait for public decryption, then finalize it. Keep this window open.</div>`;
    const foot = `<button class="btn btn-primary btn-block" type="button" disabled><span class="spinner"></span> Working…</button>`;
    return modalShell({ iconName: "unlock", title, sub, body, foot, busy: true });
  }

  const cusdcBal = knownCusdcBalance();
  const body = `
    ${state.pendingUnshield ? `<div class="callout callout-warn">${icon("alert")}<div><strong>Interrupted unshield found.</strong> A previous unwrap request did not finish finalizing. Resume it to receive your public USDC.</div></div>
    <button class="btn btn-outline btn-block" type="button" data-action="resume-unshield">${icon("refresh")} Resume pending unshield</button>` : ""}
    <div class="field">
      <div class="field-label"><span>Amount to unshield</span><span class="label-hint">Confidential → public</span></div>
      <div class="input-wrap">
        <input class="amount-input" id="unshield-amount" type="text" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${escapeHtml(m.amount || "")}" />
        <button class="max-btn" type="button" data-action="set-max" data-target="unshield">MAX</button>
        <span class="input-suffix">cUSDC</span>
      </div>
      ${balanceLineHtml("Confidential balance", cusdcBal, "cUSDC", { encrypted: true })}
    </div>
    <div class="callout callout-warn">${icon("eye")}<div><strong>Unshielding is public.</strong> The finalized amount is revealed on-chain. Only unshield when you need public USDC — keep funds as cUSDC to preserve privacy.</div></div>
    <div class="callout callout-info">${icon("info")}<div><strong>Two transactions:</strong> 1) request unwrap, 2) finalize after the amount is publicly decrypted. The SDK guides both steps.</div></div>
    ${m.error ? `<div class="form-error">${icon("alert")}<div>${escapeHtml(m.error)}</div></div>` : ""}`;
  const foot = `
    <button class="btn btn-ghost" type="button" data-action="modal-close">Cancel</button>
    <button class="btn btn-primary" type="button" data-action="modal-submit">${icon("unlock")} Unshield to USDC</button>`;
  return modalShell({ iconName: "unlock", title, sub, body, foot });
}

function renderModal() {
  const root = $("#modal-root");
  if (!root) return;
  if (!state.modal) {
    root.innerHTML = "";
    document.body.classList.remove("modal-open");
    return;
  }
  const m = state.modal;
  let html = "";
  if (m.type === "deposit") html = buildDepositModal(m);
  else if (m.type === "redeem") html = buildRedeemModal(m);
  else if (m.type === "unshield") html = buildUnshieldModal(m);
  else if (m.type === "no-wallet") html = buildNoWalletModal();
  root.innerHTML = html;
  document.body.classList.add("modal-open");
}

function openModal(modal, { focus = true } = {}) {
  state.modal = modal;
  renderModal();
  if (focus) {
    setTimeout(() => {
      const input = $("#modal-root .amount-input");
      if (input) {
        input.focus();
        try {
          input.setSelectionRange(input.value.length, input.value.length);
        } catch {
          /* ignore */
        }
      }
    }, 40);
  }
}

function closeModal(force = false) {
  if (state.modal?.busy && !force) return;
  state.modal = null;
  renderModal();
}

function openNoWalletModal() {
  openModal({ type: "no-wallet" }, { focus: false });
}

function openDepositModal(vaultId = "hy", opts = {}) {
  if (!state.demo && !state.wallet.address) {
    toast("Connect a wallet or try demo mode to deposit.", "warning");
    return;
  }
  if (!state.demo && isDepositPaused(vaultId)) {
    toast("This vault's deposit batcher is paused right now.", "error");
    return;
  }
  openModal({
    type: "deposit",
    vaultId,
    source: opts.source || "usdc",
    amount: opts.amount || "",
    moveFromRecordId: opts.moveFromRecordId || null,
    fromVaultId: opts.fromVaultId || null,
    lockVault: Boolean(opts.lockVault),
    lockSource: Boolean(opts.lockSource),
    busy: false,
    error: null,
    success: null,
    stage: null,
    canRetry: true,
  });
}

function openWithdrawModal(vaultId = "hy") {
  if (!state.demo && !state.wallet.address) {
    toast("Connect a wallet or try demo mode to withdraw.", "warning");
    return;
  }
  if (!state.demo && isRedeemPaused(vaultId)) {
    toast("This vault's redemption batcher is paused right now.", "error");
    return;
  }
  openModal({
    type: "redeem",
    vaultId,
    toVaultId: null,
    amount: "",
    busy: false,
    error: null,
    success: null,
    stage: null,
    canRetry: true,
  });
}

function openUnshieldModal() {
  if (!state.demo && !state.wallet.address) {
    toast("Connect a wallet or try demo mode to unshield.", "warning");
    return;
  }
  openModal({
    type: "unshield",
    amount: "",
    busy: false,
    error: null,
    success: null,
    stage: null,
    canRetry: true,
  });
}

/* ==========================================================================
   Deposit / redeem / unshield flows
   ========================================================================== */

function setModalStage(text) {
  if (!state.modal) return;
  state.modal.stage = text;
  const el = document.querySelector("[data-modal-stage]");
  if (el) el.textContent = text;
}

function validateDepositInput(m) {
  const parsed = parseAmountInput(m.amount);
  if (parsed.error) return { error: parsed.error };
  if (!VAULT_MAP[m.vaultId]) return { error: "Choose a vault." };
  if (!state.demo && isDepositPaused(m.vaultId)) {
    return { error: "This vault is not accepting deposits right now." };
  }
  const bal = m.source === "usdc" ? knownUsdcBalance() : knownCusdcBalance();
  if (bal != null && bal < parsed.value) {
    if (m.source === "usdc") {
      return {
        error:
          "Amount exceeds your public USDC balance." +
          (state.demo ? " Use the faucet to mint test USDC." : ""),
      };
    }
    return { error: "Amount exceeds your confidential cUSDC balance." };
  }
  return { amount: parsed.value };
}

function validateRedeemInput(m) {
  const parsed = parseAmountInput(m.amount);
  if (parsed.error) return { error: parsed.error };
  if (!VAULT_MAP[m.vaultId]) return { error: "Choose a vault." };
  if (m.toVaultId && m.toVaultId === m.vaultId) {
    return { error: "Choose a different destination vault." };
  }
  if (!state.demo && isRedeemPaused(m.vaultId)) {
    return { error: "This vault's redemption batcher is paused right now." };
  }
  if (m.toVaultId && !state.demo && isDepositPaused(m.toVaultId)) {
    return { error: "The destination vault's deposit batcher is paused right now." };
  }
  const bal = knownSharesBalance(m.vaultId);
  if (bal != null && bal < parsed.value) {
    return {
      error: state.demo
        ? "Amount exceeds your simulated shares in this vault."
        : "Amount exceeds your shares in this vault.",
    };
  }
  return { amount: parsed.value };
}

function validateUnshieldInput(m) {
  const parsed = parseAmountInput(m.amount);
  if (parsed.error) return { error: parsed.error };
  const bal = knownCusdcBalance();
  if (bal != null && bal < parsed.value) {
    return {
      error: state.demo
        ? "Amount exceeds your simulated cUSDC balance."
        : "Amount exceeds your confidential cUSDC balance.",
    };
  }
  return { amount: parsed.value };
}

async function buildRecordFromOutcome({
  type,
  vaultId,
  amount,
  source = null,
  toVaultId = null,
  txHashes = [],
  batches = [],
}) {
  const legs = (batches || []).map((b) => ({
    vaultId: b.vaultId,
    chainId: Number(b.chainId) || CHAIN_ID,
    batcher: b.batcher,
    batchId: String(b.batchId),
  }));
  if (!legs.length) throw new Error("The SDK did not return any batch legs.");
  const chosen = legs.find((l) => l.vaultId === vaultId) || legs[0];
  const id = uid();
  let batch = null;
  try {
    const { vaults: vr } = ensureReadSdk();
    batch = normalizeBatch(await vr.readBatch(toBatchRef(chosen), state.wallet.address));
  } catch (err) {
    console.warn("Initial readBatch failed", err);
  }
  if (!batch) {
    const nowSec = String(Math.floor(Date.now() / 1000));
    batch = {
      state: "pending",
      actions: ["quit"],
      createdAt: nowSec,
      dispatchableAt: null,
      dispatchedAt: null,
      cancelsAt: null,
      nextChangeAt: null,
      paused: false,
      observedAt: nowSec,
      exchangeRate: null,
    };
  }
  const record = {
    id,
    type,
    vaultId,
    amount: String(amount),
    source,
    createdAt: Date.now(),
    account: state.wallet.address,
    legs,
    chosenLeg: { chainId: chosen.chainId, batcher: chosen.batcher, batchId: chosen.batchId },
    txHashes: dedupe(txHashes),
    batch,
    claimed: false,
    refunded: false,
    completed: false,
    moveInCreated: false,
    moveInRecordId: null,
  };
  if (toVaultId) record.toVaultId = toVaultId;
  if (type === "move_out") record.moveId = id;
  return record;
}

function nextDemoBatchBase() {
  let max = 0;
  for (const record of getDemo().activity || []) {
    for (const leg of record.legs || []) {
      const n = Number(leg.batchId) || 0;
      if (n > max) max = n;
    }
  }
  return max + 1;
}

function createDemoRecord({ type, vaultId, amount, source = null, toVaultId = null }) {
  const d = getDemo();
  const now = Date.now();
  const nowSec = Math.floor(now / 1000);
  const direction = type === "redeem" || type === "move_out" ? "redeem" : "deposit";
  const base = nextDemoBatchBase();
  const legs = VAULTS.map((v, i) => ({
    vaultId: v.id,
    chainId: CHAIN_ID,
    batcher: direction === "deposit" ? v.depositBatcher : v.redeemBatcher,
    batchId: String(base + i),
  }));
  const chosen = legs.find((l) => l.vaultId === vaultId) || legs[0];
  const id = uid();
  const record = {
    id,
    type,
    vaultId,
    amount: String(amount),
    source,
    createdAt: now,
    account: DEMO_ADDRESS,
    legs,
    chosenLeg: { chainId: chosen.chainId, batcher: chosen.batcher, batchId: chosen.batchId },
    txHashes: [],
    batch: {
      state: "pending",
      actions: ["quit"],
      createdAt: String(nowSec),
      dispatchableAt: String(nowSec + 2),
      dispatchedAt: null,
      cancelsAt: null,
      nextChangeAt: String(nowSec + 2),
      paused: false,
      observedAt: String(nowSec),
      exchangeRate: null,
    },
    claimed: false,
    refunded: false,
    completed: false,
    moveInCreated: false,
    moveInRecordId: null,
    demo: true,
  };
  if (toVaultId) record.toVaultId = toVaultId;
  if (type === "move_out") record.moveId = id;
  return record;
}

async function demoExecuteDeposit(m, amount) {
  const d = getDemo();
  if (m.source === "usdc") {
    if (BigInt(d.usdc) < amount) {
      throw new Error("Insufficient demo USDC. Use the faucet to mint test USDC.");
    }
    setModalStage("Demo · Shielding public USDC into cUSDC…");
    await sleep(650);
    setModalStage("Demo · Encrypting your deposit amount in the browser (simulated)…");
    await sleep(900);
  } else {
    if (BigInt(d.cUsdc) < amount) throw new Error("Insufficient demo cUSDC.");
    setModalStage("Demo · Encrypting your deposit amount in the browser (simulated)…");
    await sleep(1000);
  }
  setModalStage("Demo · Submitting the encrypted join to the four-vault router…");
  await sleep(650);
  if (m.source === "usdc") d.usdc = String(BigInt(d.usdc) - amount);
  else d.cUsdc = String(BigInt(d.cUsdc) - amount);
  const record = createDemoRecord({
    type: m.moveFromRecordId ? "move_in" : "deposit",
    vaultId: m.vaultId,
    amount,
    source: m.source,
    toVaultId: m.toVaultId,
  });
  if (m.moveFromRecordId) {
    record.originMoveRecordId = m.moveFromRecordId;
    const origin = d.activity.find((r) => r.id === m.moveFromRecordId);
    if (origin) {
      origin.moveInCreated = true;
      origin.moveInRecordId = record.id;
    }
  }
  d.activity.unshift(record);
  saveDemo();
  syncDemoActivity();
  m.busy = false;
  m.stage = null;
  m.success = {
    kind: "deposit",
    recordId: record.id,
    batchId: record.chosenLeg.batchId,
    vaultId: m.vaultId,
    amount: String(amount),
    source: m.source,
    moveFromRecordId: m.moveFromRecordId,
    toVaultId: m.toVaultId,
  };
  renderAll();
  renderModal();
  toast(
    m.moveFromRecordId
      ? "Demo move deposit queued. Claim your shares in Activity."
      : "Demo deposit queued. Claim your shares in Activity.",
    "success",
  );
}

async function demoExecuteRedeem(m, amount) {
  const d = getDemo();
  const bal = BigInt(d.shares?.[m.vaultId] || "0");
  if (bal < amount) throw new Error("Insufficient demo shares in this vault.");
  setModalStage("Demo · Checking router operator approvals (up to 4 prompts in live mode)…");
  await sleep(750);
  setModalStage("Demo · Encrypting your withdrawal amount in the browser (simulated)…");
  await sleep(900);
  setModalStage("Demo · Submitting the encrypted redemption to the four-vault router…");
  await sleep(650);
  d.shares[m.vaultId] = String(bal - amount);
  const record = createDemoRecord({
    type: m.toVaultId ? "move_out" : "redeem",
    vaultId: m.vaultId,
    amount,
    toVaultId: m.toVaultId,
  });
  d.activity.unshift(record);
  if (m.toVaultId) state.moveForm.amount = "";
  saveDemo();
  syncDemoActivity();
  m.busy = false;
  m.stage = null;
  m.success = {
    kind: m.toVaultId ? "move" : "redeem",
    recordId: record.id,
    batchId: record.chosenLeg.batchId,
    vaultId: m.vaultId,
    toVaultId: m.toVaultId,
    amount: String(amount),
  };
  renderAll();
  renderModal();
  toast(
    m.toVaultId
      ? "Demo move step 1 queued. Claim cUSDC in Activity to continue."
      : "Demo withdrawal queued. Claim cUSDC in Activity.",
    "success",
  );
}

async function demoExecuteUnshield(m, amount, resumeHash = null) {
  const d = getDemo();
  if (resumeHash) {
    setModalStage("Demo · Resuming the pending unshield…");
    await sleep(900);
  } else {
    if (BigInt(d.cUsdc) < amount) throw new Error("Insufficient demo cUSDC.");
    setModalStage("Demo · Step 1 of 2 — Requesting unwrap. Confirm in your wallet…");
    await sleep(800);
    setModalStage("Demo · Waiting for the amount to be publicly decrypted…");
    await sleep(900);
    setModalStage("Demo · Step 2 of 2 — Finalizing unshield. Confirm in your wallet…");
    await sleep(800);
    d.cUsdc = String(BigInt(d.cUsdc) - amount);
    d.usdc = String(BigInt(d.usdc) + amount);
  }
  saveDemo();
  syncDemoActivity();
  m.busy = false;
  m.stage = null;
  m.success = { kind: "unshield", amount: resumeHash ? null : String(amount) };
  renderAll();
  renderModal();
  toast("Demo unshield complete. USDC is now public in your simulated wallet.", "success");
}

async function startDepositFlow() {
  const m = state.modal;
  if (!m || m.type !== "deposit" || m.busy) return;
  if (!(await requireReady())) {
    m.error = "Connect a wallet on Sepolia to continue.";
    renderModal();
    return;
  }
  const validated = validateDepositInput(m);
  if (validated.error) {
    m.error = validated.error;
    renderModal();
    return;
  }
  m.error = null;
  m.canRetry = true;
  m.busy = true;
  m.startedAt = Date.now();
  m.stage = state.demo
    ? "Demo · Preparing your confidential deposit…"
    : m.source === "usdc" && !m.shielded
      ? "Step 1 of 2 — Shielding public USDC. Confirm in your wallet…"
      : "Checking your encrypted balance — confirm the signature request if prompted…";
  renderModal();
  if (state.demo) {
    try {
      await demoExecuteDeposit(m, validated.amount);
    } catch (err) {
      m.busy = false;
      m.stage = null;
      m.error = describeError(err);
      renderModal();
    }
    return;
  }

  const amount = validated.amount;
  const vaultId = m.vaultId;
  const source = m.source;
  const hashes = [];
  try {
    const ctx = await ensureConnectedCtx();
    if (source === "usdc" && !m.shielded) {
      setModalStage("Step 1 of 2 — Shielding public USDC. Confirm in your wallet…");
      const shieldRes = await ctx.wrapped.shield(amount, {
        onShieldSubmitted: (hash) => {
          if (hash) hashes.push(hash);
          setModalStage("Step 1 of 2 — Shield submitted. Waiting for confirmation…");
        },
      });
      if (shieldRes?.txHash) hashes.push(shieldRes.txHash);
      m.shielded = true;
      refreshPublicUsdc().catch(() => {});
      setModalStage(
        "Step 2 of 2 — Encrypting your deposit amount in the browser. First use can take ~20 seconds…",
      );
    } else if (source === "usdc") {
      setModalStage(
        "USDC is already shielded — encrypting your deposit amount in the browser. First use can take ~20 seconds…",
      );
    } else {
      setModalStage(
        "Encrypting your deposit amount in the browser. First use can take ~20 seconds…",
      );
    }
    const skip =
      source === "usdc" ||
      (state.portfolio.decrypted &&
        state.portfolio.cUsdc != null &&
        state.portfolio.cUsdc >= amount);
    const outcome = await ctx.vaults.deposit(
      GROUP,
      { vaultId, amount },
      {
        skipBalanceCheck: skip,
        onJoinSubmitted: (hash) => {
          if (hash) hashes.push(hash);
          setModalStage("Deposit submitted. Waiting for the batch join to be confirmed…");
        },
      },
    );
    setModalStage("Confirmed! Saving your batch legs…");
    const record = await buildRecordFromOutcome({
      type: m.moveFromRecordId ? "move_in" : "deposit",
      vaultId,
      amount,
      source,
      txHashes: dedupe([...hashes, ...(outcome.txHashes || [])]),
      batches: outcome.batches,
    });
    if (m.moveFromRecordId) {
      record.originMoveRecordId = m.moveFromRecordId;
      const origin = state.activity.find((r) => r.id === m.moveFromRecordId);
      if (origin) {
        origin.moveInCreated = true;
        origin.moveInRecordId = record.id;
      }
    }
    state.activity.unshift(record);
    persistActivity();
    if (source === "usdc") {
      if (state.portfolio.usdc != null) {
        state.portfolio.usdc = state.portfolio.usdc > amount ? state.portfolio.usdc - amount : 0n;
      }
    } else if (state.portfolio.decrypted && state.portfolio.cUsdc != null) {
      state.portfolio.cUsdc =
        state.portfolio.cUsdc > amount ? state.portfolio.cUsdc - amount : 0n;
    }
    refreshPublicUsdc().catch(() => {});
    m.busy = false;
    m.stage = null;
    m.success = {
      kind: "deposit",
      recordId: record.id,
      batchId: record.chosenLeg.batchId,
      vaultId,
      amount: String(amount),
      source,
      moveFromRecordId: m.moveFromRecordId,
      toVaultId: m.toVaultId,
    };
    renderAll();
    renderModal();
    toast(
      m.moveFromRecordId
        ? "Move deposit queued. Claim your shares after the batch settles."
        : "Deposit queued. Claim your shares after the batch settles.",
      "success",
    );
  } catch (err) {
    console.error(err);
    m.busy = false;
    m.stage = null;
    const baseError = describeError(err);
    m.error =
      source === "usdc" && m.shielded && !isUnconfirmedJoin(err)
        ? `${baseError} Your USDC is already shielded as cUSDC — retry to finish the deposit without shielding again.`
        : baseError;
    m.canRetry = !isUnconfirmedJoin(err);
    renderModal();
  }
}

async function startRedeemFlow() {
  const m = state.modal;
  if (!m || m.type !== "redeem" || m.busy) return;
  if (!(await requireReady())) {
    m.error = "Connect a wallet on Sepolia to continue.";
    renderModal();
    return;
  }
  const validated = validateRedeemInput(m);
  if (validated.error) {
    m.error = validated.error;
    renderModal();
    return;
  }
  m.error = null;
  m.canRetry = true;
  m.busy = true;
  m.startedAt = Date.now();
  m.stage = state.demo
    ? "Demo · Preparing your confidential redemption…"
    : "Confirm any decryption/approval prompts, then the redemption transaction in your wallet…";
  renderModal();
  if (state.demo) {
    try {
      await demoExecuteRedeem(m, validated.amount);
    } catch (err) {
      m.busy = false;
      m.stage = null;
      m.error = describeError(err);
      renderModal();
    }
    return;
  }

  const amount = validated.amount;
  const vaultId = m.vaultId;
  const toVaultId = m.toVaultId || null;
  try {
    const ctx = await ensureConnectedCtx();
    const skip =
      state.portfolio.decrypted &&
      state.portfolio.shares?.[vaultId] != null &&
      state.portfolio.shares[vaultId] >= amount;
    const outcome = await ctx.vaults.redeem(
      GROUP,
      { vaultId, amount },
      {
        skipBalanceCheck: Boolean(skip),
        onJoinSubmitted: (hash) => {
          setModalStage(
            "Redemption submitted. Waiting for the batch join to be confirmed…",
          );
        },
      },
    );
    setModalStage("Confirmed! Saving your batch legs…");
    const record = await buildRecordFromOutcome({
      type: toVaultId ? "move_out" : "redeem",
      vaultId,
      amount,
      toVaultId,
      txHashes: outcome.txHashes || [],
      batches: outcome.batches,
    });
    state.activity.unshift(record);
    persistActivity();
    if (state.portfolio.decrypted && state.portfolio.shares?.[vaultId] != null) {
      state.portfolio.shares[vaultId] =
        state.portfolio.shares[vaultId] > amount
          ? state.portfolio.shares[vaultId] - amount
          : 0n;
    }
    if (toVaultId) state.moveForm.amount = "";
    m.busy = false;
    m.stage = null;
    m.success = {
      kind: toVaultId ? "move" : "redeem",
      recordId: record.id,
      batchId: record.chosenLeg.batchId,
      vaultId,
      toVaultId,
      amount: String(amount),
    };
    renderAll();
    renderModal();
    toast(
      toVaultId
        ? "Move step 1 queued. Claim cUSDC in Activity to continue."
        : "Withdrawal queued. Claim cUSDC after the batch settles.",
      "success",
    );
  } catch (err) {
    console.error(err);
    m.busy = false;
    m.stage = null;
    m.error = describeError(err);
    m.canRetry = !isUnconfirmedJoin(err);
    renderModal();
  }
}

async function startUnshieldFlow({ resumeHash = null } = {}) {
  const m = state.modal;
  if (!m || m.type !== "unshield" || m.busy) return;
  if (!(await requireReady())) {
    m.error = "Connect a wallet on Sepolia to continue.";
    renderModal();
    return;
  }
  let amount = null;
  if (!resumeHash) {
    const validated = validateUnshieldInput(m);
    if (validated.error) {
      m.error = validated.error;
      renderModal();
      return;
    }
    amount = validated.amount;
  }
  m.error = null;
  m.canRetry = true;
  m.busy = true;
  m.startedAt = Date.now();
  m.stage = state.demo
    ? "Demo · Preparing your unshield…"
    : resumeHash
      ? "Resuming pending unshield — waiting for public decryption…"
      : "Step 1 of 2 — Requesting unwrap. Confirm any decryption prompt and the transaction in your wallet…";
  renderModal();
  if (state.demo) {
    try {
      await demoExecuteUnshield(m, amount, resumeHash);
    } catch (err) {
      m.busy = false;
      m.stage = null;
      m.error = describeError(err);
      renderModal();
    }
    return;
  }

  try {
    const ctx = await ensureConnectedCtx();
    const callbacks = {
      onUnwrapSubmitted: () => {
        setModalStage(
          "Step 1 of 2 — Unwrap request submitted. Waiting for confirmation and public decryption…",
        );
      },
      onFinalizing: () => {
        setModalStage(
          "Waiting for the public decryption proof, then Step 2 of 2 — finalizing unshield. Confirm in your wallet…",
        );
      },
      onFinalizeSubmitted: () => {
        setModalStage(
          "Step 2 of 2 — Finalize transaction submitted. Waiting for confirmation…",
        );
      },
    };
    let finalizedAmount = amount;
    try {
      if (resumeHash) {
        await ctx.wrapped.resumeUnshield(resumeHash, callbacks);
        state.pendingUnshield = null;
        finalizedAmount = null;
      } else {
        const skip =
          state.portfolio.decrypted &&
          state.portfolio.cUsdc != null &&
          state.portfolio.cUsdc >= amount;
        await ctx.wrapped.unshield(amount, { skipBalanceCheck: Boolean(skip), ...callbacks });
      }
    } catch (err) {
      if (!isUnshieldAlreadyFinalized(err)) throw err;
      state.pendingUnshield = null;
      finalizedAmount = null;
    }
    if (finalizedAmount != null && state.portfolio.decrypted && state.portfolio.cUsdc != null) {
      state.portfolio.cUsdc =
        state.portfolio.cUsdc > finalizedAmount
          ? state.portfolio.cUsdc - finalizedAmount
          : 0n;
    } else if (state.portfolio.decrypted) {
      state.portfolio.cUsdc = null;
    }
    await refreshPublicUsdc().catch(() => {});
    m.busy = false;
    m.stage = null;
    m.success = {
      kind: "unshield",
      amount: finalizedAmount != null ? String(finalizedAmount) : null,
    };
    renderAll();
    renderModal();
    toast("Unshield complete. USDC is now public in your wallet.", "success");
  } catch (err) {
    console.error(err);
    m.busy = false;
    m.stage = null;
    m.error = describeError(err);
    m.canRetry = true;
    await refreshPendingUnshield().catch(() => {});
    renderModal();
  }
}

/* ==========================================================================
   Batch lifecycle actions
   ========================================================================== */

function isRecordDone(record) {
  if (record.refunded) return true;
  if (record.type === "move_out") return Boolean(record.moveInCreated);
  return Boolean(record.completed || record.claimed);
}

function activeRecordCount() {
  return state.activity.filter((r) => !isRecordDone(r)).length;
}

function claimAmount(record) {
  const amount = BigInt(record.amount || "0");
  const er = record.batch?.exchangeRate;
  if (er?.rate != null && er?.decimals != null) {
    try {
      return (amount * BigInt(er.rate)) / 10n ** BigInt(er.decimals);
    } catch {
      return amount;
    }
  }
  return amount;
}

function restoreOriginMove(record, list) {
  if (record.type !== "move_in" || !record.originMoveRecordId) return;
  const origin = (list || []).find((r) => r.id === record.originMoveRecordId);
  if (!origin) return;
  origin.moveInCreated = false;
  origin.moveInRecordId = null;
  origin.claimed = true;
}

async function handleClaim(record) {
  if (!record || state.busyAction) return;
  if (state.demo) {
    const d = getDemo();
    const payout = claimAmount(record);
    if (record.type === "deposit" || record.type === "move_in") {
      d.shares[record.vaultId] = String(BigInt(d.shares[record.vaultId] || "0") + payout);
    } else {
      d.cUsdc = String(BigInt(d.cUsdc || "0") + payout);
    }
    record.claimed = true;
    if (record.type !== "move_out") record.completed = true;
    record.batch = { ...(record.batch || {}), actions: (record.batch?.actions || []).filter((a) => a !== "claim") };
    saveDemo();
    syncDemoActivity();
    renderAll();
    toast(
      record.type === "move_out"
        ? "Demo cUSDC claimed. Continue the move from Pending moves."
        : `Demo claimed ${formatTokenAmount(payout, 6, 2)} ${
            record.type === "redeem" ? "cUSDC" : "cShare"
          }.`,
      "success",
    );
    return;
  }
  if (!(await requireReady())) return;
  state.busyAction = { recordId: record.id, action: "claim" };
  renderAll();
  try {
    const ctx = await ensureConnectedCtx();
    await ctx.vaults.claim(toBatchRef(record.chosenLeg), state.wallet.address);
    const payout = claimAmount(record);
    record.claimed = true;
    if (record.type !== "move_out") record.completed = true;
    record.batch = {
      ...(record.batch || {}),
      actions: (record.batch?.actions || []).filter((a) => a !== "claim"),
    };
    state.portfolio.decrypted = false;
    persistActivity();
    toast(
      record.type === "move_out"
        ? "cUSDC claimed. Continue the move from Pending moves, then decrypt balances to refresh."
        : `Claimed ${formatTokenAmount(payout, 6, 2)} ${
            record.type === "redeem" ? "cUSDC" : "vault shares"
          }. Decrypt balances to refresh your position.`,
      "success",
    );
  } catch (err) {
    console.error(err);
    if (err?.code !== 4001) toast(describeError(err), "error");
  } finally {
    state.busyAction = null;
    renderAll();
  }
}

async function handleQuit(record) {
  if (!record || state.busyAction) return;
  const amount = BigInt(record.amount || "0");
  if (state.demo) {
    const d = getDemo();
    if (record.type === "deposit" || record.type === "move_in") {
      d.cUsdc = String(BigInt(d.cUsdc || "0") + amount);
    } else {
      d.shares[record.vaultId] = String(BigInt(d.shares[record.vaultId] || "0") + amount);
    }
    record.refunded = true;
    record.completed = true;
    record.canceledByUser = true;
    record.batch = { ...(record.batch || {}), actions: [] };
    restoreOriginMove(record, d.activity);
    saveDemo();
    syncDemoActivity();
    renderAll();
    toast("Demo canceled. Funds returned to your confidential balance.", "success");
    return;
  }
  if (!(await requireReady())) return;
  state.busyAction = { recordId: record.id, action: "quit" };
  renderAll();
  try {
    const ctx = await ensureConnectedCtx();
    const errors = [];
    for (const leg of record.legs || []) {
      try {
        await ctx.vaults.quit(toBatchRef(leg));
      } catch (err) {
        errors.push(err);
      }
    }
    if (errors.length) {
      toast(
        `Canceled ${(record.legs || []).length - errors.length} of ${(record.legs || []).length} legs. ${describeError(errors[0])}`,
        "error",
      );
      await refreshActivityBatches().catch(() => {});
    } else {
      record.refunded = true;
      record.completed = true;
      record.canceledByUser = true;
      record.batch = { ...(record.batch || {}), actions: [] };
      restoreOriginMove(record, state.activity);
      state.portfolio.decrypted = false;
      persistActivity();
      toast(
        record.type === "deposit" || record.type === "move_in"
          ? "Canceled. Funds returned to your confidential cUSDC balance. Decrypt balances to refresh."
          : "Canceled. Shares returned to your confidential balance. Decrypt balances to refresh.",
        "success",
      );
    }
  } catch (err) {
    console.error(err);
    if (err?.code !== 4001) toast(describeError(err), "error");
  } finally {
    state.busyAction = null;
    renderAll();
  }
}

async function handleDispatch(record) {
  if (!record || state.busyAction) return;
  if (state.demo) {
    const nowSec = Math.floor(Date.now() / 1000);
    record.batch = {
      ...(record.batch || {}),
      state: "dispatched",
      actions: ["finalize"],
      dispatchedAt: String(nowSec),
      cancelsAt: String(nowSec + 1800),
      nextChangeAt: String(nowSec + 1800),
      paused: false,
    };
    saveDemo();
    renderAll();
    toast("Demo batch dispatched. It is now processing and can be settled.", "success");
    return;
  }
  if (!(await requireReady())) return;
  state.busyAction = { recordId: record.id, action: "dispatch" };
  renderAll();
  try {
    const ctx = await ensureConnectedCtx();
    await ctx.vaults.dispatch({ chainId: CHAIN_ID, batcher: record.chosenLeg.batcher });
    const { vaults: vr } = ensureReadSdk();
    try {
      record.batch = normalizeBatch(
        await vr.readBatch(toBatchRef(record.chosenLeg), state.wallet.address),
      );
    } catch {
      record.batch = {
        ...(record.batch || {}),
        state: "dispatched",
        actions: ["finalize"],
      };
    }
    persistActivity();
    toast("Batch dispatched. It is now processing.", "success");
  } catch (err) {
    console.error(err);
    if (err?.code !== 4001) toast(describeError(err), "error");
  } finally {
    state.busyAction = null;
    renderAll();
  }
}

async function handleFinalize(record) {
  if (!record || state.busyAction) return;
  if (state.demo) {
    const nowSec = Math.floor(Date.now() / 1000);
    const cancelsAt = Number(record.batch?.cancelsAt || 0);
    if (cancelsAt > 0 && cancelsAt <= nowSec) {
      record.batch = {
        ...(record.batch || {}),
        state: "canceled",
        actions: ["quit"],
        nextChangeAt: null,
      };
      saveDemo();
      renderAll();
      toast("Demo batch canceled past the settlement window. Get your funds back.", "warning");
      return;
    }
    record.batch = {
      ...(record.batch || {}),
      state: "finalized",
      actions: ["claim"],
      cancelsAt: record.batch?.cancelsAt || String(nowSec + 1800),
      nextChangeAt: null,
      exchangeRate: { rate: "1000000", decimals: 6 },
    };
    saveDemo();
    renderAll();
    toast("Demo batch settled at a single exchange rate. Claim your payout.", "success");
    return;
  }
  if (!(await requireReady())) return;
  state.busyAction = { recordId: record.id, action: "finalize" };
  renderAll();
  try {
    const ctx = await ensureConnectedCtx();
    await ctx.vaults.finalize(toBatchRef(record.chosenLeg));
    const { vaults: vr } = ensureReadSdk();
    try {
      record.batch = normalizeBatch(
        await vr.readBatch(toBatchRef(record.chosenLeg), state.wallet.address),
      );
    } catch {
      record.batch = { ...(record.batch || {}), state: "finalized", actions: ["claim"] };
    }
    persistActivity();
    if (record.batch.state === "canceled") {
      toast("Batch canceled. Get your funds back from Activity.", "warning");
    } else {
      toast("Batch settled. Claim your payout.", "success");
    }
  } catch (err) {
    console.error(err);
    if (err?.code !== 4001) toast(describeError(err), "error");
  } finally {
    state.busyAction = null;
    renderAll();
  }
}

function handleContinueMove(record) {
  if (!record || !record.claimed) {
    toast("Claim your cUSDC from the withdrawal batch first.", "warning");
    return;
  }
  openDepositModal(record.toVaultId, {
    source: "cusdc",
    amount: formatAmountPlain(claimAmount(record), 6),
    moveFromRecordId: record.id,
    fromVaultId: record.vaultId,
    lockVault: true,
    lockSource: true,
  });
}

/* ==========================================================================
   Toasts
   ========================================================================== */

function toast(message, type = "info", duration = 4200) {
  const root = $("#toast-root");
  if (!root) return;
  const el = document.createElement("div");
  el.className = `toast toast-${type}`;
  const iconName = type === "success" ? "check" : type === "error" || type === "warning" ? "alert" : "info";
  el.innerHTML = `
    <span class="toast-icon">${icon(iconName)}</span>
    <span class="toast-message">${escapeHtml(message)}</span>
    <button class="toast-close" type="button" aria-label="Dismiss notification">${icon("x")}</button>`;
  const remove = () => {
    if (!el.isConnected) return;
    el.classList.add("is-leaving");
    setTimeout(() => el.remove(), 230);
  };
  el.querySelector(".toast-close")?.addEventListener("click", remove);
  root.appendChild(el);
  while (root.children.length > 4) root.firstElementChild?.remove();
  if (duration > 0) setTimeout(remove, duration);
}

/* ==========================================================================
   Rendering — wallet, demo banner, nav
   ========================================================================== */

const DEMO_VAULT_META = {
  hy: { tvl: 89793000000n, sharePrice: 1.0 },
  prime: { tvl: 51722000000n, sharePrice: 1.0 },
  rwa: { tvl: 55000000n, sharePrice: 1.0 },
  yield: { tvl: 3100000n, sharePrice: 1.0 },
};

function getVaultMeta(vaultId) {
  if (state.demo) {
    return DEMO_VAULT_META[vaultId] || { tvl: null, sharePrice: 1.0 };
  }
  return state.vaultMeta[vaultId] || { tvl: null, sharePrice: null };
}

function renderWallet() {
  const el = $("#wallet-area");
  if (!el) return;
  if (state.demo) {
    el.innerHTML = `
      <div class="wallet-chip" title="Simulated demo account">
        <span class="wallet-avatar" aria-hidden="true"></span>
        <span class="wallet-info">
          <span class="wallet-addr">${shortAddr(DEMO_ADDRESS)}</span>
          <span class="wallet-network">Demo · simulated</span>
        </span>
        <button class="icon-btn" type="button" data-action="toggle-demo" title="Exit demo mode" aria-label="Exit demo mode">${icon("logout")}</button>
      </div>`;
    return;
  }
  if (state.wallet.connecting) {
    el.innerHTML = `<button class="btn btn-primary btn-connect" type="button" disabled><span class="spinner"></span> Connecting…</button>`;
    return;
  }
  if (!state.wallet.address) {
    el.innerHTML = `<button class="btn btn-primary btn-connect" type="button" data-action="connect-wallet">${icon("wallet")} Connect wallet</button>`;
    return;
  }
  const wrong = state.wallet.chainId !== CHAIN_ID;
  el.innerHTML = `
    <div class="wallet-chip" title="${escapeHtml(state.wallet.address)}">
      <span class="wallet-avatar" aria-hidden="true"></span>
      <span class="wallet-info">
        <span class="wallet-addr">${shortAddr(state.wallet.address)}</span>
        <span class="wallet-network ${wrong ? "is-wrong" : ""}">${wrong ? "Wrong network" : "Sepolia"}</span>
      </span>
      ${wrong
        ? `<button class="icon-btn" type="button" data-action="switch-network" title="Switch to Sepolia" aria-label="Switch to Sepolia">${icon("alert")}</button>`
        : `<button class="icon-btn" type="button" data-action="copy" data-copy="${escapeHtml(state.wallet.address)}" title="Copy address" aria-label="Copy wallet address">${icon("copy")}</button>`}
      <button class="icon-btn" type="button" data-action="disconnect-wallet" title="Disconnect wallet" aria-label="Disconnect wallet">${icon("logout")}</button>
    </div>`;
}

function renderDemoBanner() {
  const slot = $("#demo-banner-slot");
  if (!slot) return;
  if (!state.demo) {
    const btn = $("#demo-btn-label");
    if (btn) btn.textContent = "Demo";
    const demoBtn = $(".demo-btn");
    if (demoBtn) demoBtn.classList.remove("is-active");
    slot.innerHTML = "";
    return;
  }
  slot.innerHTML = `
    <div class="demo-banner" role="status">
      <div class="demo-banner-inner">
        <span class="demo-pill">DEMO MODE</span>
        <span class="demo-banner-text">Exploring with a simulated wallet — sandbox batches plus a step-by-step playthrough of two real Sepolia scenarios. Open <strong>Playthrough</strong> for the on-chain proof. No signatures needed.</span>
        <div class="demo-banner-actions">
          <button class="demo-banner-btn" type="button" data-action="open-playthrough">Playthrough</button>
          <button class="demo-banner-btn" type="button" data-action="start-demo-tour">Guided tour</button>
          <button class="demo-banner-btn" type="button" data-action="reset-demo">Reset demo</button>
          <button class="demo-banner-btn" type="button" data-action="toggle-demo">Exit demo</button>
        </div>
      </div>
    </div>`;
  const btn = $("#demo-btn-label");
  if (btn) btn.textContent = "Exit demo";
  const demoBtn = $(".demo-btn");
  if (demoBtn) demoBtn.classList.add("is-active");
}

function renderNav() {
  $$(".nav-tab").forEach((btn) => {
    const active = btn.dataset.tab === state.view;
    btn.classList.toggle("is-active", active);
    if (active) btn.setAttribute("aria-current", "page");
    else btn.removeAttribute("aria-current");
  });
  $$(".view").forEach((section) => {
    section.classList.toggle("hidden", section.id !== `view-${state.view}`);
  });
  const badge = $("#activity-count");
  if (badge) {
    const n = activeRecordCount();
    badge.textContent = n > 0 ? String(n) : "";
  }
}

function renderUpdatedAt() {
  const el = $("#updated-at");
  if (!el) return;
  if (state.demo) {
    el.textContent = "Demo data";
    return;
  }
  if (state.refreshing) {
    el.textContent = "Refreshing…";
  } else if (state.lastUpdated) {
    el.textContent = `Updated ${timeAgo(state.lastUpdated)}`;
  } else {
    el.textContent = "";
  }
}

/* ==========================================================================
   Rendering — portfolio, stats, vaults
   ========================================================================== */

function renderPortfolio() {
  const card = $("#portfolio-card");
  if (!card) return;
  const connected = state.demo || Boolean(state.wallet.address);

  if (!connected) {
    card.innerHTML = `
      <div class="portfolio-inner">
        <div class="connect-empty">
          <div class="connect-empty-icon">${icon("shield")}</div>
          <h3>Your private position</h3>
          <p>Connect a browser wallet on Sepolia to view your encrypted balances, deposit into curated vaults, and move funds privately.</p>
          <div class="connect-empty-actions">
            <button class="btn btn-primary" type="button" data-action="connect-wallet" ${state.wallet.connecting ? "disabled" : ""}>
              ${state.wallet.connecting ? `<span class="spinner"></span> Connecting…` : `${icon("wallet")} Connect wallet`}
            </button>
            <button class="btn btn-outline" type="button" data-action="toggle-demo">${icon("play")} Try demo</button>
          </div>
        </div>
      </div>`;
    return;
  }

  const decrypted = state.demo || state.portfolio.decrypted;
  const decrypting = state.portfolio.decrypting;
  let total = 0;
  if (decrypted) {
    total += formatUnitsNumber(state.portfolio.usdc ?? 0n, 6);
    total += formatUnitsNumber(state.portfolio.cUsdc ?? 0n, 6);
    for (const v of VAULTS) {
      const shares = state.portfolio.shares?.[v.id];
      if (shares != null) {
        const price = getVaultMeta(v.id).sharePrice ?? 1;
        total += formatUnitsNumber(shares, 6) * price;
      }
    }
  }

  const valueHtml = decrypted
    ? `<div class="portfolio-value">${formatUsd(total)} <small>USDC</small></div>`
    : `<div class="portfolio-value"><span class="hidden-value">••••••</span> <small>USDC</small></div>`;

  const decryptBtn =
    !state.demo && !decrypted
      ? `<button class="decrypt-btn" type="button" data-action="decrypt-portfolio" ${decrypting ? "disabled" : ""}>
          ${decrypting ? `<span class="spinner spinner-violet"></span> Decrypting…` : `${icon("eye")} Decrypt balances`}
        </button>`
      : "";

  const positionRow = (label, iconName, value, unit, encrypted) => {
    const known = value != null && (decrypted || !encrypted);
    const amountHtml = known
      ? `${formatTokenAmount(value, 6, 2)} <small>${unit}</small>`
      : `•••••• <small>${unit}</small>`;
    return `
      <div class="position-row">
        <div class="position-label">${icon(iconName)} ${escapeHtml(label)}</div>
        <div class="position-amount ${known ? "" : "is-hidden"}">${amountHtml}</div>
      </div>`;
  };

  const rows = [
    positionRow("Public USDC", "globe", state.portfolio.usdc, "USDC", false),
    positionRow("Confidential cUSDC", "lock", state.portfolio.cUsdc, "cUSDC", true),
    ...VAULTS.map((v) =>
      positionRow(
        `${v.shortName} shares`,
        "layers",
        state.portfolio.shares?.[v.id],
        "cShare",
        true,
      ),
    ),
  ].join("");

  const faucetBusy = state.busyFaucet;
  card.innerHTML = `
    <div class="portfolio-inner">
      <div class="portfolio-top">
        <span class="portfolio-label">${icon("shield")} Your confidential portfolio</span>
        <span class="portfolio-badges">
          ${state.demo ? `<span class="pill pill-private">${icon("sparkles")} Demo</span>` : ""}
          <span class="pill pill-private">${icon("lock")} Encrypted</span>
        </span>
      </div>
      <div class="portfolio-address">
        ${icon("wallet")} <span>${shortAddr(state.wallet.address)}</span>
        <button class="inline-btn" type="button" data-action="copy" data-copy="${escapeHtml(state.wallet.address)}">Copy</button>
      </div>
      <div class="portfolio-value-row">
        <div>
          ${valueHtml}
          <div class="portfolio-value-label">${decrypted ? "Estimated value · public + confidential positions" : "Confidential value — decrypt to reveal"}</div>
        </div>
        ${decryptBtn}
      </div>
      <div class="portfolio-grid">${rows}</div>
      <div class="portfolio-actions">
        <button class="btn btn-primary" type="button" data-action="open-deposit" data-vault="hy">${icon("plus")} Deposit</button>
        <button class="btn btn-outline" type="button" data-action="open-withdraw" data-vault="hy">${icon("arrow-down")} Withdraw</button>
        <button class="btn btn-ghost" type="button" data-action="open-unshield">${icon("unlock")} Unshield</button>
        <button class="btn btn-ghost" type="button" data-action="nav" data-tab="move">${icon("move")} Move</button>
        <button class="btn btn-ghost" type="button" data-action="faucet" ${faucetBusy ? "disabled" : ""} title="Mint 1,000 test USDC on Sepolia">
          ${faucetBusy ? `<span class="spinner"></span> Minting…` : `${icon("droplet")} Faucet`}
        </button>
      </div>
      ${state.demo
        ? `<div class="portfolio-demo-note">${icon("sparkles")} Demo mode uses simulated balances and batches. Nothing here touches a real wallet.</div>`
        : `<div class="portfolio-note">${icon("info")} Encrypted balances stay hidden until you sign a decryption request. Only your wallet can read them — this app never sends them to a server.</div>`}
      ${state.pendingUnshield && !state.demo
        ? `<div class="callout callout-warn" style="margin-top:12px">${icon("alert")}<div>An interrupted unshield was found. Open <strong>Unshield</strong> to resume and receive your public USDC.</div></div>`
        : ""}
    </div>`;
}

function renderStats() {
  const el = $("#stats-row");
  if (!el) return;
  let totalTvl = 0n;
  let hasTvl = false;
  for (const v of VAULTS) {
    const meta = getVaultMeta(v.id);
    if (meta.tvl != null) {
      totalTvl += meta.tvl;
      hasTvl = true;
    }
  }
  const tvlValue = hasTvl ? formatUsdCompact(formatUnitsNumber(totalTvl, 6)) : "—";
  el.innerHTML = `
    <div class="stat-card">
      <div class="stat-label">Total value locked</div>
      <div class="stat-value">${tvlValue}</div>
      <div class="stat-sub">Across 4 curated USDC vaults</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Vault group</div>
      <div class="stat-value">4 vaults</div>
      <div class="stat-sub">One private router group</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Batch window</div>
      <div class="stat-value">${fmtDuration(state.minBatchAge)}</div>
      <div class="stat-sub">Minimum age before dispatch</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Your privacy</div>
      <div class="stat-value">FHEVM</div>
      <div class="stat-sub">Amounts and vault choice encrypted</div>
    </div>`;
}

function renderVaults() {
  const grid = $("#vault-grid");
  if (!grid) return;
  const nowSec = Math.floor(Date.now() / 1000);
  grid.innerHTML = VAULTS.map((v) => {
    const meta = getVaultMeta(v.id);
    const tvl = meta.tvl != null ? formatUsdCompact(formatUnitsNumber(meta.tvl, 6)) : "—";
    const sharePrice = meta.sharePrice != null ? formatUsd(meta.sharePrice, 4) : "—";

    const depPaused = !state.demo && isDepositPaused(v.id);
    const redPaused = !state.demo && isRedeemPaused(v.id);
    const bothPaused = depPaused && redPaused;

    const connected = state.demo || Boolean(state.wallet.address);
    const shares = connected ? knownSharesBalance(v.id) : null;
    const sharesKnown = shares != null;
    const sharesText = !connected
      ? "—"
      : sharesKnown
        ? formatTokenAmount(shares, 6, 2)
        : "••••••";

    let batchHtml;
    if (state.demo) {
      batchHtml = `<div class="vault-batch">${icon("clock")} <span>Deposit &amp; redeem batches open · simulated</span></div>`;
    } else if (!state.metaLoaded) {
      batchHtml = `<div class="vault-batch">${icon("clock")} <span>Checking open batches…</span></div>`;
    } else if (state.metaError) {
      batchHtml = `<div class="vault-batch is-paused">${icon("alert")} <span>Batch status unavailable — refresh to retry</span></div>`;
    } else {
      const dep = state.openDeposit[v.id];
      const red = state.openRedeem[v.id];
      const noDep = !dep || dep.paused;
      const noRed = !red || red.paused;
      if (noDep) {
        batchHtml = `<div class="vault-batch is-paused">${icon("alert")} <span>Deposit batcher paused${noRed ? " · redeem paused" : ""}</span></div>`;
      } else {
        const remaining = Number(dep.dispatchableAt) - nowSec;
        batchHtml = `<div class="vault-batch">${icon("clock")} <span data-batch-until="${dep.dispatchableAt}" data-batch-prefix="Deposit batch #${escapeHtml(dep.batchId)}">Deposit batch #${escapeHtml(dep.batchId)} · ${remaining > 0 ? `dispatchable in ${fmtDuration(remaining)}` : "ready to dispatch"}</span>${noRed ? ` <span class="legs-note">· redeem paused</span>` : ""}</div>`;
      }
    }

    return `
      <article class="vault-card ${bothPaused ? "is-paused" : ""}" style="--vault-accent:${v.accent}; --vault-logo-bg:${v.logoBg}" data-vault-card="${v.id}">
        <div class="vault-head">
          <div class="vault-logo" aria-hidden="true">${escapeHtml(v.initials)}</div>
          <div class="vault-title-wrap">
            <div class="vault-name">${escapeHtml(v.name)}</div>
            <div class="vault-provider">${escapeHtml(v.provider)}</div>
            <div class="vault-tags">${v.tags.map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join("")}</div>
          </div>
        </div>
        <p class="vault-desc">${escapeHtml(v.desc)}</p>
        <div class="vault-stats">
          <div>
            <div class="vault-stat-label">TVL</div>
            <div class="vault-stat-value">${tvl}</div>
          </div>
          <div>
            <div class="vault-stat-label">Share price</div>
            <div class="vault-stat-value">${sharePrice}</div>
          </div>
          <div>
            <div class="vault-stat-label">Your shares</div>
            <div class="vault-stat-value ${connected && !sharesKnown ? "is-hidden" : ""}">${sharesText}</div>
          </div>
        </div>
        <div class="vault-foot">
          ${batchHtml}
          <div class="vault-actions">
            <button class="btn btn-primary" type="button" data-action="open-deposit" data-vault="${v.id}" ${depPaused ? "disabled" : ""} title="${depPaused ? "Deposit batcher is paused" : "Deposit confidentially"}">${icon("plus")} Deposit</button>
            <button class="btn btn-outline" type="button" data-action="open-withdraw" data-vault="${v.id}" ${redPaused ? "disabled" : ""} title="${redPaused ? "Redeem batcher is paused" : "Withdraw confidentially"}">${icon("arrow-down")} Withdraw</button>
            <button class="btn btn-ghost btn-move-link" type="button" data-action="move-from" data-vault="${v.id}" title="Move shares privately to another vault" aria-label="Move from ${escapeHtml(v.name)}">${icon("move")} Move</button>
          </div>
        </div>
      </article>`;
  }).join("");
}

/* ==========================================================================
   Rendering — Move view
   ========================================================================== */

function normalizeMoveForm() {
  const f = state.moveForm;
  if (!VAULT_MAP[f.fromVaultId]) f.fromVaultId = VAULTS[0].id;
  if (!VAULT_MAP[f.toVaultId] || f.toVaultId === f.fromVaultId) {
    const next = VAULTS.find((v) => v.id !== f.fromVaultId);
    f.toVaultId = next ? next.id : VAULTS[1].id;
  }
}

function moveEstimateText(fromVaultId, rawAmount) {
  const parsed = parseAmountInput(rawAmount);
  if (parsed.error) return "Enter shares to see an estimated USDC value.";
  const price = getVaultMeta(fromVaultId).sharePrice ?? 1;
  return `≈ ${formatUsd(formatUnitsNumber(parsed.value, 6) * price)} at current share price`;
}

function renderMoveForm() {
  const card = $("#move-form-card");
  if (!card) return;
  normalizeMoveForm();
  const f = state.moveForm;
  const fromV = VAULT_MAP[f.fromVaultId];
  const toV = VAULT_MAP[f.toVaultId];
  const connected = state.demo || Boolean(state.wallet.address);
  const bal = connected ? knownSharesBalance(fromV.id) : null;
  const decrypted = state.demo || state.portfolio.decrypted;

  let balHtml;
  if (!connected) {
    balHtml = `<span class="hidden-value">Connect wallet to see shares</span>`;
  } else if (bal != null) {
    balHtml = `<strong>${formatTokenAmount(bal, 6, 2)} cShare</strong>`;
  } else if (state.portfolio.decrypting) {
    balHtml = `<span class="progress-inline"><span class="spinner spinner-violet"></span> Decrypting…</span>`;
  } else {
    balHtml = `<span class="hidden-value">••••••</span> cShare <button class="inline-btn" type="button" data-action="decrypt-portfolio">Decrypt balance</button>`;
  }

  const fromOptions = VAULTS.map(
    (v) => `<option value="${v.id}" ${v.id === fromV.id ? "selected" : ""}>${escapeHtml(v.name)}</option>`,
  ).join("");
  const toOptions = VAULTS.filter((v) => v.id !== fromV.id)
    .map((v) => `<option value="${v.id}" ${v.id === toV.id ? "selected" : ""}>${escapeHtml(v.name)}</option>`)
    .join("");

  const fromPaused = !state.demo && isRedeemPaused(fromV.id);
  const toPaused = !state.demo && isDepositPaused(toV.id);

  card.innerHTML = `
    <form class="move-form" id="move-form" novalidate>
      <div class="form-title-row">
        <div>
          <h3>Private vault-to-vault move</h3>
          <p>Redeem shares confidentially, claim cUSDC, then deposit into your next vault. Nothing is unshielded.</p>
        </div>
        <span class="pill pill-private">${icon("lock")} No public exit</span>
      </div>
      <div class="form-row-2">
        <div class="field">
          <div class="field-label"><span>From vault</span><span class="label-hint">Redeem shares</span></div>
          <div class="select-wrap">
            <select class="select" id="move-from" aria-label="From vault">${fromOptions}</select>
          </div>
        </div>
        <div class="field">
          <div class="field-label"><span>To vault</span><span class="label-hint">Deposit cUSDC</span></div>
          <div class="select-wrap">
            <select class="select" id="move-to" aria-label="To vault">${toOptions}</select>
          </div>
        </div>
      </div>
      <div class="field">
        <div class="field-label"><span>Shares to move</span><span class="label-hint">Amount in cShare</span></div>
        <div class="input-wrap">
          <input class="amount-input" id="move-amount" type="text" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${escapeHtml(f.amount || "")}" aria-label="Shares to move" />
          <button class="max-btn" type="button" data-action="set-max" data-target="move">MAX</button>
          <span class="input-suffix">cShare</span>
        </div>
        <div class="form-balance">
          <span>${escapeHtml(fromV.shortName)} shares</span>
          <span>${balHtml}</span>
        </div>
        <div class="form-hint" data-move-estimate>${moveEstimateText(fromV.id, f.amount)}</div>
      </div>
      <div class="move-summary">
        <div class="summary-row"><span>Route</span><span>${escapeHtml(fromV.shortName)} → ${escapeHtml(toV.shortName)}</span></div>
        <div class="summary-row"><span>Privacy</span><span>Stays as cUSDC · no unshield</span></div>
        <div class="summary-row"><span>Payout</span><span>Confidential cUSDC → ${escapeHtml(toV.shortName)}</span></div>
        <div class="summary-row"><span>Settlement</span><span>Batch ~${fmtDuration(state.minBatchAge)} + claim</span></div>
      </div>
      ${fromPaused ? `<div class="callout callout-warn">${icon("alert")}<div>${escapeHtml(fromV.shortName)}'s redemption batcher is paused right now. Choose another source vault or try later.</div></div>` : ""}
      ${toPaused ? `<div class="callout callout-warn">${icon("alert")}<div>${escapeHtml(toV.shortName)}'s deposit batcher is paused right now. Choose another destination or try later.</div></div>` : ""}
      <div class="callout callout-info">${icon("route")}<div><strong>Three private steps.</strong> Queue the withdrawal here, claim cUSDC when the batch settles, then continue the move from <strong>Pending moves</strong>. The first redemption may ask for up to 4 token approvals.</div></div>
      ${!decrypted && connected ? `<div class="callout callout-warn">${icon("eye")}<div>Decrypt your balances to check available shares and use MAX. You can still enter an amount manually.</div></div>` : ""}
      ${f.error ? `<div class="form-error">${icon("alert")}<div>${escapeHtml(f.error)}</div></div>` : ""}
      <button class="btn btn-primary btn-lg btn-block" type="submit" data-action="start-move" data-tour="start-move">
        ${icon("move")} Queue withdrawal &amp; start move
      </button>
    </form>`;
}

function renderPendingMoves() {
  const root = $("#pending-moves");
  if (!root) return;
  const connected = state.demo || Boolean(state.wallet.address);
  if (!connected) {
    root.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">${icon("move")}</div>
        <h3>Connect to plan a private move</h3>
        <p>Connect a wallet on Sepolia or open demo mode to try a private vault-to-vault move.</p>
        <div class="connect-empty-actions" style="margin-top:14px">
          <button class="btn btn-primary btn-sm" type="button" data-action="connect-wallet">${icon("wallet")} Connect wallet</button>
          <button class="btn btn-outline btn-sm" type="button" data-action="start-demo-tour">${icon("play")} Try demo</button>
        </div>
      </div>`;
    return;
  }
  const moves = state.activity.filter(
    (r) => r.type === "move_out" && !r.moveInCreated && !r.refunded,
  );
  if (!moves.length) {
    root.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">${icon("move")}</div>
        <h3>No moves waiting to be finished</h3>
        <p>Start a private move above. After the withdrawal batch settles and you claim cUSDC, the move will appear here to continue.</p>
      </div>`;
    return;
  }
  root.innerHTML = `<div class="pending-moves-list">${moves
    .map((record) => {
      const fromV = VAULT_MAP[record.vaultId] || VAULTS[0];
      const toV = VAULT_MAP[record.toVaultId] || VAULTS[1];
      const view = getRecordView(record);
      const busy = state.busyAction && state.busyAction.recordId === record.id;
      const busyAction = busy ? state.busyAction.action : null;
      let sub = `${formatTokenAmount(BigInt(record.amount || "0"), 6, 2)} cShare redeemed · ${view.statusLabel}`;
      if (record.claimed) sub = `${formatTokenAmount(BigInt(record.amount || "0"), 6, 2)} cUSDC claimed · ready to deposit`;
      let actions = "";
      if (record.claimed) {
        actions = `<button class="btn btn-primary btn-sm" type="button" data-action="continue-move" data-id="${record.id}">${icon("arrow-right")} Continue move</button>`;
      } else {
        if (view.showClaim) {
          actions += `<button class="btn btn-primary btn-sm" type="button" data-action="claim" data-id="${record.id}" ${busy ? "disabled" : ""}>${busy && busyAction === "claim" ? `<span class="spinner"></span> Claiming…` : `${icon("check")} Claim cUSDC`}</button>`;
        }
        if (view.showDispatch) {
          actions += `<button class="btn btn-outline btn-sm" type="button" data-action="dispatch" data-id="${record.id}" ${busy ? "disabled" : ""}>${busy && busyAction === "dispatch" ? `<span class="spinner"></span> Dispatching…` : `${icon("zap")} Dispatch batch`}</button>`;
        }
        if (view.showFinalize) {
          actions += `<button class="btn btn-outline btn-sm" type="button" data-action="finalize" data-id="${record.id}" ${busy ? "disabled" : ""}>${busy && busyAction === "finalize" ? `<span class="spinner"></span> Settling…` : `${icon("refresh")} ${escapeHtml(view.finalizeLabel)}`}</button>`;
        }
        if (view.showQuit) {
          actions += `<button class="btn btn-warn btn-sm" type="button" data-action="quit" data-id="${record.id}" ${busy ? "disabled" : ""}>${busy && busyAction === "quit" ? `<span class="spinner"></span> Canceling…` : `${icon("x")} ${escapeHtml(view.quitLabel)}`}</button>`;
        }
        actions += `<button class="btn btn-ghost btn-sm" type="button" data-action="nav" data-tab="activity">View activity</button>`;
      }
      return `
        <div class="pending-move-card">
          <div class="pending-move-main">
            <span class="pending-move-icon">${icon("move")}</span>
            <div>
              <div class="pending-move-title">
                ${escapeHtml(fromV.shortName)} → ${escapeHtml(toV.shortName)}
                <span class="pill ${view.pillClass}">${icon(view.pillIcon)} ${escapeHtml(view.statusLabel)}</span>
              </div>
              <div class="pending-move-sub">${escapeHtml(sub)} · stays confidential as cUSDC</div>
            </div>
          </div>
          <div class="pending-move-actions">${actions}</div>
        </div>`;
    })
    .join("")}</div>`;
}

/* ==========================================================================
   Rendering — Activity
   ========================================================================== */

function getRecordView(record) {
  const batch = record.batch || {};
  const stateName = batch.state || "pending";
  const actions = Array.isArray(batch.actions) ? batch.actions : [];
  const nowSec = Math.floor(Date.now() / 1000);
  const dispatchableAt = Number(batch.dispatchableAt || 0);
  const cancelsAt = Number(batch.cancelsAt || 0);
  const isMoveOut = record.type === "move_out";
  const claimAction = actions.includes("claim");
  const quitAction = actions.includes("quit");
  const dispatchAction = actions.includes("dispatch");
  const finalizeAction = actions.includes("finalize");
  const out = {
    done: false,
    statusLabel: "Queued",
    pillClass: "pill-pending",
    pillIcon: "clock",
    descHtml: "",
    showClaim: false,
    showQuit: false,
    showDispatch: false,
    showFinalize: false,
    claimLabel: "Claim",
    quitLabel: "Cancel",
    finalizeLabel: "Settle batch",
    canContinueMove: false,
  };

  if (record.refunded || record.canceledByUser) {
    out.done = true;
    out.statusLabel = "Canceled";
    out.pillClass = "pill-muted";
    out.pillIcon = "x";
    out.descHtml = "Canceled. Funds were returned to your confidential balance.";
    return out;
  }
  if (isMoveOut && record.moveInCreated) {
    out.done = true;
    out.statusLabel = "Move complete";
    out.pillClass = "pill-success";
    out.pillIcon = "check";
    out.descHtml = "Move complete. Your cUSDC was deposited into the destination vault.";
    return out;
  }
  if (isMoveOut && record.claimed) {
    out.statusLabel = "cUSDC claimed";
    out.pillClass = "pill-info";
    out.pillIcon = "lock";
    out.descHtml = "You claimed the confidential cUSDC. Continue the move from <strong>Pending moves</strong> to deposit it into the destination vault.";
    out.canContinueMove = true;
    return out;
  }
  if (record.completed || record.claimed) {
    out.done = true;
    out.statusLabel = "Completed";
    out.pillClass = "pill-success";
    out.pillIcon = "check";
    out.descHtml =
      record.type === "deposit" || record.type === "move_in"
        ? "Claimed. Vault shares are now in your confidential balance."
        : "Claimed. Confidential cUSDC is now in your encrypted balance.";
    return out;
  }

  if (stateName === "pending") {
    out.statusLabel = "Queued";
    out.pillClass = "pill-pending";
    out.pillIcon = "clock";
    if (dispatchableAt && dispatchableAt > nowSec) {
      out.descHtml = `Waiting in the open batch. Earliest dispatch <span data-countdown-until="${dispatchableAt}" data-countdown-done="is now">in ${fmtDuration(dispatchableAt - nowSec)}</span>. You can cancel any time before the batch is dispatched.`;
    } else {
      out.descHtml = "The batch has reached its minimum age and is ready to dispatch.";
    }
    out.showQuit = state.demo ? true : quitAction;
    out.quitLabel =
      record.type === "deposit" || record.type === "move_in"
        ? "Cancel deposit"
        : "Cancel withdrawal";
    out.showDispatch = state.demo ? true : dispatchAction;
    return out;
  }

  if (stateName === "dispatched") {
    out.statusLabel = "Processing";
    out.pillClass = "pill-dispatched";
    out.pillIcon = "refresh";
    const canCancelNow = cancelsAt > 0 && cancelsAt <= nowSec;
    if (cancelsAt > nowSec) {
      out.descHtml = `Batch dispatched and being processed. If it doesn't settle, you can cancel <span data-countdown-until="${cancelsAt}" data-countdown-done="now">in ${fmtDuration(cancelsAt - nowSec)}</span>.`;
    } else if (canCancelNow) {
      out.descHtml = "Batch dispatched but not settled yet. The cancellation window is open — settle or cancel it to get your funds back.";
    } else {
      out.descHtml = "Batch dispatched. Waiting for settlement; you can settle it manually if the keeper is slow.";
    }
    out.showFinalize = state.demo ? true : finalizeAction;
    out.showQuit = false;
    out.finalizeLabel = canCancelNow ? "Cancel and get it back" : "Settle batch";
    return out;
  }

  if (stateName === "finalized") {
    out.statusLabel = "Ready to claim";
    out.pillClass = "pill-success";
    out.pillIcon = "check";
    out.descHtml =
      "Batch settled at a single exchange rate. Claim your payout now. A keeper may have already claimed for you — claiming again is safe.";
    out.showClaim = state.demo ? true : claimAction;
    out.claimLabel = isMoveOut
      ? "Claim cUSDC"
      : record.type === "deposit" || record.type === "move_in"
        ? "Claim shares"
        : "Claim cUSDC";
    return out;
  }

  if (stateName === "canceled") {
    out.statusLabel = "Did not go through";
    out.pillClass = "pill-danger";
    out.pillIcon = "alert";
    out.descHtml = "The batch was canceled before settling. Get your funds back to your confidential balance.";
    out.showQuit = state.demo ? true : quitAction;
    out.quitLabel = "Get it back";
    return out;
  }

  out.descHtml = "Waiting for the batch to settle.";
  return out;
}

function recordTitle(record) {
  const vault = VAULT_MAP[record.vaultId] || VAULTS[0];
  if (record.type === "deposit") {
    return { title: `Deposit into ${vault.shortName}`, route: "", iconName: "layers", iconClass: "", subType: "Deposit" };
  }
  if (record.type === "redeem") {
    return { title: `Withdraw from ${vault.shortName}`, route: "", iconName: "arrow-down", iconClass: "is-redeem", subType: "Withdrawal" };
  }
  if (record.type === "move_out") {
    const toV = VAULT_MAP[record.toVaultId];
    return {
      title: `Move out of ${vault.shortName}`,
      route: toV ? `→ ${toV.shortName}` : "",
      iconName: "move",
      iconClass: "is-move-out",
      subType: "Move · step 1",
    };
  }
  if (record.type === "move_in") {
    return { title: `Move deposit into ${vault.shortName}`, route: "", iconName: "move", iconClass: "is-move-in", subType: "Move · step 2" };
  }
  return { title: "Batch action", route: "", iconName: "layers", iconClass: "", subType: "Batch" };
}

function renderActivity() {
  const list = $("#activity-list");
  const summary = $("#activity-summary");
  if (!list) return;
  const connected = state.demo || Boolean(state.wallet.address);

  $$(".filter-btn").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.filter === state.activityFilter);
  });

  if (!connected) {
    if (summary) summary.textContent = "";
    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">${icon("clock")}</div>
        <h3>Connect to follow your batches</h3>
        <p>Your deposit and withdrawal batches are tracked locally in this browser for each connected wallet. Connect a wallet or try demo mode.</p>
        <div class="connect-empty-actions" style="margin-top:14px">
          <button class="btn btn-primary btn-sm" type="button" data-action="connect-wallet">${icon("wallet")} Connect wallet</button>
          <button class="btn btn-outline btn-sm" type="button" data-action="start-demo-tour">${icon("play")} Try demo</button>
        </div>
      </div>`;
    return;
  }

  const sorted = [...state.activity].sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
  const activeCount = sorted.filter((r) => !isRecordDone(r)).length;
  const doneCount = sorted.length - activeCount;
  if (summary) {
    summary.textContent = sorted.length
      ? `${activeCount} in progress · ${doneCount} completed`
      : "No batches yet";
  }

  const filtered = sorted.filter((r) => {
    if (state.activityFilter === "active") return !isRecordDone(r);
    if (state.activityFilter === "done") return isRecordDone(r);
    return true;
  });

  if (!filtered.length) {
    const noneAtAll = sorted.length === 0;
    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">${icon(noneAtAll ? "layers" : "clock")}</div>
        <h3>${noneAtAll ? "No batches yet" : "Nothing in this view"}</h3>
        <p>${noneAtAll ? "Deposit into a vault to join an encrypted batch. Your batch legs will appear here and stay tracked in this browser." : "Try a different filter to see your other batches."}</p>
        ${noneAtAll ? `<div class="connect-empty-actions" style="margin-top:14px"><button class="btn btn-primary btn-sm" type="button" data-action="open-deposit" data-vault="hy">${icon("plus")} Make a deposit</button></div>` : ""}
      </div>`;
    return;
  }

  list.innerHTML = filtered
    .map((record) => {
      const view = getRecordView(record);
      const t = recordTitle(record);
      const chosen = record.chosenLeg || (record.legs && record.legs[0]) || { batchId: "—" };
      const legsCount = (record.legs || []).length || 1;
      const amount = BigInt(record.amount || "0");
      const unit =
        record.type === "deposit" || record.type === "move_in" ? "deposited" : "redeemed";
      const busy = state.busyAction && state.busyAction.recordId === record.id;
      const busyAction = busy ? state.busyAction.action : null;

      const actions = [];
      if (view.canContinueMove) {
        actions.push(
          `<button class="btn btn-primary btn-sm" type="button" data-action="continue-move" data-id="${record.id}">${icon("arrow-right")} Continue move</button>`,
        );
      }
      if (view.showClaim) {
        actions.push(
          `<button class="btn btn-primary btn-sm" type="button" data-action="claim" data-id="${record.id}" ${busy ? "disabled" : ""}>${busy && busyAction === "claim" ? `<span class="spinner"></span> Claiming…` : `${icon("check")} ${escapeHtml(view.claimLabel)}`}</button>`,
        );
      }
      if (view.showDispatch) {
        actions.push(
          `<button class="btn btn-outline btn-sm" type="button" data-action="dispatch" data-id="${record.id}" ${busy ? "disabled" : ""}>${busy && busyAction === "dispatch" ? `<span class="spinner"></span> Dispatching…` : `${icon("zap")} Dispatch batch`}</button>`,
        );
      }
      if (view.showFinalize) {
        actions.push(
          `<button class="btn btn-outline btn-sm" type="button" data-action="finalize" data-id="${record.id}" ${busy ? "disabled" : ""}>${busy && busyAction === "finalize" ? `<span class="spinner"></span> Settling…` : `${icon("refresh")} ${escapeHtml(view.finalizeLabel)}`}</button>`,
        );
      }
      if (view.showQuit) {
        actions.push(
          `<button class="btn btn-warn btn-sm" type="button" data-action="quit" data-id="${record.id}" ${busy ? "disabled" : ""}>${busy && busyAction === "quit" ? `<span class="spinner"></span> Canceling…` : `${icon("x")} ${escapeHtml(view.quitLabel)}`}</button>`,
        );
      }

      const txLinks = (record.txHashes || []).length
        ? `<div class="tx-links">${record.txHashes
            .map(
              (h) =>
                `<a class="tx-link" href="${escapeHtml(txUrl(h))}" target="_blank" rel="noreferrer" title="${escapeHtml(h)}">${icon("external")} ${escapeHtml(shortHash(h))}</a>`,
            )
            .join("")}</div>`
        : "";

      const sourceNote =
        record.type === "deposit"
          ? record.source === "usdc"
            ? " · shielded from public USDC"
            : " · from confidential cUSDC"
          : "";

      return `
        <article class="activity-card ${view.done ? "is-done" : ""}" data-record-id="${record.id}">
          <span class="activity-icon ${t.iconClass}">${icon(t.iconName)}</span>
          <div class="activity-main">
            <div class="activity-head">
              <div>
                <div class="activity-title">
                  ${escapeHtml(t.title)}
                  ${t.route ? `<span class="route-text">${escapeHtml(t.route)}</span>` : ""}
                </div>
                <div class="activity-sub">
                  <span>${escapeHtml(t.subType)}${escapeHtml(sourceNote)}</span>
                  <span class="dot-sep">·</span>
                  <span>Batch #${escapeHtml(String(chosen.batchId))}</span>
                  <span class="dot-sep">·</span>
                  <span>${timeAgo(record.createdAt)}</span>
                </div>
              </div>
              <div class="activity-amount">
                ${formatTokenAmount(amount, 6, 2)}
                <small>${unit}</small>
              </div>
            </div>
            <div class="activity-status-row">
              <span class="pill ${view.pillClass}">${icon(view.pillIcon)} ${escapeHtml(view.statusLabel)}</span>
              ${record.demo ? `<span class="pill pill-private">${icon("sparkles")} Demo</span>` : ""}
            </div>
            <div class="activity-desc">${view.descHtml}</div>
            <div class="activity-meta">
              <span class="meta-item">${icon("clock")} ${new Date(Number(record.createdAt)).toLocaleString()}</span>
              <span class="meta-item">${icon("layers")} ${legsCount} encrypted batch legs</span>
              <span class="meta-item">${icon("route")} Four-vault router group</span>
            </div>
            ${txLinks}
            ${actions.length ? `<div class="activity-actions">${actions.join("")}</div>` : ""}
            <div class="activity-meta" style="margin-top:10px">
              <span class="legs-note">Your chosen vault is hidden among the ${legsCount} encrypted legs. Keep this browser's local storage to preserve batch history.</span>
            </div>
          </div>
        </article>`;
    })
    .join("");
}

/* ==========================================================================
   Render orchestration
   ========================================================================== */

function renderAll() {
  document.body.classList.toggle("is-demo", state.demo);
  renderWallet();
  renderDemoBanner();
  renderNav();
  renderUpdatedAt();
  renderPortfolio();
  renderStats();
  renderVaults();
  renderMoveForm();
  renderPendingMoves();
  renderActivity();
  if (state.tour) setTimeout(positionTour, 30);
}

function switchView(tab, opts = {}) {
  if (!["vaults", "move", "activity"].includes(tab)) return;
  state.view = tab;
  renderNav();
  if (tab === "move") renderMoveForm();
  if (tab === "activity") renderActivity();
  if (!opts.fromTour) {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
}

/* ==========================================================================
   Demo mode, move flow & modal helpers
   ========================================================================== */

function enterDemo() {
  clearConnectedCtx();
  clearPlaythroughPreview();
  state.playthroughPreviewActive = false;
  state.playthroughUi = null;
  state.demo = true;
  state.wallet.address = DEMO_ADDRESS;
  state.wallet.chainId = CHAIN_ID;
  state.wallet.connecting = false;
  state.portfolio = demoPortfolioView();
  state.pendingUnshield = null;
  state.activity = getDemo().activity;
  state.modal = null;
  state.moveForm.amount = "";
  state.moveForm.error = null;
  state.lastUpdated = Date.now();
  state.metaLoaded = true;
  state.metaError = null;
  state.playthrough = freshPlaythroughState();
  renderModal();
  renderAll();
  renderPlaythrough();
  toast("Demo mode enabled. Explore every flow with simulated funds and batches.", "info");
}

function exitDemo() {
  if (state.tour) exitTour();
  clearPlaythroughPreview();
  state.playthroughPreviewActive = false;
  state.playthroughUi = null;
  state.playthrough = null;
  state.demo = false;
  state.wallet.address = null;
  state.wallet.chainId = null;
  state.wallet.connecting = false;
  state.portfolio = freshPortfolio();
  state.activity = [];
  state.pendingUnshield = null;
  state.modal = null;
  state.moveForm.amount = "";
  state.moveForm.error = null;
  renderModal();
  renderAll();
  renderPlaythrough();
  toast("Demo mode off. Connect a wallet to transact on Sepolia.", "info");
}

function toggleDemo() {
  if (state.demo) exitDemo();
  else enterDemo();
}

function resetDemo() {
  clearPlaythroughPreview();
  state.playthroughPreviewActive = false;
  state.playthroughUi = null;
  resetDemoState();
  state.portfolio = demoPortfolioView();
  syncDemoActivity();
  state.modal = null;
  state.moveForm.amount = "";
  state.moveForm.error = null;
  state.playthrough = freshPlaythroughState();
  renderModal();
  renderAll();
  renderPlaythrough();
  toast("Demo state reset.", "info");
}

function depositEstimateText(vaultId, rawAmount) {
  const parsed = parseAmountInput(rawAmount);
  if (parsed.error) return "Vault shares accrue yield; value is encrypted.";
  const price = getVaultMeta(vaultId).sharePrice ?? 1;
  return `≈ ${formatUsd(formatUnitsNumber(parsed.value, 6) * price)} in vault shares`;
}

function startMoveFlow() {
  const f = state.moveForm;
  if (!state.demo && !state.wallet.address) {
    toast("Connect a wallet or try demo mode to move funds.", "warning");
    return;
  }
  if (f.fromVaultId === f.toVaultId) {
    f.error = "Choose two different vaults.";
    renderMoveForm();
    return;
  }
  const parsed = parseAmountInput(f.amount);
  if (parsed.error) {
    f.error = parsed.error;
    renderMoveForm();
    return;
  }
  const bal = knownSharesBalance(f.fromVaultId);
  if (bal != null && bal < parsed.value) {
    f.error = state.demo
      ? "Amount exceeds your simulated shares in the source vault."
      : "Amount exceeds your shares in the source vault.";
    renderMoveForm();
    return;
  }
  if (!state.demo && isRedeemPaused(f.fromVaultId)) {
    f.error = "The source vault's redemption batcher is paused right now.";
    renderMoveForm();
    return;
  }
  if (!state.demo && isDepositPaused(f.toVaultId)) {
    f.error = "The destination vault's deposit batcher is paused right now.";
    renderMoveForm();
    return;
  }
  f.error = null;
  openModal({
    type: "redeem",
    vaultId: f.fromVaultId,
    toVaultId: f.toVaultId,
    amount: f.amount.trim(),
    busy: false,
    error: null,
    success: null,
    stage: null,
    canRetry: true,
  });
}

function handleSetMax(target) {
  if (target === "deposit") {
    const m = state.modal;
    if (!m || m.type !== "deposit" || m.busy) return;
    const bal = m.source === "usdc" ? knownUsdcBalance() : knownCusdcBalance();
    if (bal == null) {
      if (!state.demo && state.wallet.address) {
        toast("Decrypt your confidential balance first.", "info");
        decryptPortfolio();
      } else {
        toast("Balance unavailable right now.", "warning");
      }
      return;
    }
    if (bal <= 0n) {
      toast("No balance available to deposit.", "warning");
      return;
    }
    m.amount = formatAmountPlain(bal, 6);
    m.error = null;
    renderModal();
    return;
  }
  if (target === "withdraw") {
    const m = state.modal;
    if (!m || m.type !== "redeem" || m.busy) return;
    const bal = knownSharesBalance(m.vaultId);
    if (bal == null) {
      if (!state.demo && state.wallet.address) {
        toast("Decrypt your vault shares first.", "info");
        decryptPortfolio();
      } else {
        toast("Balance unavailable right now.", "warning");
      }
      return;
    }
    if (bal <= 0n) {
      toast("No shares available to withdraw from this vault.", "warning");
      return;
    }
    m.amount = formatAmountPlain(bal, 6);
    m.error = null;
    renderModal();
    return;
  }
  if (target === "unshield") {
    const m = state.modal;
    if (!m || m.type !== "unshield" || m.busy) return;
    const bal = knownCusdcBalance();
    if (bal == null) {
      if (!state.demo && state.wallet.address) {
        toast("Decrypt your confidential balance first.", "info");
        decryptPortfolio();
      } else {
        toast("Balance unavailable right now.", "warning");
      }
      return;
    }
    if (bal <= 0n) {
      toast("No confidential cUSDC available to unshield.", "warning");
      return;
    }
    m.amount = formatAmountPlain(bal, 6);
    m.error = null;
    renderModal();
    return;
  }
  if (target === "move") {
    const f = state.moveForm;
    const bal = knownSharesBalance(f.fromVaultId);
    if (bal == null) {
      if (!state.demo && state.wallet.address) {
        toast("Decrypt your vault shares first.", "info");
        decryptPortfolio();
      } else {
        toast("Balance unavailable right now.", "warning");
      }
      return;
    }
    if (bal <= 0n) {
      toast("No shares available in the source vault.", "warning");
      return;
    }
    f.amount = formatAmountPlain(bal, 6);
    f.error = null;
    renderMoveForm();
  }
}

function handleModalSubmit() {
  const m = state.modal;
  if (!m) return;
  if (m.type === "deposit") startDepositFlow();
  else if (m.type === "redeem") startRedeemFlow();
  else if (m.type === "unshield") startUnshieldFlow();
}

/* ==========================================================================
   Guided click-through tour
   ========================================================================== */

const TOUR_STEPS = [
  {
    id: "welcome",
    target: null,
    centered: true,
    view: "vaults",
    title: "Welcome to CipherYield",
    body:
      "This guided demo walks through a yield aggregator built on Zama Confidential Vaults. You're using a <strong>simulated wallet</strong> — every click is safe and nothing touches the blockchain. The <strong>Playthrough</strong> button opens a step-by-step player for two real Sepolia runs, linking every step to its actual transaction.",
  },
  {
    id: "wallet",
    target: '[data-tour="wallet"]',
    view: "vaults",
    title: "Connect a normal browser wallet",
    body:
      "In live mode you connect MetaMask, Rabby or any EIP-1193 wallet here. In demo mode this chip shows the simulated account you're exploring with.",
  },
  {
    id: "network",
    target: '[data-tour="network"]',
    view: "vaults",
    title: "Ethereum Sepolia",
    body:
      "CipherYield runs on Sepolia testnet. Live mode offers to switch your wallet automatically, and all vaults use public Sepolia contracts and the Zama relayer.",
  },
  {
    id: "portfolio",
    target: '[data-tour="portfolio"]',
    view: "vaults",
    title: "Your encrypted portfolio",
    body:
      "Public USDC sits in your wallet, while <strong>cUSDC</strong> and vault shares stay encrypted on-chain. In live mode, decrypting asks for a wallet signature and reveals values only to you. Use the faucet to mint test USDC.",
  },
  {
    id: "vaults",
    target: '[data-tour="vault-grid"]',
    view: "vaults",
    title: "Curated confidential vaults",
    body:
      "Each card shows real TVL, share price and the open batch timer. Deposit into any vault — the router sends encrypted legs to all four vaults so observers can't tell which one you picked.",
  },
  {
    id: "deposit",
    target: "#modal-root .modal",
    view: "vaults",
    openDeposit: true,
    title: "A confidential deposit",
    body:
      "Choose public USDC (shielded first, then deposited) or existing cUSDC (private end-to-end). The amount is encrypted in your browser, submitted to the four-vault router, and settles in a batch after about 58 minutes. This demo modal is pre-filled with 500 USDC.",
  },
  {
    id: "move",
    target: '[data-tour="move-card"]',
    view: "move",
    title: "Move between vaults privately",
    body:
      "Rebalancing never has to touch your wallet. Queue a confidential withdrawal, claim the proceeds as <strong>cUSDC</strong>, then deposit that cUSDC into the destination vault. Nothing is unshielded, so no public amount is revealed.",
  },
  {
    id: "lifecycle",
    target: '[data-tour="lifecycle"]',
    view: "activity",
    title: "Queued is not invested yet",
    body:
      "Batches move through four steps: <strong>Queued</strong> (cancel any time), <strong>Processing</strong> (dispatched, waiting to settle), <strong>Ready</strong> (claim shares or cUSDC) and <strong>Claimed</strong>. Keepers usually handle dispatch, settlement and claiming for you.",
  },
  {
    id: "activity",
    target: '[data-tour="activity-list"]',
    view: "activity",
    title: "Track every batch leg",
    body:
      "Your history is stored locally in this browser. Each card shows the batch state and offers manual fallbacks: cancel all encrypted legs, dispatch, settle or claim. Try dispatching the queued demo move and following it through.",
  },
  {
    id: "finish",
    target: null,
    centered: true,
    view: "activity",
    title: "You're ready to explore",
    body:
      "That's the full confidential yield loop: shield, deposit, earn, move and withdraw privately. The <strong>Playthrough</strong> button opens a step-by-step player for two real Sepolia runs, with Back and Next controls and a real Etherscan link on every step. The demo banner lets you reset the simulated portfolio or restart this tour at any time.",
  },
];

let tourPositionBound = false;

function onTourReposition() {
  if (state.tour) positionTour();
}

function startTour() {
  if (!state.demo) enterDemo();
  if (state.modal) closeModal(true);
  state.view = "vaults";
  renderNav();
  state.tour = { index: 0, openedModal: false, steps: TOUR_STEPS };
  if (!tourPositionBound) {
    window.addEventListener("resize", onTourReposition);
    window.addEventListener("scroll", onTourReposition, true);
    tourPositionBound = true;
  }
  goToTourStep(0);
}

function goToTourStep(index) {
  const tour = state.tour;
  if (!tour) return;
  if (index < 0) return;
  if (index >= tour.steps.length) {
    exitTour(true);
    return;
  }
  if (tour.openedModal) {
    closeModal(true);
    tour.openedModal = false;
  }
  tour.index = index;
  const step = tour.steps[index];
  if (step.view && state.view !== step.view) {
    switchView(step.view, { fromTour: true });
  }
  if (step.openDeposit) {
    if (!state.modal) {
      openModal(
        {
          type: "deposit",
          vaultId: "hy",
          source: "usdc",
          amount: "500",
          busy: false,
          error: null,
          success: null,
          stage: null,
          canRetry: true,
        },
        { focus: false },
      );
    }
    tour.openedModal = true;
  }
  renderTourStep();
  if (step.target) {
    const target = document.querySelector(step.target);
    if (target) {
      try {
        target.scrollIntoView({ block: "center", inline: "center", behavior: "auto" });
      } catch {
        /* ignore */
      }
    }
  }
  positionTour();
  setTimeout(positionTour, 60);
  setTimeout(positionTour, 300);
}

function renderTourStep() {
  const root = $("#tour-root");
  const tour = state.tour;
  if (!root) return;
  if (!tour) {
    root.innerHTML = "";
    return;
  }
  const step = tour.steps[tour.index];
  const total = tour.steps.length;
  const isFirst = tour.index === 0;
  const isLast = tour.index === total - 1;
  root.innerHTML = `
    <div class="tour-layer">
      <div class="tour-spotlight ${step.centered ? "is-hidden" : ""}" data-tour-spotlight></div>
      <div class="tour-tooltip ${step.centered ? "is-centered" : ""}" role="dialog" aria-modal="true" aria-label="${escapeHtml(step.title)}" data-tour-tooltip>
        <div class="tour-top">
          <span class="tour-step-label">Step ${tour.index + 1} of ${total}</span>
          <button class="tour-skip" type="button" data-action="tour-exit">Skip tour</button>
        </div>
        <h3>${escapeHtml(step.title)}</h3>
        <p>${step.body}</p>
        <div class="tour-footer">
          <div class="tour-dots" aria-hidden="true">${tour.steps
            .map((_, i) => `<span class="tour-dot ${i === tour.index ? "is-active" : ""}"></span>`)
            .join("")}</div>
          <div class="tour-buttons">
            ${!isFirst ? `<button class="btn btn-ghost btn-sm" type="button" data-action="tour-prev">Back</button>` : ""}
            <button class="btn btn-primary btn-sm" type="button" data-action="tour-next">
              ${isLast ? `Finish ${icon("check")}` : `Next ${icon("arrow-right")}`}
            </button>
          </div>
        </div>
        ${isLast ? `<button class="btn btn-outline btn-sm tour-exit" type="button" data-action="tour-finish">Start exploring</button>` : ""}
      </div>
    </div>`;
}

function positionTour() {
  const tour = state.tour;
  if (!tour) return;
  const step = tour.steps[tour.index];
  const root = $("#tour-root");
  const spot = root ? $("[data-tour-spotlight]", root) : null;
  const tip = root ? $("[data-tour-tooltip]", root) : null;
  if (!spot || !tip) return;

  const centerTooltip = () => {
    spot.classList.add("is-hidden");
    tip.classList.add("is-centered");
    tip.style.left = "";
    tip.style.top = "";
    tip.style.bottom = "";
    tip.style.transform = "";
  };

  if (!step.target || step.centered) {
    centerTooltip();
    return;
  }
  const target = document.querySelector(step.target);
  if (!target) {
    centerTooltip();
    return;
  }
  const rect = target.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) {
    centerTooltip();
    return;
  }
  const pad = 8;
  spot.classList.remove("is-hidden");
  spot.style.top = `${Math.max(4, rect.top - pad)}px`;
  spot.style.left = `${Math.max(4, rect.left - pad)}px`;
  spot.style.width = `${Math.min(window.innerWidth - 8, rect.width + pad * 2)}px`;
  spot.style.height = `${Math.min(window.innerHeight - 8, rect.height + pad * 2)}px`;

  tip.classList.remove("is-centered");
  tip.style.transform = "none";
  const tipRect = tip.getBoundingClientRect();
  const margin = 12;
  const maxLeft = Math.max(margin, window.innerWidth - tipRect.width - margin);
  const left = Math.min(Math.max(margin, rect.left), maxLeft);
  let top;
  if (rect.bottom + 16 + tipRect.height <= window.innerHeight - margin) {
    top = rect.bottom + 16;
  } else if (rect.top - 16 - tipRect.height >= margin) {
    top = rect.top - 16 - tipRect.height;
  } else {
    top = Math.max(margin, Math.min(window.innerHeight - tipRect.height - margin, (window.innerHeight - tipRect.height) / 2));
  }
  tip.style.left = `${left}px`;
  tip.style.top = `${top}px`;
  tip.style.bottom = "auto";
}

function nextTourStep() {
  if (!state.tour) return;
  if (state.tour.index >= state.tour.steps.length - 1) {
    exitTour(true);
  } else {
    goToTourStep(state.tour.index + 1);
  }
}

function prevTourStep() {
  if (!state.tour || state.tour.index <= 0) return;
  goToTourStep(state.tour.index - 1);
}

function exitTour(finished = false) {
  if (!state.tour) return;
  if (state.tour.openedModal) closeModal(true);
  state.tour = null;
  if (tourPositionBound) {
    window.removeEventListener("resize", onTourReposition);
    window.removeEventListener("scroll", onTourReposition, true);
    tourPositionBound = false;
  }
  const root = $("#tour-root");
  if (root) root.innerHTML = "";
  switchView("vaults", { fromTour: true });
  window.scrollTo({ top: 0, behavior: "smooth" });
  renderAll();
  if (finished) toast("Tour complete. Demo mode is all yours to explore.", "success");
}

/* ==========================================================================
   Event handling & boot
   ========================================================================== */

function findRecord(id) {
  return state.activity.find((r) => r.id === id) || null;
}

async function handleActionClick(el) {
  const action = el.dataset.action;
  switch (action) {
    case "nav":
      switchView(el.dataset.tab || "vaults");
      break;
    case "toggle-demo":
      toggleDemo();
      break;
    case "start-demo-tour":
      startTour();
      break;
    case "tour-start":
      startTour();
      break;
    case "tour-next":
      nextTourStep();
      break;
    case "tour-prev":
      prevTourStep();
      break;
    case "tour-exit":
      exitTour(false);
      break;
    case "tour-finish":
      exitTour(true);
      break;
    case "connect-wallet":
      await connectWallet();
      break;
    case "disconnect-wallet":
      disconnectWallet();
      break;
    case "switch-network":
      if (await switchToSepolia()) {
        await refreshAll();
      }
      break;
    case "copy":
      copyText(el.dataset.copy || "");
      break;
    case "refresh-all":
      if (state.demo) {
        await refreshAll();
        toast("Demo data refreshed.", "info", 2200);
      } else {
        await refreshAll();
      }
      break;
    case "scroll-vaults":
      $("#vaults-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
      break;
    case "decrypt-portfolio":
    case "modal-decrypt":
      await decryptPortfolio();
      break;
    case "faucet":
      await handleFaucet();
      break;
    case "open-deposit":
      openDepositModal(el.dataset.vault || "hy");
      break;
    case "open-withdraw":
      openWithdrawModal(el.dataset.vault || "hy");
      break;
    case "open-unshield":
      openUnshieldModal();
      break;
    case "move-from": {
      const vaultId = el.dataset.vault || "hy";
      state.moveForm.fromVaultId = vaultId;
      if (state.moveForm.toVaultId === vaultId) {
        const next = VAULTS.find((v) => v.id !== vaultId);
        state.moveForm.toVaultId = next ? next.id : "prime";
      }
      state.moveForm.error = null;
      switchView("move");
      renderMoveForm();
      setTimeout(() => $("#move-amount")?.focus(), 80);
      break;
    }
    case "start-move":
      startMoveFlow();
      break;
    case "set-max":
      handleSetMax(el.dataset.target);
      break;
    case "set-deposit-source": {
      const m = state.modal;
      if (m?.type === "deposit" && !m.busy && !m.lockSource) {
        m.source = el.dataset.source === "cusdc" ? "cusdc" : "usdc";
        m.error = null;
        renderModal();
      }
      break;
    }
    case "modal-close":
      closeModal();
      break;
    case "modal-submit":
      handleModalSubmit();
      break;
    case "modal-view-activity":
      closeModal(true);
      switchView("activity");
      break;
    case "try-demo-from-modal":
      closeModal(true);
      enterDemo();
      startTour();
      break;
    case "resume-unshield":
      await startUnshieldFlow({ resumeHash: state.pendingUnshield });
      break;
    case "claim": {
      const record = findRecord(el.dataset.id);
      if (record) await handleClaim(record);
      break;
    }
    case "quit": {
      const record = findRecord(el.dataset.id);
      if (record) await handleQuit(record);
      break;
    }
    case "dispatch": {
      const record = findRecord(el.dataset.id);
      if (record) await handleDispatch(record);
      break;
    }
    case "finalize": {
      const record = findRecord(el.dataset.id);
      if (record) await handleFinalize(record);
      break;
    }
    case "continue-move": {
      const record = findRecord(el.dataset.id);
      if (record) handleContinueMove(record);
      break;
    }
    case "filter-activity":
      state.activityFilter = el.dataset.filter || "all";
      renderActivity();
      break;
    case "reset-demo":
      resetDemo();
      break;
    case "open-playthrough":
      openPlaythrough();
      break;
    case "close-playthrough":
      closePlaythrough();
      break;
    case "playthrough-scenario":
      selectPlaythroughScenario(el.dataset.scenario);
      break;
    case "playthrough-prev":
      stepPlaythrough(-1);
      break;
    case "playthrough-next":
      stepPlaythrough(1);
      break;
    case "playthrough-jump":
      goToPlaythroughStep(Number(el.dataset.step));
      break;
    case "playthrough-focus": {
      const p = state.playthrough;
      if (!p?.open) break;
      const sid = p.scenario === "B" ? "B" : "A";
      const steps = REAL_RUN.scenarios[sid].steps;
      const index = Math.min(steps.length - 1, Math.max(0, p.indices[sid] || 0));
      focusPlaythroughTarget(playthroughStepUi(steps[index], sid));
      break;
    }
    case "playthrough-panel":
      scrollToPlaythroughPanel();
      break;
    default:
      break;
  }
}

function bindEvents() {
  document.addEventListener("click", (e) => {
    const el = e.target.closest?.("[data-action]");
    if (!el) {
      if (e.target.matches?.("[data-modal-overlay]")) closeModal();
      return;
    }
    const action = el.dataset.action;
    if (el.tagName === "A" || action === "start-move" || action === "modal-submit") {
      e.preventDefault();
    }
    if (el.disabled) return;
    handleActionClick(el).catch((err) => {
      console.error(err);
      toast(describeError(err), "error");
    });
  });

  document.addEventListener("submit", (e) => {
    if (e.target?.id === "move-form") {
      e.preventDefault();
      startMoveFlow();
    }
  });

  document.addEventListener("input", (e) => {
    const t = e.target;
    if (t.id === "deposit-amount" && state.modal?.type === "deposit") {
      state.modal.amount = t.value;
      state.modal.error = null;
      const hint = $("[data-deposit-estimate]");
      if (hint) hint.textContent = depositEstimateText(state.modal.vaultId, t.value);
    } else if (t.id === "withdraw-amount" && state.modal?.type === "redeem") {
      state.modal.amount = t.value;
      state.modal.error = null;
      const hint = $('[data-estimate="withdraw"]');
      if (hint) hint.textContent = moveEstimateText(state.modal.vaultId, t.value);
    } else if (t.id === "unshield-amount" && state.modal?.type === "unshield") {
      state.modal.amount = t.value;
      state.modal.error = null;
    } else if (t.id === "move-amount") {
      state.moveForm.amount = t.value;
      state.moveForm.error = null;
      const hint = $("[data-move-estimate]");
      if (hint) hint.textContent = moveEstimateText(state.moveForm.fromVaultId, t.value);
    }
  });

  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t.id === "deposit-vault" && state.modal?.type === "deposit" && !state.modal.busy) {
      state.modal.vaultId = t.value;
      state.modal.error = null;
      renderModal();
    } else if (t.id === "move-from") {
      state.moveForm.fromVaultId = t.value;
      if (state.moveForm.toVaultId === t.value) {
        const next = VAULTS.find((v) => v.id !== t.value);
        state.moveForm.toVaultId = next ? next.id : "prime";
      }
      state.moveForm.error = null;
      renderMoveForm();
    } else if (t.id === "move-to") {
      state.moveForm.toVaultId = t.value;
      state.moveForm.error = null;
      renderMoveForm();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (state.tour) {
        exitTour(false);
      } else if (state.playthrough?.open) {
        closePlaythrough();
      } else if (state.modal) {
        closeModal();
      }
      return;
    }
    if ((e.key === "Enter" || e.key === " ") && e.target?.closest?.('[data-action="playthrough-jump"]')) {
      e.preventDefault();
      e.target.closest('[data-action="playthrough-jump"]').click();
      return;
    }
    if (e.key === "Enter" && e.target?.classList?.contains("amount-input")) {
      if (e.target.id === "move-amount") {
        e.preventDefault();
        startMoveFlow();
      } else if (state.modal) {
        e.preventDefault();
        handleModalSubmit();
      }
    }
  });
}

function init() {
  bindEvents();
  renderAll();
  refreshAll().catch((err) => console.warn("Initial refresh failed", err));
  setInterval(() => {
    updateCountdowns();
    renderUpdatedAt();
  }, 1000);
  setInterval(() => {
    if (
      !state.demo &&
      state.wallet.address &&
      state.wallet.chainId === CHAIN_ID &&
      !state.refreshing &&
      !state.modal?.busy &&
      !state.tour
    ) {
      refreshAll().catch(() => {});
    }
  }, 45000);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
