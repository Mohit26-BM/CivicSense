# Sudhaar

A gamified civic issue reporting platform with ML-powered image classification. Citizens photograph civic problems — potholes, waterlogging, broken infrastructure — and the app automatically classifies the issue, pins it on a map, and awards points. Administrators manage reports through a built-in React dashboard.

Built as a student capstone project at Lovely Professional University.

---

## Architecture

```text
Sudhaar/
├── backend/        FastAPI REST API + EfficientNet-B0 inference
├── frontend/       React PWA — mobile app + /admin dashboard
└── ml/             Training pipeline, notebooks, dataset scripts
```

**Stack**

| Layer         | Technology                                                       |
| ------------- | ---------------------------------------------------------------- |
| ML Model      | EfficientNet-B0 (PyTorch), fine-tuned on 623 Indian civic images |
| Backend       | FastAPI, SQLAlchemy, Alembic, bcrypt, JWT                        |
| Database      | PostgreSQL via Supabase                                          |
| Image Storage | Cloudinary                                                       |
| Frontend      | React 18, Vite, Tailwind CSS, Leaflet, Recharts                  |

---

## ML Model

- **Architecture:** EfficientNet-B0 with replaced classifier head
- **Classes:** pothole, waste_dumping, broken_infrastructure, waterlogging, road_infrastructure, other
- **Test accuracy:** 93.9% (93 of 99 held-out images). The images come from the same web searches as the training set, so accuracy on phone photos is untested
- **Extra "other" images:** 363 surface and pattern photos from the [Describable Textures Dataset](https://www.robots.ox.ac.uk/~vgg/data/dtd/), listed in `ml/extra_negatives.csv`, so that plain walls and surfaces are not reported as issues. That dataset is for research purposes only: retrain without it for any commercial use. The images are not in this repository
- **Training:** 20 epochs, AdamW + CosineAnnealingLR, class-weighted CrossEntropyLoss
- **Dataset:** 623 images collected via BingImageCrawler, manually reviewed, 70/15/15 split

Trained weights are not included in the repository (binary file). Train your own using the steps below or contact the author.

---

## Local Setup

### Prerequisites

- Python 3.10+
- Node.js 18+
- A [Supabase](https://supabase.com) project (free tier works)
- A [Cloudinary](https://cloudinary.com) account (free tier works)

### 1. Backend

```bash
cd backend
pip install -r requirements.txt
cp .env.example .env
```

Fill in `backend/.env` (see `.env.example`). `SECRET_KEY` must be your own random value of at least 32 characters:

```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

The trained weights must be at `backend/app/ml/model_weights/efficientnet_civic.pt`; the server will not start without them.

Create the tables and start the server:

```bash
alembic upgrade head
uvicorn app.main:app --reload
# API docs: http://localhost:8000/docs
```

Register an account in the app, then make it an administrator:

```bash
python make_admin.py you@example.com
```

Tests use a temporary database and no outside services:

```bash
pip install -r requirements-dev.txt
python -m pytest
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
# App → http://localhost:5173
# Admin dashboard → http://localhost:5173/admin
```

### 3. ML Training (optional — to retrain the model)

```bash
pip install -r ml/requirements.txt

# Download and review images
python ml/scripts/download_images.py --class_name pothole --count 200

# After manual review, copy good images to ml/data/raw/<class>/
# Then run the cleaning and split pipeline
python -m ml.src.data_prep --raw ml/data/raw --out ml/data/processed

# Train (GPU recommended — use ml/notebooks/03_colab_training.ipynb for Google Colab)
python -m ml.src.train --config ml/configs/train_config.yaml

# Check accuracy on the test split
python -m ml.src.evaluate

# Copy weights to backend
copy ml\models\efficientnet_civic.pt backend\app\ml\model_weights\
```

---

## API Endpoints

| Method | Endpoint | Who | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | anyone | Create an account; the username is optional |
| POST | `/api/auth/password` | signed in | Change your password, signing other devices out |
| POST | `/api/auth/login` | anyone | Sign in, returns a token |
| GET | `/api/auth/me` | signed in | Your account and points |
| POST | `/api/classify/` | signed in | Suggest a category for a photo |
| POST | `/api/reports/` | signed in | Submit a photo with its location |
| GET | `/api/reports/` | signed in | All reports, without reporter details |
| GET | `/api/reports/my` | signed in | Your reports |
| GET | `/api/reports/nearby` | signed in | Open reports within 50 m, or `radius` up to 500 m |
| POST | `/api/reports/{id}/confirm` | signed in | "I see it too" |
| POST | `/api/reports/my/seen` | signed in | Clear the "fixed" badge |
| GET | `/api/leaderboard/` | signed in | Points table |
| GET | `/api/learn/progress` | signed in | Challenges, badges and lessons |
| GET | `/api/learn/lessons/{id}` | signed in | A lesson and its questions |
| POST | `/api/learn/lessons/{id}/quiz` | signed in | Mark answers |
| GET | `/api/admin/stats` | admin | Totals for the dashboard |
| GET | `/api/admin/reports` | admin | Reports with reporter details, department and priority (`sort`, `department`) |
| GET | `/api/admin/departments` | admin | Department names |
| GET | `/api/places/bins` | signed in | Bins near a place, from OpenStreetMap and from users |
| POST | `/api/places/bins` | signed in | Add a bin where you are |
| POST | `/api/places/bins/{key}/vote` | signed in | Say a bin is there or gone |
| PATCH | `/api/admin/reports/{id}/status` | admin | Set pending, acknowledged or resolved |
| POST | `/api/admin/reports/{id}/resolve` | admin | Mark fixed with an after photo and note |

## Rules

- A photo can be reported once. Location data inside the file is removed before it is stored.
- Below 80% confidence the app says it cannot identify the photo, and you name the issue yourself.
- 10 points at once when the model is at least 80% confident and you keep its category; otherwise when an administrator acknowledges the report.
- "Other" earns no points. At most 20 reports a day.
- If the same kind of issue is already reported within 50 m, the app offers to confirm it instead: 2 points, once per report, while you are at the spot. Location comes from the phone and can be faked.
- When an issue is fixed with an after photo, the reporter sees a badge and the photo on their profile.

---

## Priority and department

Each report goes to a department by its category: potholes and road damage to Roads, waste to Sanitation, waterlogging to Drainage, broken infrastructure to Public works. Priority is high, medium or low, worked out from the kind of issue, how many people confirmed it, how long it has been open and its size. Point at the label in the admin table to see why. Reports are not sent to any real authority.

## Bins and recycling points

The Bins button on the map lists bins near you from OpenStreetMap. Your position is rounded to about 100 m before it is sent to the Overpass map service. Coverage depends on what volunteers have mapped, and many areas of India have few or none.

## Accounts and security

- **Usernames** are optional (one is made up if left empty) and may use letters of any language, numbers, spaces, dot, dash and underscore. They are unique whatever the capitals.
- **Passwords** need 8 characters or more with letters and numbers, must not be a common one or contain your name or email, and are stored as bcrypt hashes.
- **Sign-in limits:** 5 wrong passwords in 15 minutes for one account from one address (20 from anywhere, 50 per address); 30 sign-ups an hour per address. The counts are held in memory, so use one server process, or a shared store when there are several. Behind a proxy, set it to pass on the visitor's address.
- **Changing your password** signs out every other device. Sign-ins last 7 days.
- **API:** security headers on every answer, personal data not cached, and `/docs` only when `DEBUG=True`.

## Without a signal

A report made with no connection is kept on the phone, with its photo, and sent when the signal returns and the app is open. The photo cannot be checked offline, so you name the issue yourself. A report the server refuses is shown with the reason and can be discarded. The app itself opens offline once it has been loaded from a built copy (`npm run build`).

## Confirming and adding bins

Standing within 100 m of a bin you can say it is there or gone, and add one the map does not have (5 a day). A bin with 2 or more "gone" votes, outnumbering "here", is hidden. Your own added bin is removed as soon as you say it is gone. Location comes from the phone and can be faked. This needs the tables from the latest migration: `alembic upgrade head`.

## Hindi

The screens a user sees and all lessons are in Hindi as well as English; the admin dashboard stays in English. Screen text is in `frontend/src/i18n/hi.js` and lessons in `backend/app/content/lessons_hi.json`. Tests fail if a sentence or lesson has no translation.

## Road-crossing game

Eight moments at a crossing, in AR or on screen: decide whether to cross or wait. Traffic keeps left, as in India.

## Learning

Six lessons with 36 questions (waste sorting, road safety, public hygiene, traffic manners, saving water and emergencies), in `backend/app/content/lessons.json`. Passing one (70%) earns 10 points once.

Weekly challenges start on Monday (Indian time): 3 accepted reports (+15), 2 confirmations (+5), 1 new lesson (+5). Six badges are worked out from what you have done.

---

## AR (Android)

- **Sort the waste** (Learn tab): in Chrome on a phone with Google Play Services for AR, place three bins on the floor and sort 10 items. Other phones play it over the camera view.
- **Measure** (Report screen): tap two points for length and two more for width; the size is saved with the report. Estimates only.
- **Same-spot after photo** (admins, from a map pin or Look around): the original photo is shown faintly over the camera as a guide.
- **Look around** (Map tab): reports within 200 m appear as labels over the camera, using GPS and the compass. Both are rough.

Phones only allow the camera, sensors and AR over HTTPS. With the backend running:

```bash
cd frontend
npm run phone        # built app: loads much faster on a phone
# npm run dev:phone  # while editing, updates as you save
```

Join the phone to the same Wi-Fi, open the `https://192.168.x.x:5173` address that is printed, and accept the certificate warning (it is your own computer's certificate). Allow Node.js on private networks if Windows asks. Anyone on that Wi-Fi can reach the app while this runs.

---

## Issue Categories

| Category                | Description                                     |
| ----------------------- | ----------------------------------------------- |
| `pothole`               | Road potholes and surface damage                |
| `waste_dumping`         | Garbage dumps and overflowing bins              |
| `broken_infrastructure` | Broken streetlights, benches, traffic lights    |
| `waterlogging`          | Flooded roads and waterlogged streets           |
| `road_infrastructure`   | Damaged dividers, faded markings, missing signs |
| `other`                 | Normal street scenes (negative class)           |

---

## Admin Dashboard

Accessible at `/admin` to administrator accounts only.

- **Overview** — KPI cards, reports by category, status pie chart, daily volume
- **Reports** — searchable and filterable table with inline status update
- **Analytics** — model confidence distribution, top cities, low-confidence flagged reports
- **Issue Map** — all reports plotted on an interactive map with category filter

---

## Environment Variables Reference

| Variable                | Description                                                   |
| ----------------------- | ------------------------------------------------------------- |
| `DATABASE_URL`          | PostgreSQL connection string (Supabase session pooler format) |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name                                         |
| `CLOUDINARY_API_KEY`    | Cloudinary API key                                            |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret                                         |
| `SECRET_KEY`            | JWT signing key (any random 32+ char string)                  |
| `DEBUG`                 | `True` for development                                        |
| `ALLOWED_ORIGINS`       | CORS origins as JSON array                                    |
