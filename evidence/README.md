# Evidence status
Executed in this environment using Node v22.16.0 and npm 10.9.2, 6 December 2026.

- unit-tests.log: 14 passed (9 policy, 5 gate tests).
- mutation.log: secure 9/9, deliberate authorisation mutation 8/9 (exit 1), restored 9/9. The failed test exercises the same canViewClaim function imported by the claim and receipt routes, not the HTTP transport.
- npm-install-local.log: offline installation failed (missing cache).
- http-tests-local.log: HTTP suite could not start because better-sqlite3 was unavailable; not a successful application test.
- npm-audit-online.json and .stderr: online registry audit failed with DNS error. The offline audit emitted zero vulnerabilities without live advisory access; npm-audit-offline-INVALID.json is retained ONLY to demonstrate why offline zeros are not assurance. Do not report it as a pass.
- Semgrep and Gitleaks binaries and Docker were not installed in this runtime. No SAST or secret scan result is claimed.
- GitHub Actions and protected-branch enforcement have not been executed or configured in the user's repository. Collect live CI logs and screenshots before submission.
