"""Connect a platform account from the terminal (until OAuth buttons exist in the app).

    .venv/bin/python -m app.connect threads   # paste a token (hidden)
    .venv/bin/python -m app.connect x         # authorize in the browser, paste the address you land on

Tokens are checked against the platform, encrypted, and stored.
"""
import base64
import hashlib
import secrets
import sys
from datetime import timedelta
from getpass import getpass
from urllib.parse import parse_qs, urlencode, urlparse

from sqlalchemy import select

from .crypto import encrypt
from .db import SessionLocal
from .models import SocialAccount, Workspace, now
from .publishers import X_AUTHORIZE, X_REDIRECT, X_SCOPES, save_x_tokens, threads_me, x_client_creds, x_me, x_token


def _store(platform: str, external_id: str, fill) -> None:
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
        acct.external_id = external_id
        fill(acct)
        db.commit()


def threads() -> None:
    token = getpass("Threads access token (input hidden): ").strip()
    if not token:
        sys.exit("no token given")
    me = threads_me(token)  # raises with the platform's message if the token is bad

    def fill(a):
        # shortcut: a pasted token's real expiry is unknown; long-lived Threads tokens last 60 days, so assume it is fresh.
        # Replace with Threads' refresh_access_token call when OAuth lands.
        a.access_token_enc, a.expires_at = encrypt(token), now() + timedelta(days=60)
    _store("threads", me["id"], fill)
    print(f"Connected Threads as @{me.get('username', '?')} (id {me['id']}).")


def pkce() -> tuple[str, str]:
    verifier = secrets.token_urlsafe(64)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    return verifier, challenge


def x() -> None:
    cid, _ = x_client_creds()
    verifier, challenge = pkce()
    state = secrets.token_urlsafe(16)
    url = X_AUTHORIZE + "?" + urlencode({"response_type": "code", "client_id": cid, "redirect_uri": X_REDIRECT, "scope": X_SCOPES,
                                         "state": state, "code_challenge": challenge, "code_challenge_method": "S256"})
    print("1. Open this link, sign in as the account to post from, and click Authorize app:\n\n" + url + "\n")
    print("2. Your browser then lands on a localhost:8000 page that may not load. That's fine.")
    landed = input("   Paste that page's full address here: ").strip()
    q = parse_qs(urlparse(landed).query)
    if q.get("error"):
        sys.exit(f"X said: {q['error'][0]}")
    if q.get("state", [""])[0] != state:  # stops a link from someone else being swapped in
        sys.exit("that address doesn't belong to this login attempt; run the command again")
    tok = x_token({"grant_type": "authorization_code", "code": q["code"][0], "redirect_uri": X_REDIRECT, "code_verifier": verifier})
    me = x_me(tok["access_token"])
    _store("x", me["id"], lambda a: save_x_tokens(a, tok))
    print(f"Connected X as @{me['username']} (id {me['id']}).")


if __name__ == "__main__":
    {"threads": threads, "x": x}.get(sys.argv[1] if len(sys.argv) > 1 else "", lambda: sys.exit("usage: python -m app.connect threads|x"))()
