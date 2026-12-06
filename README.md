# Meridian Expenses | Automated Security Testing

## Project Overview

This project was developed as part of my CCT CA2 assessment, using the Express application from CA1. The main objective is to automate security testing and identify vulnerabilities before changes are merged into the main branch.

The application is intended for local testing and educational purposes only. All users and expense records are fictional.

The original application includes staff, finance and administrator accounts. As the original EJS templates were not available, I created basic templates to make the application functional. The original dependencies and package lockfile were retained.

## 1. Running the Application

### Requirements

- Node.js 22
- npm
- Git
- Docker (required to run the security scanners locally)

On macOS, if there are issues installing SQLite dependencies, run:

```sh
xcode-select --install
```

### Quick Start

After extracting the project, open a terminal in the project directory and run:

```sh
bash run-local.sh
```

Alternatively, the application can be started manually:

```sh
npm ci --no-audit --fund=false
npm run seed
export JWT_SECRET="$(openssl rand -hex 32)"
npm start
```

The application is available at:

http://127.0.0.1:3001

The seed script generates passwords for the following demonstration accounts:

- jdoe
- rsmith
- achen
- admin

These passwords are displayed in the terminal when the seed script runs.

Running `npm run seed` again will reset the demonstration database. Passwords, tokens and local database files should not be committed to GitHub.

To stop the application, press `Ctrl+C`.

## 2. Running the Security Tests

The following commands can be used to run the tests locally:

| Command | Description |
|---|---|
| `npm run test:unit` | Runs the application security policy tests. |
| `npm run test:http` | Tests the application through HTTP requests using SQLite and JWT authentication. |
| `npm test` | Runs both test suites. |
| `npm run demonstrate` | Demonstrates how the tests detect a security regression. |

The demonstration introduces a temporary vulnerability into a copy of the application by weakening the ownership check for expense claims.

The expected results are:

1. The original secure version passes the tests.
2. The vulnerable version fails the tests.
3. The restored secure version passes the tests again.

The demonstration does not permanently modify the original application.

## 3. GitHub Actions Security Pipeline

GitHub Actions is used to automate security testing whenever changes are pushed to the repository or a pull request is created.

The pipeline includes the following tools and checks:

| Tool | Purpose |
|---|---|
| Semgrep | Static Application Security Testing (SAST). |
| npm audit | Software Composition Analysis (SCA). |
| Gitleaks | Detection of exposed secrets and credentials. |
| npm ci | Installation and verification of dependencies. |
| Custom security tests | Detection of application-specific security vulnerabilities. |
| Security gate | Determines whether the security checks have passed or failed. |


## 4. Application Security Improvements

The following security controls are implemented and covered by the application tests:

- Staff members can only access their own expense claims.
- Finance and administrator accounts can view other users' claims.
- Receipt access follows the same ownership rules as expense claims.
- Users cannot change their own roles through profile updates.
- Invalid expense submissions are rejected.
- Authentication is managed using JWTs.

These controls help protect against unauthorised access, privilege escalation and invalid user input.

## 5. Limitations and Future Improvements

Although the project includes several security controls, it is not intended to be a production-ready application.

Some areas that could be improved in the future include:

- CSRF protection.
- Login rate limiting.
- CSV injection prevention.
- Session and token management.
- Financial calculation accuracy.
- Receipt management.
- Pinning GitHub Actions and Docker images to specific commits and digests.
- Expanding the Semgrep rules to detect additional vulnerabilities.

Another limitation is that automated security tools cannot identify every vulnerability, particularly those related to business logic and application-specific authorisation.

The original dependency lockfile was retained. This helps ensure consistent installations but does not guarantee that all dependencies are secure.

## 6. Testing Evidence

Available local testing evidence is stored in the `evidence/` directory.

Additional evidence should be collected from GitHub Actions, including:

- Successful pipeline execution.
- Failed pipeline execution after introducing a vulnerability.
- Successful execution after fixing the vulnerability.
- SAST, SCA and secret detection reports.
- Custom security test results.
- Screenshots showing branch protection and the security gate.

The HTTP integration tests and external security scanner results still require verification. Actual results should be recorded in the assessment report.

Any use of AI-assisted development should also be documented according to the CCT assessment requirements.

## 7. Disclaimer

This application was created for educational purposes as part of my cybersecurity assessment. It should only be used in a controlled local environment and should not be exposed to the public internet.
