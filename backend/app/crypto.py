"""AES-GCM for OAuth tokens at rest. Key: TOKEN_KEY in .env (base64 of 32 random bytes).

Losing or changing TOKEN_KEY makes stored tokens unreadable: reconnect the accounts.
"""
import base64
import os

from cryptography.hazmat.primitives.ciphers.aead import AESGCM


def _key() -> AESGCM:
    raw = os.environ.get("TOKEN_KEY")
    if not raw:
        raise RuntimeError("TOKEN_KEY missing from backend/.env; create one with: "
                           "python -c \"import os,base64;print(base64.b64encode(os.urandom(32)).decode())\"")
    return AESGCM(base64.b64decode(raw))


def encrypt(plain: str) -> str:
    nonce = os.urandom(12)  # unique per message; GCM breaks if a nonce repeats under one key
    return base64.b64encode(nonce + _key().encrypt(nonce, plain.encode(), None)).decode()


def decrypt(token: str) -> str:
    raw = base64.b64decode(token)
    return _key().decrypt(raw[:12], raw[12:], None).decode()
