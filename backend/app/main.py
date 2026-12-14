from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.routes import reports, classify, leaderboard, auth, admin, learn, places
from app.core.config import settings

app = FastAPI(
    title="Sudhaar API",
    description="Backend for the Sudhaar civic issue reporting platform",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(reports.router, prefix="/api/reports", tags=["reports"])
app.include_router(classify.router, prefix="/api/classify", tags=["classify"])
app.include_router(leaderboard.router, prefix="/api/leaderboard", tags=["leaderboard"])
app.include_router(admin.router, prefix="/api/admin", tags=["admin"])
app.include_router(learn.router, prefix="/api/learn", tags=["learn"])
app.include_router(places.router, prefix="/api/places", tags=["places"])


@app.get("/")
def root():
    return {"message": "Sudhaar API is running"}


@app.get("/health")
def health_check():
    return {"status": "ok"}
