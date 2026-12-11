"""Give an existing account admin rights.

Run from the backend folder:  python make_admin.py you@example.com
"""

import sys

from sqlalchemy import func

from app.db.database import SessionLocal
from app.db.models import User

if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    db = SessionLocal()
    user = db.query(User).filter(func.lower(User.email) == sys.argv[1].lower()).first()
    if not user:
        raise SystemExit("No account with that email. Register in the app first.")
    user.is_admin = True
    db.commit()
    print(f"{user.username} is now an administrator.")
