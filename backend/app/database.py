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


def _connect():
    cfg = current_app.config
    connect_started = perf_counter()
    try:
        return mysql.connector.connect(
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


def close_request_connection(_error=None):
    conn = g.pop("db_connection", None)
    if conn is not None:
        conn.close()


@contextmanager
def connection(dictionary=True):
    # Authentication and the route can reuse the same TLS connection. A
    # checked-out connection is never shared with nested calls or other requests.
    scoped = has_request_context() and not getattr(g, "db_in_use", False)
    conn = g.pop("db_connection", None) if scoped else None
    if conn is None:
        conn = _connect()
    if scoped:
        g.db_in_use = True
    try:
        cursor = conn.cursor(dictionary=dictionary)
        try:
            yield conn, TimedCursor(cursor)
        finally:
            cursor.close()
        # Preserve the old transaction boundary, including for SELECTs.
        if scoped and conn.in_transaction:
            conn.rollback()
    except Exception:
        conn.rollback()
        raise
    else:
        if scoped:
            g.db_connection = conn
    finally:
        if scoped:
            g.db_in_use = False
        if not scoped or g.get("db_connection") is not conn:
            conn.close()
