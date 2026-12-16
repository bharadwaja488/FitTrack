import sys
from contextlib import contextmanager
from pathlib import Path
from unittest.mock import Mock

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import create_app
from app.services import account_service


@pytest.fixture
def setup_mail(monkeypatch):
    app = create_app()
    app.config.update(
        MAIL_ENABLED=True, FRONTEND_URL="https://fittrack.example.com/",
        BREVO_API_KEY="test-only-value", BREVO_SENDER_EMAIL="sender@example.com",
    )
    cursor = Mock()
    cursor.fetchone.return_value = {"account_id": 7, "session_version": 2}

    @contextmanager
    def connection():
        yield None, cursor

    post = Mock(return_value=Mock(status_code=201))
    monkeypatch.setattr(account_service, "connection", connection)
    monkeypatch.setattr(account_service.requests, "post", post)
    return app, post, cursor


def test_brevo_sends_signed_fragment_link_to_account_only(setup_mail):
    app, post, cursor = setup_mail
    with app.app_context():
        account_service.send_password_reset("test@example.com")
        args, kwargs = post.call_args
        assert args == ("https://api.brevo.com/v3/smtp/email",)
        assert not kwargs["allow_redirects"]
        assert kwargs["headers"]["api-key"] == "test-only-value"
        message = kwargs["json"]
        assert message["to"] == [{"email": "test@example.com"}]
        assert message["sender"]["email"] == "sender@example.com"
        link = message["textContent"].splitlines()[2]
        assert link.startswith("https://fittrack.example.com/reset-password#token=")
        payload = account_service.reset_serializer().loads(link.split("token=")[1], max_age=1800)
        assert payload == {"id": 7, "version": 2}
        cursor.fetchone.return_value = None
        account_service.send_password_reset("absent@example.com")
        post.assert_called_once()


def test_provider_failure_and_absent_account_have_same_public_response(setup_mail, caplog):
    app, post, cursor = setup_mail
    client = app.test_client()
    headers = {"X-CSRF-Token": client.get("/api/auth/csrf").json["data"]["csrf_token"]}
    post.side_effect = RuntimeError("test-only-value")
    body = {"email": "person@example.com"}
    failed = client.post("/api/auth/forgot-password", json=body, headers=headers)
    cursor.fetchone.return_value = None
    absent = client.post("/api/auth/forgot-password", json=body, headers=headers)
    assert failed.status_code == absent.status_code == 200
    assert failed.json == absent.json
    assert "Password reset delivery failed" in caplog.text
    assert "test-only-value" not in caplog.text
