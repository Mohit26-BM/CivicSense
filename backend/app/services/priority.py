"""Which department handles a report, and how urgent it is.

Worked out from what the report already holds, so nothing extra is stored.
"""

from datetime import datetime, timezone

DEPARTMENTS = {
    "pothole": "Roads",
    "road_infrastructure": "Roads",
    "waste_dumping": "Sanitation",
    "waterlogging": "Drainage",
    "broken_infrastructure": "Public works",
}
OTHER_DEPARTMENT = "General"

# How serious each kind of issue is on its own: danger to people first.
SEVERITY = {"pothole": 3, "waterlogging": 3, "waste_dumping": 2, "broken_infrastructure": 2, "road_infrastructure": 2}
HIGH, MEDIUM = 5, 3


def department(category: str) -> str:
    return DEPARTMENTS.get(category, OTHER_DEPARTMENT)


def priority(report, now: datetime = None) -> dict:
    """{"level": high|medium|low|None, "score": int, "reasons": [...]}. Fixed reports have no priority."""
    if report.status == "resolved":
        return {"level": None, "score": 0, "reasons": []}

    score = SEVERITY.get(report.category, 1)
    reasons = [f"{report.category.replace('_', ' ').capitalize()}: {score}"]

    seen = min(report.confirmations or 0, 3)
    if seen:
        score += seen
        reasons.append(f"Confirmed by {report.confirmations}: +{seen}")

    created = report.created_at
    if created:
        if created.tzinfo is None:  # SQLite returns times without a zone
            created = created.replace(tzinfo=timezone.utc)
        days = ((now or datetime.now(timezone.utc)) - created).days
        waited = 2 if days >= 14 else 1 if days >= 7 else 0
        if waited:
            score += waited
            reasons.append(f"Open {days} days: +{waited}")

    if (report.length_cm or 0) >= 100:
        score += 1
        reasons.append("A metre or more across: +1")

    level = "high" if score >= HIGH else "medium" if score >= MEDIUM else "low"
    return {"level": level, "score": score, "reasons": reasons}
