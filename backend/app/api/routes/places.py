from fastapi import APIRouter, Depends, HTTPException, Query

from app.api.deps import get_current_user
from app.services.bins import BinsUnavailable, nearby_bins

router = APIRouter(dependencies=[Depends(get_current_user)])


@router.get("/bins")
def bins(
    latitude: float = Query(..., ge=-90, le=90, allow_inf_nan=False),
    longitude: float = Query(..., ge=-180, le=180, allow_inf_nan=False),
    radius: int = Query(1000, ge=100, le=3000),
):
    try:
        return nearby_bins(latitude, longitude, radius)
    except BinsUnavailable:
        raise HTTPException(status_code=502, detail="The map service is not answering. Try again in a minute.")
