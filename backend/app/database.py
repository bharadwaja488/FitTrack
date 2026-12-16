from contextlib import contextmanager
from queue import Empty, Full, LifoQueue
from time import perf_counter
import mysql.connector
from flask import current_app, g, has_request_context, request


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


def init_database(app):
    app.teardown_request(close_request_connection)
    if not app.config["DB_REUSE_CONNECTIONS"]:
        return

    # Lazily retain at most one idle connection per Gunicorn thread. No
    # connections are opened at import, startup, or before a worker forks.
    idle = LifoQueue(maxsize=5)
    app.extensions["fittrack_idle_connections"] = idle

    @app.after_request
    def release_connection(response):
        if response.status_code < 400:
            conn = g.pop("db_connection", None)
            cursor = g.pop("read_cursor", None)
            if conn is not None:
                # Reset only after the response is sent. No request can check
                # out this socket until the server has cleared session state.
                response.call_on_close(lambda: _recycle(conn, cursor, idle))
        return response


def _recycle(conn, cursor, idle):
    try:
        if cursor is not None:
            cursor.close()
            if conn.in_transaction:
                conn.rollback()
        conn.reset_session()
        idle.put_nowait((perf_counter(), conn))
    except Full:
        conn.close()
    except Exception:
        # A disconnected server or unsupported reset must never leave a
        # connection with session state available to the next user.
        conn.close()


def _checkout(idle, dictionary):
    while True:
        try:
            returned, conn = idle.get_nowait()
        except Empty:
            return None
        try:
            # Connector/Python checks connectivity when opening the cursor.
            # Retry only here, before any application SQL has been sent.
            if perf_counter() - returned < 120:
                return conn, conn.cursor(dictionary=dictionary)
        except mysql.connector.Error:
            pass
        conn.close()


def _open_cursor(scoped, dictionary):
    cfg = current_app.config
    connect_started = perf_counter()
    try:
        idle = current_app.extensions.get("fittrack_idle_connections")
        if scoped and idle is not None:
            pair = _checkout(idle, dictionary)
            if pair is not None:
                return pair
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
        try:
            return conn, conn.cursor(dictionary=dictionary)
        except Exception:
            conn.close()
            raise
    finally:
        if has_request_context():
            g.database_connect_ms = getattr(g, "database_connect_ms", 0.0) + (perf_counter() - connect_started) * 1000


def close_request_connection(_error=None):
    conn = g.pop("db_connection", None)
    cursor = g.pop("read_cursor", None)
    if conn is not None:
        try:
            if cursor is not None:
                cursor.close()
        finally:
            conn.close()


@contextmanager
def connection(dictionary=True):
    # Sequential GET queries share one read snapshot for authentication and
    # the requested data. Nested callers always get an independent connection.
    scoped = has_request_context() and not getattr(g, "db_in_use", False)
    reading = scoped and request.method in {"GET", "HEAD"} and dictionary
    conn = g.pop("db_connection", None) if scoped else None
    cursor = g.pop("read_cursor", None) if scoped else None
    if scoped:
        g.db_in_use = True
    try:
        if conn is None:
            conn, cursor = _open_cursor(scoped, dictionary)
        elif cursor is not None and not reading:
            cursor.close()
            cursor = None
        if cursor is None:
            cursor = conn.cursor(dictionary=dictionary)
        yield conn, TimedCursor(cursor)
        if reading:
            g.read_cursor = cursor
        else:
            cursor.close()
            if scoped and conn.in_transaction:
                conn.rollback()
        if scoped:
            g.db_connection = conn
    except Exception:
        if conn is not None:
            conn.rollback()
        raise
    finally:
        if scoped:
            g.db_in_use = False
        if conn is not None and (not scoped or g.get("db_connection") is not conn):
            conn.close()
