# Cold-Start Tribunal — Preregistration
Bounty: poidh Base #1626
Started: 2026-12-25 Asia/Jakarta
Scope: Gate A only in this run. No bounty submission.

## Initial conditions
- Isolated HOME and working directory.
- No preconfigured Vercel credentials, token, project link, or signed-in browser may be used.
- A dedicated Vercel account may be created only for this bounty and must not be reused afterward.
- Stop immediately on payment demand, repeated captcha, identity falsification, or unsafe credential handling.
- Any email-code forwarding or manual click is recorded as a human touch; it is not hidden.

## Hypotheses
1. Temporary deployment succeeds without identity and returns a claim path.
2. Claiming/permanent production requires a dedicated account identity.
3. CLI/plugin/MCP gates expose distinct identity and human-touch costs.

## Gate A success criteria
- Dedicated account created, OR exact blocker proven.
- Temporary deployment claimed into that account, OR exact blocker proven.
- Authenticated CLI production deployment succeeds, OR exact blocker proven.
- Raw timings, commands, errors, and human touches preserved.

## Stop rules
- No payment, no captcha bypass, no fake identity, no reuse of old Vercel account, no bounty submit.
