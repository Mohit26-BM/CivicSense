from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.database import get_db
from app.db.models import BinVote, User, UserBin
from app.services.bins import KINDS, BinsUnavailable, nearby_bins
from app.services.geo import distance_m

router = APIRouter(dependencies=[Depends(get_current_user)])

SAME_BIN_M = 15      # two bins closer than this are taken to be one
AT_THE_BIN_M = 100   # how close you must be to say whether it is there
NEW_PER_DAY = 5
GONE_VOTES = 2       # this many "gone", and more than "here", hides a bin


class Spot(BaseModel):
    latitude: float = Field(ge=-90, le=90, allow_inf_nan=False)
    longitude: float = Field(ge=-180, le=180, allow_inf_nan=False)


class NewBin(Spot):
    kind: Literal["waste_basket", "waste_disposal", "recycling"]


class Vote(Spot):
    there: bool
    bin_latitude: float = Field(ge=-90, le=90, allow_inf_nan=False)
    bin_longitude: float = Field(ge=-180, le=180, allow_inf_nan=False)


def added_near(db: Session, latitude: float, longitude: float, radius: int) -> list:
    box = radius / 90_000  # a degree is at least 90 km anywhere in India
    rows = db.query(UserBin).filter(
        UserBin.latitude.between(latitude - box, latitude + box),
        UserBin.longitude.between(longitude - box, longitude + box),
    )
    found = []
    for row in rows:
        away = round(distance_m(latitude, longitude, row.latitude, row.longitude))
        if away <= radius:
            found.append((row, away))
    return found


@router.get("/bins")
def bins(
    latitude: float = Query(..., ge=-90, le=90, allow_inf_nan=False),
    longitude: float = Query(..., ge=-180, le=180, allow_inf_nan=False),
    radius: int = Query(1000, ge=100, le=3000),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    # Bins added by users are shown even when the outside map service is not answering.
    map_ok = True
    try:
        found = [dict(b, key=f"osm:{b.pop('id')}", source="map", yours=False) for b in map(dict, nearby_bins(latitude, longitude, radius))]
    except BinsUnavailable:
        found, map_ok = [], False
    for row, away in added_near(db, latitude, longitude, radius):
        found.append({"key": f"user:{row.id}", "kind": KINDS[row.kind], "latitude": row.latitude, "longitude": row.longitude,
                      "distance_m": away, "takes": [], "source": "user", "yours": row.user_id == user.id})

    votes: dict = {}
    for vote in db.query(BinVote).filter(BinVote.bin_key.in_([b["key"] for b in found])):
        tally = votes.setdefault(vote.bin_key, {"yes": 0, "no": 0, "your_vote": None})
        tally["yes" if vote.there else "no"] += 1
        if vote.user_id == user.id:
            tally["your_vote"] = vote.there
    for b in found:
        b.update(votes.get(b["key"], {"yes": 0, "no": 0, "your_vote": None}))
    shown = [b for b in found if not (b["no"] >= GONE_VOTES and b["no"] > b["yes"])]
    return {"bins": sorted(shown, key=lambda b: b["distance_m"])[:100], "map_ok": map_ok}


@router.post("/bins", status_code=201)
def add_bin(body: NewBin, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    since = datetime.now(timezone.utc) - timedelta(days=1)
    if db.query(UserBin).filter(UserBin.user_id == user.id, UserBin.created_at >= since).count() >= NEW_PER_DAY:
        raise HTTPException(status_code=429, detail="You can add 5 bins a day")
    if added_near(db, body.latitude, body.longitude, SAME_BIN_M):
        raise HTTPException(status_code=409, detail="A bin is already listed here")
    row = UserBin(user_id=user.id, kind=body.kind, latitude=body.latitude, longitude=body.longitude)
    db.add(row)
    db.commit()
    return {"key": f"user:{row.id}"}


@router.post("/bins/{key}/vote")
def vote(key: str, body: Vote, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    source, _, number = key.partition(":")
    if source not in ("osm", "user") or not number.isdigit() or len(number) > 20:
        raise HTTPException(status_code=404, detail="Bin not found")
    latitude, longitude, row = body.bin_latitude, body.bin_longitude, None
    if source == "user":
        row = db.get(UserBin, int(number))
        if not row:
            raise HTTPException(status_code=404, detail="Bin not found")
        latitude, longitude = row.latitude, row.longitude
    if distance_m(body.latitude, body.longitude, latitude, longitude) > AT_THE_BIN_M:
        raise HTTPException(status_code=400, detail="Go to the bin to say whether it is there")

    # Taking back a bin you added yourself removes it at once.
    if row and row.user_id == user.id and not body.there:
        db.query(BinVote).filter(BinVote.bin_key == key).delete()
        db.delete(row)
        db.commit()
        return {"removed": True}

    mine = db.query(BinVote).filter(BinVote.user_id == user.id, BinVote.bin_key == key).first()
    if mine:
        mine.there = body.there
    else:
        db.add(BinVote(user_id=user.id, bin_key=key, there=body.there))
    db.commit()
    return {"removed": False}
