# Security Policy

## Supported versions

Only the latest release on the `main` branch receives security fixes.

## Reporting a vulnerability

Please report security issues privately through GitHub: open the repository's **Security** tab and choose **Report a vulnerability** (private vulnerability reporting). If that option is not available, open an issue asking for a private channel and do not include any details of the vulnerability in the issue.

Include what you can: affected file or feature, steps to reproduce, and the impact you expect.

Please do not open public issues, discussions or pull requests that disclose a vulnerability before a fix is available.

## Scope notes

- SadaScope is a static, client-side app with no backend and no user accounts.
- Data is stored only in the browser's `localStorage` (`sadascope:*` keys).
- The optional Pollinations key is stored in `localStorage` in plain text on the user's own device, sent only to Pollinations, and excluded from exported backups. Treat it as a low-privilege key.
- Vulnerabilities in third-party dependencies should also be reported to the respective upstream project.
