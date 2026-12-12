from contextlib import contextmanager
from datetime import date
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import create_app
from app import auth
from app.routes import personal_fitness


@pytest.fixture
def authenticated_fitness_client(monkeypatch):
    app = create_app()

    class Cursor:
        def execute(self, _query, _params):
            pass

        def fetchone(self):
            return {"account_id": 7, "session_version": 3}

        def close(self):
            pass

    @contextmanager
    def fake_connection():
        yield object(), Cursor()

    monkeypatch.setattr(auth, "connection", fake_connection)
    client = app.test_client()
    with client.session_transaction() as session:
        session["account_id"] = 7
        session["session_version"] = 3
    return client


def test_pagination_defaults_and_caps_page_size(authenticated_fitness_client, monkeypatch):
    calls = []

    def list_records(*args):
        calls.append(args)
        return {"records": [], "page": args[3], "per_page": args[4], "total": 0, "total_pages": 0}

    monkeypatch.setattr(personal_fitness, "list_records", list_records)
    default = authenticated_fitness_client.get("/api/fitness/history?page=1")
    capped = authenticated_fitness_client.get("/api/fitness?page=2&per_page=1000")

    assert default.status_code == 200
    assert default.json["data"]["per_page"] == 50
    assert capped.status_code == 200
    assert capped.json["data"]["per_page"] == 100
    assert calls == [(7, None, None, 1, 50), (7, None, None, 2, 100)]


def test_pagination_limit_alias_and_date_filters_are_forwarded(authenticated_fitness_client, monkeypatch):
    calls = []
    monkeypatch.setattr(personal_fitness, "list_records", lambda *args: calls.append(args) or {
        "records": [], "page": 2, "per_page": 5, "total": 5, "total_pages": 1,
    })

    response = authenticated_fitness_client.get(
        "/api/fitness/history?page=2&limit=5&start=2026-11-01&end=2026-11-30"
    )

    assert response.status_code == 200
    assert calls == [(7, date(2026, 11, 1), date(2026, 11, 30), 2, 5)]
    assert response.json["data"]["records"] == []


@pytest.mark.parametrize("query", ["page=0", "page=-1", "page=abc", "per_page=0", "limit=nope"])
def test_invalid_pagination_parameters_return_validation_error(authenticated_fitness_client, query):
    response = authenticated_fitness_client.get(f"/api/fitness/history?{query}")
    assert response.status_code == 400
    assert response.json["error"]["code"] == "validation_error"


def test_legacy_history_request_keeps_array_response(authenticated_fitness_client, monkeypatch):
    records = [{"record_id": 12, "record_date": "2026-11-01"}]
    calls = []
    monkeypatch.setattr(personal_fitness, "list_records", lambda *args: calls.append(args) or records)

    response = authenticated_fitness_client.get("/api/fitness/history")

    assert response.status_code == 200
    assert response.json["data"] == records
    assert isinstance(response.json["data"], list)
    assert calls == [(7, None, None)]
