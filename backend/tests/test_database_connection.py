import sys
from pathlib import Path
from unittest.mock import Mock

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import create_app
from app import database


def test_connection_passes_ti_db_tls_port_and_timeouts(monkeypatch):
    app = create_app()
    app.config.update({
        "DB_HOST": "tidb.example.com",
        "DB_PORT": 4000,
        "DB_USER": "cluster.fittrack",
        "DB_PASSWORD": "test-placeholder",
        "DB_NAME": "fittrack_stage",
        "DB_SSL_CA": "/etc/ssl/certs/ca-certificates.crt",
        "DB_SSL_VERIFY_CERT": True,
        "DB_SSL_VERIFY_IDENTITY": True,
        "DB_CONNECT_TIMEOUT": 5,
        "DB_READ_TIMEOUT": 20,
        "DB_WRITE_TIMEOUT": 20,
    })
    cursor = Mock()
    connection = Mock()
    connection.cursor.return_value = cursor
    captured = {}

    def connect(**kwargs):
        captured.update(kwargs)
        return connection

    monkeypatch.setattr(database.mysql.connector, "connect", connect)
    with app.app_context(), database.connection():
        pass

    assert captured["port"] == 4000
    assert captured["ssl_ca"] == "/etc/ssl/certs/ca-certificates.crt"
    assert captured["ssl_verify_cert"] is True
    assert captured["ssl_verify_identity"] is True
    assert captured["connection_timeout"] == 5
    assert captured["read_timeout"] == 20
    assert captured["write_timeout"] == 20
    cursor.close.assert_called_once()
    connection.close.assert_called_once()


def test_request_reuses_connection_with_separate_transactions(monkeypatch):
    app = create_app()
    first = Mock(in_transaction=True)
    second = Mock(in_transaction=False)
    connect = Mock(side_effect=[first, second])
    monkeypatch.setattr(database.mysql.connector, "connect", connect)
    with app.test_request_context(method="POST"):
        with database.connection() as (auth, _):
            assert auth is first
        first.rollback.assert_called_once()
        with database.connection() as (route, _):
            assert route is first
        first.close.assert_not_called()
    first.close.assert_called_once()
    with app.test_request_context(), database.connection() as (other, _):
        assert other is second
    second.close.assert_called_once()
    second.rollback.assert_not_called()
    assert connect.call_count == 2


def test_failed_connection_is_discarded_and_nested_calls_are_independent(monkeypatch):
    app = create_app()
    outer, nested, replacement = Mock(), Mock(), Mock()
    connect = Mock(side_effect=[outer, nested, replacement])
    monkeypatch.setattr(database.mysql.connector, "connect", connect)
    with app.test_request_context():
        with pytest.raises(ValueError), database.connection():
            with database.connection() as (other, _):
                assert other is nested
            nested.close.assert_called_once()
            raise ValueError("invalid input")
        outer.rollback.assert_called_once()
        outer.close.assert_called_once()
        with database.connection() as (fresh, _):
            assert fresh is replacement
    replacement.close.assert_called_once()


@pytest.mark.parametrize("failure", ["stale", "reset"])
def test_reuse_only_after_reset_and_drop_unhealthy_sessions(monkeypatch, failure):
    monkeypatch.setattr("app.Config.DB_REUSE_CONNECTIONS", True)
    app = create_app()
    first, second = Mock(in_transaction=False), Mock(in_transaction=False)
    if failure == "stale":
        first.cursor.side_effect = [Mock(), Mock(), database.mysql.connector.OperationalError("stale")]
    if failure == "reset":
        first.reset_session.side_effect = [None, database.mysql.connector.Error("reset failed")]
    connect = Mock(side_effect=[first, second])
    monkeypatch.setattr(database.mysql.connector, "connect", connect)
    client = app.test_client()
    for _ in range(3):
        response = client.get("/api/health")
        assert response.status_code == 200
        response.close()
    assert connect.call_count == 2
    assert first.reset_session.call_count == 2
    first.close.assert_called_once()
    second.reset_session.assert_called_once()


def test_authenticated_get_reuses_cursor_until_response_closes(monkeypatch):
    monkeypatch.setattr("app.Config.DB_REUSE_CONNECTIONS", True)
    app = create_app()
    conn = Mock(in_transaction=True)
    cursor = conn.cursor.return_value
    cursor.fetchone.side_effect = [{"account_id": 12, "session_version": 3}, None]
    monkeypatch.setattr(database.mysql.connector, "connect", Mock(return_value=conn))
    client = app.test_client()
    with client.session_transaction() as session:
        session.update(account_id=12, session_version=3)
    response = client.get("/api/profile")
    assert response.status_code == 200
    assert cursor.execute.call_count == 2
    conn.cursor.assert_called_once_with(dictionary=True)
    conn.is_connected.assert_not_called()
    conn.reset_session.assert_not_called()
    response.close()
    cursor.close.assert_called_once()
    conn.rollback.assert_called_once()
    conn.reset_session.assert_called_once()


def test_invalid_session_does_not_run_or_recycle_protected_query(monkeypatch):
    monkeypatch.setattr("app.Config.DB_REUSE_CONNECTIONS", True)
    app = create_app()
    conn = Mock(in_transaction=True)
    conn.cursor.return_value.fetchone.return_value = {"account_id": 12, "session_version": 4}
    monkeypatch.setattr(database.mysql.connector, "connect", Mock(return_value=conn))
    client = app.test_client()
    with client.session_transaction() as session:
        session.update(account_id=12, session_version=3)
    response = client.get("/api/profile")
    assert response.status_code == 401
    response.close()
    conn.cursor.return_value.execute.assert_called_once()
    conn.close.assert_called_once()
    conn.reset_session.assert_not_called()
