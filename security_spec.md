# ATOZ Market Security Rules Specification (Phase 0)

## 1. Data Invariants
- **Global Default Deny**: Any unmatched Firestore document path or Firebase Storage object path is denied by default.
- **PII Isolation**: User email addresses and consent preferences live exclusively under `/users/{userId}/private/{docId}`, readable and writable only by the authenticated verified owner or verified admin.
- **Role Integrity**: Users cannot self-assign `admin` role or approve their own `seller` status (`status: 'approved'`). Only verified admins can write `/admins/{userId}` or approve `/sellers/{sellerId}`.
- **Paid Digital Asset Protection**: Master files in Firebase Storage (`/private/{productId}/...` and `/sellers/{sellerId}/masters/{productId}/...`) can only be read by the owning seller, a verified admin, or a verified buyer with an active `/entitlements/{uid}_{productId}` document (`status == 'active'`).
- **Design Studio Isolation**: User uploads, project previews, and exports under `/studio/{userId}/...` and `/studioProjects/{projectId}` are accessible only to `userId` (`ownerUid`) or verified admins.
- **Path & Volumetric Bounds**: All document IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars), every string enforces `.size()`, timestamps match `request.time`, and Storage uploads enforce strict MIME types and size limits.

## 2. The "Dirty Dozen" Adversarial Payloads
1. Unauthenticated read of `/users/u1/private/info` -> `PERMISSION_DENIED`
2. Cross-user read of `/users/u2/private/info` by `u1` -> `PERMISSION_DENIED`
3. Self-promotion write to `/admins/u1` by non-admin `u1` -> `PERMISSION_DENIED`
4. Shadow field injection on `/users/u1` (`{ uid: 'u1', displayName: 'Alex', isAdmin: true, updatedAt: request.time }`) -> `PERMISSION_DENIED`
5. Self-approval on `/sellers/u1` creation (`{ uid: 'u1', storeName: 'Bad Store', status: 'approved', ... }`) -> `PERMISSION_DENIED`
6. Spoofed seller product creation (`/products/p1` with `sellerUid: 'otherUser'`) -> `PERMISSION_DENIED`
7. Client-forged entitlement creation (`/entitlements/u1_p1` by buyer `u1`) -> `PERMISSION_DENIED`
8. Unverified email write (`request.auth.token.email_verified == false`) to `/studioProjects/proj1` -> `PERMISSION_DENIED`
9. Client-spoofed `createdAt` timestamp not equal to `request.time` -> `PERMISSION_DENIED`
10. Oversized ID poisoning (`1500`-char `{productId}` or invalid characters) -> `PERMISSION_DENIED`
11. Unauthenticated `list` scraping on `/entitlements` or `/studioProjects` -> `PERMISSION_DENIED`
12. Modifying immutable `ownerUid` or `createdAt` on `/studioProjects/proj1` update -> `PERMISSION_DENIED`
