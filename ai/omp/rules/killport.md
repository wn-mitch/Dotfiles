---
description: Use the killport command to free a localhost/TCP port instead of manual lsof + kill
alwaysApply: true
---

# Freeing a port

To kill whatever process is listening on a local TCP port, use `killport <port>`
(e.g. `killport 5173`) instead of the manual `lsof -t -iTCP:<port> | xargs kill` dance.

When stopping a dev server you started, free only the port(s) you bound. Leave
ports owned by other/parallel sessions alone.
