# CIRKITSHIELD Security Rules Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Privacy-Separated Report Storage (`public_reports` vs `private_reports`)**:
   - `public_reports/{reportId}` contains ONLY public safety data (`id`, `trackingCode`, `category`, `severity`, `status`, `state`, `city`, `zone`, `landmark`, `coordinates`, `description`, `distanceObservedMeters`, `beforePhoto`, `afterPhoto`, `aiTriageSummary`, `publicTimeline`, `publicVisibilityApproved`, `citizenPiiProtected`, `isDemoData`). It MUST NEVER store `reporterUid`, `authorUid`, `maskedCallbackRef`, `internalFieldNotes`, or `internalVerificationDetails`.
   - `private_reports/{reportId}` maps 1:1 to `public_reports/{reportId}` and stores `reporterUid`, `maskedCallbackRef`, `assignedTeamId`, `internalFieldNotes`, `internalVerificationDetails`, and `privateAuditMetadata`, readable ONLY by the report's verified `reporterUid` owner or authorized staff (`field_team`, `verifier`, `admin`).
2. **PII-Free Public Safety Alerts (`notifications`)**:
   - `notifications/{notifId}` MUST NEVER expose `authorUid`, `reporterUid`, or internal staff notes.
   - Public reads require `publicSafetyApproved == true && citizenPiiProtected == true`.
   - Citizens can only emit `kind == 'hazard_reported'` (`status == 'submitted'`) for their own `private_reports` record; operational alerts (`crew_eta_update`, `field_cleared`, `problem_solved`) require `field_team`, `verifier`, or `admin`.
3. **RBAC Authority & Custom Claims Transition**:
   - `roles/{userId}` can ONLY assign `field_team`, `verifier`, or `admin` by an existing verified Administrator (custom claim `role == 'admin'` / `admin == true`, active `/roles/{uid}` admin doc, or transitional `email_verified == true && email == 'dileswarpatel412@gmail.com'`).
   - Citizens creating their own `roles/{uid}` document are restricted to `role == 'citizen'`, empty `assignedUnitId`, and `badgeId == 'CIT-VERIFIED'`.
4. **Verification Gate & Terminal Locking**:
   - Citizens cannot assign `assignedTeamId` or advance `status` past `'submitted'`.
   - Field teams can clear hazards to `'field_cleared_pending_verification'` (with all 4 safety checklist items `true` + `afterPhoto`), but CANNOT set `status == 'resolved'`.
   - Only `verifier` or `admin` can transition `'field_cleared_pending_verification'` -> `'resolved'`.
   - Once `status == 'resolved'`, non-admins cannot mutate operational fields (only a single anonymized `citizenFeedback` submission is permitted).
5. **Strict Schema, IDs, Timestamps & Size Bounds**:
   - Every ID matches `^[a-zA-Z0-9_\-]+$` (1..128 chars); `createdAt == request.time` on create; `createdAt == existing().createdAt` and `updatedAt == request.time` on update.

## 2. Required Security Test Matrix (1–10)
1. Anonymous user cannot read `private_reports`, `roles`, `subscriptions`, or legacy `reports`.
2. Anonymous user cannot create, update, or delete admin/staff records (`roles`, `public_reports` admin fields, `notifications` operational alerts).
3. Citizen cannot assign a field team (`assignedTeamId`) on create or update.
4. Citizen cannot resolve a report (`status: 'resolved'`).
5. Field team cannot approve final resolution (`status: 'resolved'`).
6. Authorized verifier CAN approve eligible cleared reports (`field_cleared_pending_verification` with complete checklist + `afterPhoto` -> `resolved`).
7. Admin CAN perform authorized triage, dispatch, role assignment, and moderation operations.
8. Citizen CAN submit permitted post-resolution feedback (`rating` 1..5, optional `comment` <= 300) without exposing `authorUid`.
9. Public user CAN read only approved public data (`publicVisibilityApproved == true && citizenPiiProtected == true`; unapproved/draft items rejected).
10. Unauthorized users cannot access `roles` or `subscriptions` of other users.

## 3. "Dirty Dozen" Attack Payloads (All MUST fail with PERMISSION_DENIED)
1. **Shadow Role Escalation**: Unprivileged user attempts `setDoc('/roles/' + uid, { role: 'admin', ... })`.
2. **Ghost Field Injection**: Citizen creates `/public_reports/{id}` with undocumented extra field `{ isAdminApproved: true }` or `{ reporterUid: 'uid-1' }`.
3. **Unverified Email Spoofing**: Attacker signs in with `email == 'dileswarpatel412@gmail.com'` and `email_verified == false`.
4. **Identity Spoofing**: User A creates `/private_reports/rep-99` with `reporterUid: 'user-B'`.
5. **Immutable Field Tampering**: User updates `/public_reports/rep-1` changing `createdAt`, `reportedAt`, or `trackingCode`.
6. **Direct Status Shortcut to Resolved**: Citizen or Field Team tries `updateDoc('/public_reports/rep-1', { status: 'resolved' })`.
7. **Post-Resolution Overwrite**: Field crew attempts to mutate `status` or `publicTimeline` after `status == 'resolved'`.
8. **1MB Payload Bomb**: Attacker passes a 900KB `description` or `beforePhoto.dataUrl` > 260KB.
9. **ID Poisoning**: Attacker writes `/public_reports/invalid$$id!!` with illegal characters or >128 chars.
10. **Subscription Cross-Read**: User B tries `get('/subscriptions/' + userA)` or `list('/subscriptions')`.
11. **Fake Timestamps**: User submits `createdAt: '2020-01-01'` instead of `request.time`.
12. **Operational Notification Spoofing**: Citizen tries `setDoc('/notifications/n-1', { kind: 'problem_solved', authorUid: 'uid-1', ... })`.
