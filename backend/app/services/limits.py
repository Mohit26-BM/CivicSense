"""Slow down guessing and sign-up floods.

Counts are kept in memory: enough for one server, and they start again when it restarts.
"""

import time
from collections import defaultdict, deque

from fastapi import HTTPException

_events: dict = defaultdict(deque)


def _recent(key: str, seconds: int) -> deque:
    events = _events[key]
    while events and events[0] <= time.time() - seconds:
        events.popleft()
    return events


def check(key: str, limit: int, seconds: int) -> None:
    events = _recent(key, seconds)
    if len(events) >= limit:
        wait = int(events[0] + seconds - time.time()) + 1
        minutes = max(1, round(wait / 60))
        raise HTTPException(
            status_code=429,
            detail=f"Too many attempts. Try again in {minutes} minute{'s' if minutes > 1 else ''}.",
            headers={"Retry-After": str(wait)},
        )


def record(key: str) -> None:
    if len(_events) > 10_000:
        _events.clear()
    _events[key].append(time.time())


def forget(key: str) -> None:
    _events.pop(key, None)


def clear() -> None:
    _events.clear()
