from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from app.api.routes import reports, classify, leaderboard, auth, admin, learn, places
from app.core.config import settings

app = FastAPI(
    title="Sudhaar API",
    description="Backend for the Sudhaar civic issue reporting platform",
    version="0.1.0",
    # The interactive API pages are for development only.
    docs_url="/docs" if settings.DEBUG else None,
    redoc_url=None,
    openapi_url="/openapi.json" if settings.DEBUG else None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"  # personal data is not to be kept by browsers or proxies
    return response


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
