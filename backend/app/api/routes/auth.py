from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import Report, User
from app.api.deps import get_current_user
from app.db.schemas import PasswordChange, Token, UserCreate, UserLogin, UserOut
from app.core.accounts import password_problem, suggest_username
from app.core.security import hash_password, verify_password, create_access_token
from app.services import limits

router = APIRouter()

WINDOW = 15 * 60
# Wrong passwords allowed in 15 minutes: for one account from one address, for one account
# from anywhere, and from one address. The last is generous because a whole college can share one.
PER_ACCOUNT_ADDRESS, PER_ACCOUNT, PER_ADDRESS = 5, 20, 50
SIGNUPS_PER_HOUR = 30
# Checked when no account matches, so a wrong email takes as long as a wrong password.
DUMMY_HASH = hash_password("no-such-account-1")


def address(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def name_taken(db: Session, name: str) -> bool:
    return db.query(User.id).filter(func.lower(User.username) == name.lower()).first() is not None


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(payload: UserCreate, request: Request, db: Session = Depends(get_db)):
    key = f"signup:{address(request)}"
    limits.check(key, SIGNUPS_PER_HOUR, 60 * 60)
    email = payload.email.lower()
    if db.query(User).filter(func.lower(User.email) == email).first():
        raise HTTPException(status_code=400, detail="Email already registered")

    username = payload.username
    if username and name_taken(db, username):
        raise HTTPException(status_code=400, detail="Username already taken")
    while not username or name_taken(db, username):
        username = suggest_username()

    problem = password_problem(payload.password, username, email)
    if problem:
        raise HTTPException(status_code=422, detail=problem)

    user = User(
        username=username,
        email=email,
        hashed_password=hash_password(payload.password),
        ward=payload.ward,
        city=payload.city,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    limits.record(key)
    return user


@router.post("/login", response_model=Token)
def login(payload: UserLogin, request: Request, db: Session = Depends(get_db)):
    email, where = payload.email.lower(), address(request)
    keys = [(f"login:{email}:{where}", PER_ACCOUNT_ADDRESS), (f"login:{email}", PER_ACCOUNT), (f"login-from:{where}", PER_ADDRESS)]
    for key, limit in keys:
        limits.check(key, limit, WINDOW)

    user = db.query(User).filter(func.lower(User.email) == email).first()
    correct = verify_password(payload.password, user.hashed_password if user else DUMMY_HASH)
    if not user or not correct:
        for key, _ in keys:
            limits.record(key)
        raise HTTPException(status_code=401, detail="Invalid credentials")
    limits.forget(f"login:{email}:{where}")
    return {"access_token": create_access_token(str(user.id), user.hashed_password)}


@router.post("/password", response_model=Token)
def change_password(payload: PasswordChange, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Change your password. Every other signed-in device is signed out."""
    key = f"password:{user.id}"
    limits.check(key, PER_ACCOUNT_ADDRESS, WINDOW)
    if not verify_password(payload.current_password, user.hashed_password):
        limits.record(key)
        raise HTTPException(status_code=400, detail="Your current password is wrong")
    problem = password_problem(payload.new_password, user.username, user.email)
    if problem:
        raise HTTPException(status_code=422, detail=problem)
    user.hashed_password = hash_password(payload.new_password)
    db.commit()
    return {"access_token": create_access_token(str(user.id), user.hashed_password)}


@router.get("/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    unseen = db.query(func.count(Report.id)).filter(
        Report.user_id == current_user.id,
        Report.status == "resolved",
        Report.resolution_seen.is_(False),
    ).scalar()
    return UserOut.model_validate(current_user).model_copy(update={"new_resolutions": unseen})
