# TypeFlow Security Specification

## 1. Data Invariants

1. **Strict Ownership**: User profile documents (`/users/{userId}`), results (`/users/{userId}/results/{resultId}`), and custom texts (`/users/{userId}/customTexts/{textId}`) belong strictly to the verified user whose `request.auth.uid == userId`.
2. **Hardened Admin RBAC**: `isAdmin()` requires `request.auth != null && request.auth.token.email_verified == true` AND either `request.auth.token.email == 'soyabtaoru122105@gmail.com'` or an existing trusted document under `/admins/{request.auth.uid}`. Client writes to `/admins` are globally denied.
3. **Immutable History**: Completed `TestResult` documents cannot be modified after creation (`allow update: if false`). Owners and admins may delete results.
4. **Scoped Listing**: Listing `/users` requires `isAdmin()`. Listing `/passages` requires either `resource.data.active == true` or `isAdmin()`. Listing `/users/{userId}/results` requires either verified ownership (`resource.data.ownerId == request.auth.uid`) or `isAdmin()`.
5. **Strict Schema & Bounds**: Shadow fields are rejected via `hasAll` + `hasOnly` on create and `affectedKeys().hasOnly(...)` on update. Every string enforces length bounds and document IDs enforce `^[a-zA-Z0-9_\-]+$`.
6. **Temporal Integrity**: `createdAt`, `updatedAt`, and `completedAt` must strictly equal `request.time`.

## 2. Adversarial Tests (Dirty Dozen + Admin RBAC)

1. **Unverified Admin Email Spoof**: Matching email with `email_verified: false`. -> `PERMISSION_DENIED`
2. **Normal User Listing `/users`**: Non-admin calling `getDocs(collection(db, "users"))`. -> `PERMISSION_DENIED`
3. **Normal User Creating Passage**: Non-admin writing to `/passages`. -> `PERMISSION_DENIED`
4. **Public Reading Draft Passage**: Signed-out user reading passage where `active == false`. -> `PERMISSION_DENIED`
5. **Self-Promoting to `/admins`**: Client writing `/admins/{uid}`. -> `PERMISSION_DENIED`
6. **Shadow Field Injection on Passage**: Creating passage with extra field `{ isPinned: true }`. -> `PERMISSION_DENIED`
7. **Short/Oversized Passage Content**: Writing passage content `< 10` or `> 5000` chars. -> `PERMISSION_DENIED`
8. **Mutating Completed Result**: Updating `/users/{uid}/results/{rid}` even as admin. -> `PERMISSION_DENIED`
9. **Spoofed Profile Owner**: Creating `/users/alice` as `bob`. -> `PERMISSION_DENIED`
10. **Forged Timestamp**: Writing client-provided `updatedAt` != `request.time`. -> `PERMISSION_DENIED`
11. **Out-of-Range WPM**: Writing `netWpm: 9999` or `accuracy: 150`. -> `PERMISSION_DENIED`
12. **Invalid ID Poisoning**: Creating document with spaces/symbols in ID. -> `PERMISSION_DENIED`
