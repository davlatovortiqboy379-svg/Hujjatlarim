# Hujjatlarim — Security Specification & Threat Model

## 1. Core Data Invariants
1. **Master Gate & Private Vault Default**: A document and its compressed image under `/users/{ownerId}/categories/{categoryId}/documents/{docId}` and `documentImages/{docId}` can ONLY be read by the `ownerId`, OR by an authenticated user who holds an active, unexpired grant in `/permissions/{ownerId}_{granteeId}_doc_{docId}` or `/permissions/{ownerId}_{granteeId}_cat_{categoryId}` AND is currently a member of that grant's `groupId`.
2. **No Unbounded Member Arrays**: Group memberships are stored strictly in `/groups/{groupId}/members/{memberId}`. Removing a member immediately revokes access to every shared document and image.
3. **PII Isolation**: User email and optional phone/contact are stored strictly in `/users/{userId}/private/profile`, accessible only by `userId`. Public display names live separately without PII. Invites omit invitee email/phone to prevent enumeration.
4. **Atomic Group Creation & Invite Redemption**: Creating a group requires `existsAfter` on the creator's `admin` member doc. Accepting an invite requires `getAfter` marking the invite `used: true` and `acceptedByUserId == request.auth.uid`, matching the invite's `groupId` and `role`, while checking `expiresAt > request.time`.
5. **Immutable Audit Logs**: `/accessLogs/{logId}` entries can only be created by the active viewer (`viewerId == request.auth.uid`) with `viewedAt == request.time`, can never be updated or deleted, and can only be read by `ownerId`.
6. **Temporal & Size Bounds**: All `createdAt` / `updatedAt` / `joinedAt` / `viewedAt` must equal `request.time`. All IDs match `^[a-zA-Z0-9_\-]+$` (max 128 chars; deterministic `permId` max 240 chars). Every string field has strict `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Identity Spoofing on Document Create**: User B attempts `create` at `/users/userA/categories/passports/documents/doc1` with `ownerId: "userA"`.
2. **Shadow Field Injection on User Profile**: User A writes `{ uid: "userA", displayName: "Ali", role: "superadmin", createdAt: serverTimestamp, updatedAt: serverTimestamp }`.
3. **Self-Role Escalation in Group**: A `'member'` attempts `update` on `/groups/g1/members/userB` changing `role` from `"member"` to `"admin"`.
4. **Unverified Email Write**: User with `email_verified: false` tries to create a group or document.
5. **Blanket List Scraping on Documents**: User B queries `/users/userA/categories/passports/documents` with no active category permission.
6. **Expired Grant Access**: User B tries `get` on `/users/userA/categories/diplomas/documents/d1` when `/permissions/userA_userB_doc_d1` has `expiresAt < request.time`.
7. **Kicked Member Persistent Access**: User B was removed from `/groups/g1/members`, attempts to read using a stale permission doc pointing to `groupId: "g1"`.
8. **Forged Invite Role**: User B redeems an invite with `role: "member"` while writing `role: "admin"` into `/groups/g1/members/userB`.
9. **Reused Invite Code**: User C tries to redeem an invite where `used == true`.
10. **Access Log Tampering**: User B tries to `delete` or `update` an `/accessLogs/{logId}` entry showing they opened User A's passport.
11. **PII Leak Attempt**: User B (same family group) attempts `get` on `/users/userA/private/profile`.
12. **Resource Poisoning / Oversized Image**: User A attempts `create` on `/users/userA/categories/photos/documentImages/p1` with `imageDataUrl` exceeding `750000` bytes or a 2KB document ID.
