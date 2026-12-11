from app.db.models import Report

POINTS_PER_REPORT = 10


POINTS_PER_CONFIRMATION = 2


def award_if_due(report: Report) -> None:
    """Give the reporter their points once. "other" is not a civic issue."""
    if report.points_awarded or report.category == "other":
        return
    report.points_awarded = POINTS_PER_REPORT
    report.user.points = (report.user.points or 0) + POINTS_PER_REPORT
