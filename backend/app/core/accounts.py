"""Rules for usernames and passwords."""

import random
import re
import unicodedata

MIN_PASSWORD = 8
MAX_PASSWORD_BYTES = 72  # bcrypt ignores anything after this

# Frequent choices, compared without their trailing numbers and symbols ("Password@123" counts as "password").
COMMON = {
    "password", "passw0rd", "p@ssword", "p@ssw0rd", "qwerty", "qwertyui", "qwertyuiop", "asdfghjk", "zxcvbnm", "iloveyou",
    "welcome", "admin", "administrator", "letmein", "sunshine", "princess", "football", "cricket", "monkey", "dragon",
    "india", "indian", "bharat", "sudhaar", "civicsense", "abcdefgh", "abcd", "abc", "test", "testing", "changeme", "secret",
}

RESERVED = {"admin", "administrator", "moderator", "sudhaar", "official", "support", "system", "root", "municipality", "police"}

FIRST = ["sunny", "bright", "swift", "green", "kind", "brave", "clever", "calm", "lively", "honest"]
SECOND = ["peacock", "banyan", "koel", "lotus", "tiger", "neem", "parrot", "river", "mango", "sparrow"]


def password_problem(password: str, username: str = "", email: str = "") -> str | None:
    """Why this password is not accepted, or None."""
    if len(password) < MIN_PASSWORD:
        return f"Use at least {MIN_PASSWORD} characters"
    if len(password.encode()) > MAX_PASSWORD_BYTES:
        return "Password is too long"
    if not any(c.isalpha() for c in password) or not any(c.isdigit() for c in password):
        return "Use both letters and numbers"
    if len(set(password)) < 4:
        return "Use a wider mix of characters"
    lowered = password.lower()
    base = re.sub(r"[\W\d_]+$", "", lowered)
    if base in COMMON or lowered in COMMON or re.fullmatch(r"(?:0?123456789?0?)+\D?", lowered):
        return "That password is too common"
    for part in (username.lower(), email.lower().split("@")[0]):
        if len(part) >= 4 and part in lowered:
            return "Do not use your name or email in the password"
    return None


def clean_username(value: str) -> str:
    """Letters of any language, numbers, spaces, dot, dash and underscore."""
    name = " ".join(unicodedata.normalize("NFC", value).split())
    if not 3 <= len(name) <= 30:
        raise ValueError("Use 3 to 30 characters")
    if not all(c in " ._-" or unicodedata.category(c)[0] in "LMN" for c in name):
        raise ValueError("Use letters, numbers, spaces, dot, dash or underscore")
    if unicodedata.category(name[0])[0] not in "LN":
        raise ValueError("Start with a letter or number")
    if re.sub(r"[ ._\-\d]", "", name).lower() in RESERVED:
        raise ValueError("That name is reserved")
    return name


def suggest_username() -> str:
    return f"{random.choice(FIRST)}-{random.choice(SECOND)}-{random.randint(10, 9999)}"
