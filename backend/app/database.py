from contextlib import contextmanager
from time import perf_counter
import mysql.connector
from flask import current_app, g, has_request_context


class TimedCursor:
    def __init__(self, cursor):
        self._cursor = cursor

    def execute(self, operation, params=None):
        started = perf_counter()
        try:
            return self._cursor.execute(operation, params)
        finally:
            if has_request_context():
                g.database_sql_ms = getattr(g, "database_sql_ms", 0.0) + (perf_counter() - started) * 1000

    def __getattr__(self, name):
        return getattr(self._cursor, name)


@contextmanager
def connection(dictionary=True):
    cfg = current_app.config
    connect_started = perf_counter()
    try:
        conn = mysql.connector.connect(
            host=cfg["DB_HOST"],
            port=cfg["DB_PORT"],
            user=cfg["DB_USER"],
            password=cfg["DB_PASSWORD"],
            database=cfg["DB_NAME"],
            connection_timeout=cfg["DB_CONNECT_TIMEOUT"],
            read_timeout=cfg["DB_READ_TIMEOUT"],
            write_timeout=cfg["DB_WRITE_TIMEOUT"],
            ssl_ca=cfg["DB_SSL_CA"] or None,
            ssl_verify_cert=cfg["DB_SSL_VERIFY_CERT"],
            ssl_verify_identity=cfg["DB_SSL_VERIFY_IDENTITY"],
        )
    finally:
        if has_request_context():
            g.database_connect_ms = getattr(g, "database_connect_ms", 0.0) + (perf_counter() - connect_started) * 1000
    cursor = None
    try:
        cursor = TimedCursor(conn.cursor(dictionary=dictionary))
        yield conn, cursor
    except Exception:
        conn.rollback()
        raise
    finally:
        if cursor is not None:
            cursor.close()
        conn.close()
