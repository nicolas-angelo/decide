# Security policy

> [!WARNING]
> **Decide AI is experimental and not intended for production use.**

## Report a vulnerability

If you discover a security vulnerability in Decide AI, please [report it privately on GitHub](https://github.com/nicolas-angelo/decide/security/advisories/new).

Include the affected version and steps to reproduce the issue. Please omit credentials and personal data.

We’ll investigate all legitimate reports and work with you to coordinate disclosure.

## Model behavior and security

Treat model decisions as untrusted input. Keep instructions separate from user content and enforce permissions and business rules independently of the model’s answer or probability.

An incorrect classification alone is usually a model quality issue. If Decide exposes another user’s data, mixes decisions across requests or bypasses a configured check, please report it privately. If you’re unsure, use the private reporting form.
