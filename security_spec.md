# Firestore Security Architecture Specification

## 1. Data Invariants
1. Every domain document (`safetyInspections`, `crackAnalyses`, `projectSchedules`, `costEstimates`, `aiReports`) must contain an `ownerId` strictly equal to `request.auth.uid` on creation and remain immutable on update.
2. All writes require an authenticated user with `request.auth.token.email_verified == true`.
3. User profile documents at `/users/{userId}` enforce PII isolation: only the owning user (`request.auth.uid == userId`) or a verified admin may read or write them, and users cannot self-assign `role: "admin"` during creation or update.
4. All document IDs must satisfy `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
5. Every string property has explicit upper length bounds; every array property has an upper bound (`<= 25` or `<= 50`) and index-0 type check.
6. All `createdAt` fields must equal `request.time` on creation and remain immutable on update.
7. List queries must evaluate `resource.data.ownerId == request.auth.uid` (or `isAdmin()`) directly in rules rather than relying on client filtering.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read/Write**: Attempt `get`/`create` on `/safetyInspections/insp1` with `auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: Attempt `create` on `/safetyInspections/insp1` with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Identity Spoofing (`ownerId` mismatch)**: Authenticated user `alice` creates `/crackAnalyses/c1` with `ownerId: "bob"` -> `PERMISSION_DENIED`.
4. **Cross-Tenant List Scraping**: Authenticated user `alice` lists `/costEstimates` without `where('ownerId', '==', 'alice')` -> `PERMISSION_DENIED`.
5. **Cross-Tenant Document Read**: Authenticated user `alice` reads `/aiReports/bobReport` owned by `bob` -> `PERMISSION_DENIED`.
6. **Self-Privilege Escalation**: Authenticated user `alice` creates `/users/alice` with `role: "admin"` -> `PERMISSION_DENIED`.
7. **Shadow / Ghost Field Injection**: Authenticated user `alice` creates `/projectSchedules/s1` with extra `isApproved: true` field -> `PERMISSION_DENIED`.
8. **Path ID Poisoning**: Authenticated user `alice` creates `/safetyInspections/bad$id..with..slashes` -> `PERMISSION_DENIED`.
9. **Resource Exhaustion (Oversized String)**: Authenticated user `alice` creates `/crackAnalyses/c1` with 50,000-char `structuralRecommendation` -> `PERMISSION_DENIED`.
10. **Unbounded Array Injection**: Authenticated user `alice` creates `/costEstimates/e1` with 100 items in `items` (limit 50) -> `PERMISSION_DENIED`.
11. **Backdated Timestamp Tampering**: Authenticated user `alice` creates `/aiReports/r1` with `createdAt` not equal to `request.time` -> `PERMISSION_DENIED`.
12. **PII Leak on `/users/{userId}`**: Authenticated user `alice` reads `/users/bob` -> `PERMISSION_DENIED`.
