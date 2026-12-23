"""Writes learner activity to the warehouse."""

from src.db import connect


def emit_session_event(session_id, learner_id, day, minutes):
    """Record a finished session."""
    conn = connect()
    conn.execute(
        "INSERT INTO learner_events (session_id, learner_id, day, minutes) "
        "VALUES (?, ?, ?, ?)",
        (session_id, learner_id, day, minutes),
    )
    conn.commit()
