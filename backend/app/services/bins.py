"""Bins and recycling points near a place, from OpenStreetMap (through the Overpass API)."""

import json
import logging
import math
import time
import urllib.error
import urllib.parse
import urllib.request

from app.services.geo import distance_m

OVERPASS = "https://overpass-api.de/api/interpreter"
KINDS = {"waste_basket": "Litter bin", "waste_disposal": "Waste container", "recycling": "Recycling point"}
KEEP_SECONDS = 24 * 3600   # bins rarely move, and the free service can take half a minute
_cache: dict = {}
log = logging.getLogger("uvicorn.error")
RETRY_PAUSE = 5


class BinsUnavailable(Exception):
    pass


def fetch(query: str) -> dict:
    request = urllib.request.Request(
        OVERPASS, data=urllib.parse.urlencode({"data": query}).encode(), headers={"User-Agent": "Sudhaar/0.1 (civic app)"}
    )
    for attempt in (1, 2):
        started = time.time()
        try:
            with urllib.request.urlopen(request, timeout=70) as response:
                return json.load(response)
        except urllib.error.HTTPError as problem:
            # The free server often refuses at once when busy; one more try after a pause usually gets in.
            if attempt == 2 or problem.code not in (429, 502, 503, 504) or time.time() - started > 10:
                raise
            time.sleep(RETRY_PAUSE)


def nearby_bins(latitude: float, longitude: float, radius: int) -> list:
    # About 110 m: close enough to search, and less precise than the person's real position.
    lat, lon = round(latitude, 3), round(longitude, 3)
    key = (lat, lon, radius)
    cached = _cache.get(key)
    if cached and time.time() - cached[0] < KEEP_SECONDS:
        found = cached[1]
    else:
        # a box around the rounded position; a little wider, so rounding cannot cut off the edge
        high = (radius + 150) / 111_320
        wide = high / max(math.cos(math.radians(lat)), 0.01)
        box = f"{lat - high:.4f},{lon - wide:.4f},{lat + high:.4f},{lon + wide:.4f}"
        query = "[out:json][timeout:30];(" + "".join(f'node["amenity"="{kind}"]({box});' for kind in KINDS) + ");out 300;"
        try:
            found = fetch(query).get("elements", [])
        except Exception as problem:
            log.warning("Map service failed: %r", problem)
            raise BinsUnavailable from problem
        if len(_cache) > 500:
            _cache.clear()
        _cache[key] = (time.time(), found)

    bins = []
    for node in found:
        tags = node.get("tags", {})
        away = round(distance_m(latitude, longitude, node["lat"], node["lon"]))
        if away > radius or tags.get("amenity") not in KINDS:
            continue
        takes = sorted(k.split(":", 1)[1].replace("_", " ") for k, v in tags.items() if k.startswith("recycling:") and v == "yes")
        bins.append({"id": node["id"], "kind": KINDS[tags["amenity"]], "latitude": node["lat"], "longitude": node["lon"],
                     "distance_m": away, "takes": takes})
    return sorted(bins, key=lambda b: b["distance_m"])[:100]
