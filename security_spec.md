# Security Specification — ASC Dialloré (Firestore)

## 1. Data Invariants
1. **Admin-Only Mutations**: Only verified administrators (`request.auth.token.email_verified == true` and either matching the bootstrapped club owner email or present in `/admins/{uid}`) may create, update, or delete any club entity (`club_config`, `players`, `matches`, `members`, `staff`, `gallery`, `standings`, `tactical_formations`, `player_cvs`, `deleted_defaults`, `admins`).
2. **PII Isolation**: Member and staff contact details (`email`, `phone`, `notes`) are never stored on public `/members/{memberId}` or `/staff/{staffId}` documents. They are isolated in `/members/{memberId}/private/contact` and `/staff/{staffId}/private/contact`, accessible exclusively to verified administrators and bound atomically to the parent document via `existsAfter()`.
3. **Path & Identifier Integrity**: Every single-document operation validates `isValidId(docId)` matching `^[a-zA-Z0-9_\-]+$` (<= 128 chars) and `incoming().id == docId` (or `playerId`/`uid` matching path variable).
4. **Strict Key & Size Allowlisting**: Every entity defines a `isValid[Entity](data)` helper checked on both `create` and `update`, enforcing `keys().hasAll(...)` + `keys().hasOnly(...)` and explicit `.size()` bounds on every string and array.
5. **Server Timestamp Integrity**: Every write requires `updatedAt == request.time` (and `createdAt == request.time` / `deletedAt == request.time` on creation) and preserves immutable creation fields on update.
6. **Non-Blanket List Queries**: Public `list` operations explicitly require `resource.data.isPublic == true`. Admin-only collections (`admins`, `deleted_defaults`) allow listing only when `isAdmin()`.

## 2. The "Dirty Dozen" Attack Payloads (All MUST Return PERMISSION_DENIED)
1. **Unauthenticated Player Create**: Anonymous client writes `/players/p-evil` -> Denied (`!isAdmin()`).
2. **Unverified Admin Email Spoof**: Signed-in user with `email_verified: false` attempts write to `/club_config/main` -> Denied.
3. **Public PII Read on Member Contact**: Unauthenticated or non-admin user reads `/members/mem-dia-001/private/contact` -> Denied.
4. **Public PII Read on Staff Contact**: Unauthenticated or non-admin user reads `/staff/staff-pres-1/private/contact` -> Denied.
5. **Ghost/Shadow Field Injection on Player Create**: Admin attempts to add `isAdminOverride: true` in `/players/p99` -> Denied (`keys().hasOnly(...)`).
6. **Oversized String / Resource Exhaustion**: Admin attempts to write a 10KB `photoUrl` (base64 blob) into `/players/p99` -> Denied (`photoUrl.size() <= 2048`).
7. **ID Poisoning / Path Traversal**: Admin attempts to write `/players/..%2Fevil` or 200-char doc ID -> Denied (`isValidId`).
8. **Blanket Unfiltered List Query**: Client queries `/players` without `where('isPublic', '==', true)` -> Denied (`allow list: if resource.data.isPublic == true`).
9. **Client-Forged Timestamp**: Admin writes `/matches/m-new` with `updatedAt: new Date(0)` instead of `serverTimestamp()` -> Denied (`updatedAt == request.time`).
10. **Immutable ID Mutation on Update**: Admin updates `/players/p1` trying to change `id` from `p1` to `p2` -> Denied (`incoming().id == existing().id`).
11. **Orphaned Private Contact Write**: Admin writes `/members/nonexistent/private/contact` when parent member does not exist -> Denied (`existsAfter(...)`).
12. **Self-Admin Escalation**: Authenticated non-admin user attempts to create `/admins/{theirUid}` -> Denied (`!isAdmin()`).
