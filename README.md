# CivicSense

A gamified civic issue reporting platform with ML-powered image classification. Citizens photograph civic problems — potholes, waterlogging, broken infrastructure — and the app automatically classifies the issue, pins it on a map, and awards points. Administrators manage reports through a built-in React dashboard.

Built as a student capstone project at Lovely Professional University.

---

## Architecture

```text
CivicSense/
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
- **Test accuracy:** 91.2% on held-out test set (99 images)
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

Fill in `backend/.env`:

```env
DATABASE_URL=postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
SECRET_KEY=any-random-32-char-string
DEBUG=True
ALLOWED_ORIGINS=["http://localhost:5173"]
```

Run migrations and start the server:

```bash
alembic revision --autogenerate -m "initial tables"
alembic upgrade head
uvicorn app.main:app --reload
# API docs → http://localhost:8000/docs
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

# Copy weights to backend
copy ml\models\efficientnet_civic.pt backend\app\ml\model_weights\
```

---

## API Endpoints

| Method | Endpoint                         | Description                                       |
| ------ | -------------------------------- | ------------------------------------------------- |
| POST   | `/api/auth/register`             | Register a new user                               |
| POST   | `/api/auth/login`                | Login, returns JWT token                          |
| POST   | `/api/classify/`                 | Classify an image (returns category + confidence) |
| POST   | `/api/reports/`                  | Submit a report with image + GPS                  |
| GET    | `/api/reports/`                  | Get all reports (public)                          |
| GET    | `/api/reports/my`                | Get current user's reports                        |
| GET    | `/api/leaderboard/`              | Get points leaderboard                            |
| GET    | `/api/admin/stats`               | Aggregated stats for dashboard                    |
| GET    | `/api/admin/reports`             | All reports with user info                        |
| PATCH  | `/api/admin/reports/{id}/status` | Update report status                              |

Full interactive docs at `http://localhost:8000/docs`.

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

Accessible at `/admin` — no separate login required for local development.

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
