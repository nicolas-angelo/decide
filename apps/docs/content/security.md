---
title: Security
description: Treat model decisions as untrusted input.
---

- Keep decision instructions separate from user-supplied content.
- Use decisions to classify intent and recommend actions.
- Enforce authorization and business rules independently before executing sensitive operations.
- Never rely on model probability as a security boundary.

A model can recognize that a customer wants a refund. Your application still needs to verify that the customer owns the order and that the order qualifies for a refund.
