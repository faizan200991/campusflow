# CampusFlow — Demo Architecture

## Components

```
Judge browser                          Trusted backend                        Firestore
─────────────                          ───────────────                        ─────────
POST /api/demo                    →    provisionDemoSession()           →    demoSessions/{id}
  (rate-limited 5/min/IP)                • random judgeToken (base64url)       • token, TTL, orgId
                                         • dedicated demo auth user            organizations/demo-org-*
                                         • demo-org-{id} organization            members/{demoUid} (owner)
                                         • 3 published campaigns              campaigns/, products/,
                                         • stock + 1 sample order             inventory/, orders/
  ← 201 {sessionId, judgeToken,
        adminEmail, adminPassword,
        campaigns[], expiresAt}

signInWithEmailAndPassword(judge) →    Firebase Auth (emulator/demo)     →   membership check
judge browses /shop/demo-*/…       →   public catalog (sanitized)        →   published campaigns only
judge checks out                   →   POST /api/orders (transactional)  →   atomic inventory + order
judge uses ERP                     →   /api/admin/* (role-checked)       →   same documents
DELETE /api/demo                   →    recursive delete demo org        →    gone
                                        + delete demo auth user
```

## Isolation mechanisms

1. **Prefix isolation** — every demo organization id starts with `demo-org-`; the demo
   admin user is provisioned with membership in only that organization, so Firestore
   rules (which authorize via membership documents) make all other organizations
   invisible to the judge.
2. **Token ownership** — the judge token is required to read, resume or delete a demo
   session; sessions are stored in the judge's `sessionStorage`, never shared.
3. **Bounded lifetime** — sessions expire after 4 hours (`expiresAt` is checked on
   every resume); the judge can delete their workspace immediately via the UI.
4. **Abuse prevention** — provisioning is rate-limited (5/min/IP) and the total number
   of active demo sessions is capped.
5. **Labeled data** — all demo content is titled "(Demo)" and organizations are marked
   `isDemo: true` with `university: "Demo University (fictional)"`.

## Constraints & honesty notes

- Provisioning uses real Firebase operations (Auth user creation + Firestore writes),
  so it requires **either** the Firebase emulator **or** a configured Firebase project
  the operator is willing to use for demos. If credentials are absent, the demo launch
  button is disabled with setup guidance — there is no frontend-only simulation.
- The demo admin password is generated per session, delivered once to the judge, and
  stored only inside their session storage plus the demo session document (demo-only
  credential — never a real administrator account).
- Cleanup (`DELETE /api/demo`) deletes the demo organization recursively and the demo
  auth user, requiring the correct session token.
