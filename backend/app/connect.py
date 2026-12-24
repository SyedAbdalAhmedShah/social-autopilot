"""Connect a platform account by pasting its access token (until OAuth buttons exist).

    .venv/bin/python -m app.connect threads

The token is read without echo, checked against the platform, encrypted, and stored.
"""
import sys
from getpass import getpass

from sqlalchemy import select

from .crypto import encrypt
from .db import SessionLocal
from .models import SocialAccount, Workspace
from .publishers import threads_me


def main(platform: str):
    if platform != "threads":
        sys.exit("only 'threads' can be connected so far")
    token = getpass("Threads access token (input hidden): ").strip()
    if not token:
        sys.exit("no token given")
    me = threads_me(token)  # raises with the platform's message if the token is bad
    with SessionLocal() as db:
        ws = db.scalar(select(Workspace).order_by(Workspace.id).limit(1))  # same single-user shortcut as the API
        if not ws:
            ws = Workspace()
            db.add(ws)
            db.flush()
        acct = db.scalar(select(SocialAccount).where(SocialAccount.workspace_id == ws.id, SocialAccount.platform == platform))
        if not acct:
            acct = SocialAccount(workspace_id=ws.id, platform=platform)
            db.add(acct)
        # shortcut: expiry unknown from a pasted token; long-lived Threads tokens last 60 days, refresh flow comes with OAuth
        acct.external_id, acct.access_token_enc, acct.expires_at = me["id"], encrypt(token), None
        db.commit()
    print(f"Connected Threads as @{me.get('username', '?')} (id {me['id']}).")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "")
