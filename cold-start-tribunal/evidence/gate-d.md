# Gate D: second-agent replication
Fresh agent given only live site + this repo. verify.mjs PASS (all 4 checks).
Answered all verification questions correctly from site/repo alone.
Reproducibility score first pass: 55/100. Gaps found: no exact claim/protection API calls, no prod/rollback commands, no versions, gate-d.md missing, live site lagged repo.
Fixes applied after Gate D: REPRODUCE.md with exact commands+versions, this file, final deploy so live site equals repo index.html, verify.mjs extended.
Honest note: replication was knowledge/verification replication, not a second live deploy into the dedicated account (that would contaminate the one-use account and need another human approve).
