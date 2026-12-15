# Tacit, on one page

A one-page explainer of [Tacit](https://tacit.finance/) — confidential assets and DeFi on
Bitcoin, an immutable confidential pool on Ethereum, zero-knowledge reflection between them,
and the Tacit chain zk-rollup for private TAC payments.

Built for [poidh bounty #1578](https://poidh.xyz/base/bounty/1578)
("Build the Definitive One-Page Tacit Explainer").

## What's here

- `index.html` — the entire page: one self-contained file, inline CSS + vanilla JS,
  zero external requests. Works from `file://`, any static host, or IPFS.
- `og.png` — 1200×630 Open Graph image referencing poidh bounty #1578.
  The page references it by relative path; after deploying, set `og:image` /
  `twitter:image` to the absolute deployed URL for reliable link previews.

## Sources prioritized

Primary sources only, in this order:

1. **SPEC.md** (normative) — https://github.com/src-company/tacit/blob/main/SPEC.md
   Per-claim section tags on the page (e.g. `SPEC §6.2`) link here.
2. **Repo README + docs/** — https://github.com/src-company/tacit
   (DEPLOYMENTS.md for contract addresses, TAC.md, EVM-POOL.md, chain docs).
3. **Whitepaper** — https://tacit.finance/tacit-v1
4. **tacit.finance** — app/front page; its marketing figures (e.g. "14,000+ wallets
   airdropped", "sale or VC: None") are flagged on the page as self-reported,
   not independently verified.

Secondary summaries were not treated as authoritative. Where documents could
disagree (e.g. ops multisig configuration), the page cites the SPEC value and says so.

Accuracy notes baked into the page: prover sees batch witness; `OP_SWAP_BLIND` is
enabled in the guest but not yet relay-wired; cBTC custody is economic (1.5× wstETH
escrow), not covenant-enforced; reflection waits 24 Bitcoin confirmations; an invalid
Bitcoin op destroys input value; the core pool is immutable while the periphery is
governed; audits so far are largely AI-model reviews.

## Design choices

- **60-second layer first**: headline model, three layer cards, one architecture
  diagram, one interactive demo, one hidden/public split — depth lives in expandable
  sections so the page stays scannable on mobile and at screenshot size.
- **"Sealed envelope" visual system**: warm paper, serif display type, one vermilion
  accent, and redaction bars as the recurring motif for hidden values. Deliberately
  not a generic dark crypto template.
- **One note, three views**: a single worked journey (pay → bridge → swap → exit)
  with an Observer / Recipient / Prover toggle showing exactly what each party can
  read. Vanilla JS, no dependencies, no loading states.
- **Per-claim source tags** instead of a bibliography nobody checks.
- **Honest-limits strip** given equal visual weight to the features.

## License

MIT — see [LICENSE](LICENSE). This is an independent explainer, not an official
Tacit publication.
