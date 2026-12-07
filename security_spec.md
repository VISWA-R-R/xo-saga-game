# Firestore Security Rules Specification

## 1. Data Invariants
- `/users/{userId}` stores private profile data (including email PII) and campaign progress. Only the verified owner (`request.auth.uid == userId && email_verified == true`) can `get`, `create`, or `update` their own document; `list` and `delete` are forbidden.
- `/leaderboard/{userId}` stores non-PII global ranking entries (`uid`, `displayName`, `points`, `wins`, `draws`, `losses`, `completedLevelsCount`, `isPublic`, `updatedAt`). Only verified signed-in users (`request.auth != null && email_verified == true`) can `get` or `list` entries where `isPublic == true`; only the verified owner (`request.auth.uid == userId`) can `create` or `update` their own entry.
- `uid` and `createdAt` are immutable; `updatedAt` must always equal `request.time`.
- `completedLevels` is bounded (`size() <= 100`) and validated to hold integers.

## 2. Adversarial Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated `get`, `list`, or `create` on `/users/userA` or `/leaderboard`.
2. Cross-user `get` by `userB` on `/users/userA` (PII isolation).
3. Collection `list` on `/users` by any user.
4. `create` on `/users/userA` with `isAdmin: true` ghost field.
5. `create` on `/users/userA` with non-zero initial `points` or `wins`.
6. `create` on `/users/userA` with `completedLevels.size() > 100`.
7. Unverified email user reading or writing `/users/userA` or `/leaderboard/userA`.
8. Cross-user write by `userB` to `/leaderboard/userA`.
9. Injecting `email` PII field into `/leaderboard/userA`.
10. Setting `isPublic: false` on `/leaderboard/userA` and attempting `list` without `isPublic == true`.
11. Client timestamp forgery (`updatedAt != request.time`).
12. Value poisoning (`points: -10` or `displayName` > 40 chars).
