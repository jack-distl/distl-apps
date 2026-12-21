---
title: Client hub
feature: client_hub
---
## What is the client hub
Page: /clients/:client/hub
Also: client portal, client login, help desk, tickets, instead of Monday links
A login for clients at /hub, so they stop getting Monday board links. They sign in with Google or an emailed link and see their requests: each one's status and the updates meant for them, plus a form to send a new one. The team keeps working in Monday as now: a new request lands on the client's Monday board.

## How do I set up the client hub for a client
Page: /clients/:client/hub
Also: connect monday board, add a client login, invite a client
Client hub on the client's Overview header opens the setup. Pick the Monday board (and group, if the client shares a board) where their requests live, then add a login with the client's email. They get an email with a sign-in link, or can sign in with Google at /hub using that email. Turn a login off any time. The bottom of the page shows the hub exactly as the client sees it.

## What does a client see of a Monday item
Page: /clients/:client/hub
Also: client updates, internal updates, status
The item's name, a plain status (Booked in, In progress, Waiting on you, Done) and only two kinds of update: what they sent, and team updates that start with "Client:". Every other update on the item stays internal.

## How do hours left work in the client hub
Page: /clients/:client/hub
Also: workflowmax, wfm, support block, hours remaining, top up, block of hours
The hub's Dashboard shows a client the hours left across their open support blocks in WorkflowMax, a bar of what's used and a Top up button that opens an email to help@distl.com.au. A block is a WorkflowMax job with "block" in its name; its tasks' estimated time is the block and their actual time is what's used. It syncs once a day, around 5am. On the client's hub setup page, WorkflowMax hours shows the connection and last sync, and an admin picks which WorkflowMax client they are. With no link or no open block, the client sees nothing about hours.

## How do I connect WorkflowMax
Page: /clients/:client/hub
Also: connect wfm, reconnect workflowmax, sync now
An admin opens any client's hub setup, WorkflowMax hours, and clicks Connect WorkflowMax, then signs in to WorkflowMax and approves it. That's once for every client. Sync now pulls the blocks straight away. If WorkflowMax ever stops accepting the sign-in, the panel says so and Connect again fixes it; the hub keeps the last hours until then.
