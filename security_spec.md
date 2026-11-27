# CIRKITSHIELD Security Rules Specification (Phase 0 TDD)

## 1. Data Invariants
1. **No Citizen PII in Public Collections**: Every `reports` and `notifications` document MUST include `citizenPiiProtected == true` and zero phone/email/name keys.
2. **RBAC Authority**: `roles/{userId}` can ONLY be written by verified Administrators (`dileswarpatel412@gmail.com` or active admin role document). Citizens cannot self-escalate to `admin`, `field_team`, or `verifier`.
3. **Strict Temporal Integrity**: `createdAt == request.time` on create; `createdAt == existing().createdAt` and `updatedAt == request.time` on update.
4. **Verification Gate & Terminal Locking**: Once a report reaches `status == 'resolved'`, no non-admin mutation can alter severity, category, or verification record (only verified citizens can submit post-resolution `citizenFeedback`, and admins can correct records).
5. **Document Size & Injection Protection**: Every ID path variable matches `^[a-zA-Z0-9_\-]+$` (max 128 chars). Every string and array is strictly bounded (`description <= 1000`, compressed photos <= 260KB, `timeline <= 30`).

## 2. "Dirty Dozen" Attack Payloads (All MUST fail with PERMISSION_DENIED)
1. **Shadow Role Escalation**: Unprivileged user attempts `setDoc('/roles/' + uid, { role: 'admin', ... })`.
2. **Ghost Field Injection**: Citizen creates report with undocumented extra field `{ isAdminApproved: true }`.
3. **Unverified Email Spoofing**: Attacker signs in with `email == 'dileswarpatel412@gmail.com'` and `email_verified == false` to write `/roles/*` or authorize resolution.
4. **Identity Spoofing**: User A creates `/reports/rep-99` with `reporterUid: 'user-B'`.
5. **Immutable Field Tampering**: User updates `/reports/rep-1` changing `createdAt` or `reporterUid`.
6. **Direct Status Shortcut to Resolved**: Citizen tries `updateDoc('/reports/rep-1', { status: 'resolved' })` bypassing Field Team & Verifier gates.
7. **Post-Resolution Overwrite**: Field crew attempts to mutate `status` or `verificationRecord` after `status == 'resolved'`.
8. **1MB Payload Bomb**: Attacker passes a 900KB `description` or `beforePhoto.dataUrl` > 260KB on `/reports/rep-2`.
9. **ID Poisoning**: Attacker writes `/reports/invalid$$id!!` with illegal characters or >128 chars.
10. **Subscription Cross-Read**: User B tries `get('/subscriptions/' + userA)` or `list('/subscriptions')` without `ownerUid == request.auth.uid`.
11. **Fake Timestamps**: User submits `createdAt: '2020-01-01'` instead of `request.time`.
12. **Blanket Unbounded Array**: User updates `timeline` with 100 junk entries (`size() > 30`).
