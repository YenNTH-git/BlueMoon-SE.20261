"""Run against a fresh backend wired to a disposable MySQL schema."""
import argparse
import http.client
import json
import os
import ssl
import time
from http.cookies import SimpleCookie
from urllib.parse import urlsplit
from uuid import UUID


class Client:
    def __init__(self, base, ca_file):
        self.url = urlsplit(base)
        self.ssl_context = ssl.create_default_context(cafile=ca_file)
        self.session = None

    def request(self, method, path, *, body=None, headers=None, chunked=False):
        headers = dict(headers or {})
        if body is not None:
            headers.setdefault("Content-Type", "application/json")
            if isinstance(body, dict):
                body = json.dumps(body).encode()
        if self.session:
            headers["Cookie"] = "JSESSIONID=" + self.session

        if self.url.scheme == "https":
            conn = http.client.HTTPSConnection(self.url.hostname, self.url.port, timeout=10,
                                               context=self.ssl_context)
        else:
            conn = http.client.HTTPConnection(self.url.hostname, self.url.port, timeout=10)
        try:
            outgoing = (body[i:i + 4096] for i in range(0, len(body), 4096)) if chunked else body
            conn.request(method, "/api/v1" + path, body=outgoing, headers=headers, encode_chunked=chunked)
            result = conn.getresponse()
            for name, value in result.getheaders():
                if name.lower() == "set-cookie":
                    cookie = SimpleCookie(value).get("JSESSIONID")
                    if cookie is not None:
                        self.session = cookie.value
            content = result.read()
            return result.status, result.headers, json.loads(content) if content else None
        finally:
            conn.close()


def expect(result, status, error_code=None):
    actual, headers, body = result
    assert actual == status, (actual, status, body.get("code") if isinstance(body, dict) else None)
    request_id = headers["X-Request-ID"]
    assert str(UUID(request_id)) == request_id
    if error_code:
        assert body["code"] == error_code, body["code"]
        assert body["requestId"] == request_id
        assert set(body) == {"code", "message", "fieldErrors", "requestId"}
    return headers, body


def run(args):
    client = Client(args.base, args.ca_file)
    credentials = {"login": os.environ["SMOKE_ADMIN_LOGIN"], "password": os.environ["SMOKE_ADMIN_PASSWORD"]}

    health_headers, _ = expect(client.request("GET", "/health", headers={"X-Request-ID": "client-id"}), 200)
    assert health_headers["X-Request-ID"] != "client-id"
    assert health_headers["X-Content-Type-Options"] == "nosniff"
    assert health_headers["X-Frame-Options"] == "DENY"
    assert health_headers["Referrer-Policy"] == "no-referrer"
    if client.url.scheme == "https":
        assert "max-age=" in health_headers["Strict-Transport-Security"]

    expect(client.request("GET", "/me"), 401, "AUTH_REQUIRED")
    expect(client.request("POST", "/auth/login", body=credentials), 403, "ACCESS_DENIED")
    client = Client(args.base, args.ca_file)
    headers, token = expect(client.request("GET", "/auth/csrf"), 200)
    initial_session = client.session
    cookie = SimpleCookie(headers["Set-Cookie"])["JSESSIONID"]
    assert initial_session and cookie["httponly"] and cookie["samesite"].lower() == "lax"
    assert bool(cookie["secure"]) == (client.url.scheme == "https")
    assert "no-store" in headers["Cache-Control"]
    csrf = {token["headerName"]: token["token"]}

    expect(client.request("POST", "/auth/login", body={}, headers=csrf), 400, "VALIDATION_ERROR")
    expect(client.request("POST", "/auth/login", body=b"{}{}", headers=csrf), 400, "INVALID_JSON")
    large = b"{}" + b" " * (64 * 1024 - 1)
    for chunked in (False, True):
        expect(client.request("POST", "/auth/login", body=large, headers=csrf, chunked=chunked),
               413, "REQUEST_TOO_LARGE")

    for wrong_password in ("p05-invalid-password-marker", "é" * 37):
        expect(client.request("POST", "/auth/login", headers=csrf,
                              body={**credentials, "password": wrong_password}), 401, "INVALID_CREDENTIALS")
    _, profile = expect(client.request("POST", "/auth/login", headers=csrf, body=credentials), 200)
    assert profile["role"] == "ADMIN" and client.session != initial_session
    expect(client.request("POST", "/auth/logout", headers=csrf), 403, "ACCESS_DENIED")

    _, token = expect(client.request("GET", "/auth/csrf"), 200)
    csrf = {token["headerName"]: token["token"]}
    headers, _ = expect(client.request("POST", "/auth/login", body=credentials,
                                      headers={**csrf, "X-Forwarded-For": "192.0.2.50"}),
                        429, "LOGIN_RATE_LIMITED")
    delay = int(headers["Retry-After"])
    assert 1 <= delay <= args.window_seconds
    time.sleep(delay)
    expect(client.request("POST", "/auth/login", headers=csrf, body=credentials), 200)
    _, token = expect(client.request("GET", "/auth/csrf"), 200)
    expect(client.request("POST", "/auth/logout", headers={token["headerName"]: token["token"]}), 204)
    expect(client.request("GET", "/me"), 401, "AUTH_REQUIRED")
    print("P0.5: HTTP errors, request IDs, JSON size, secure headers, CSRF, session and login limit passed")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", required=True, help="Started with login.max-attempts=3 on an isolated instance")
    parser.add_argument("--window-seconds", type=int, default=10, help="Configured login.window-seconds")
    parser.add_argument("--ca-file", help="PEM CA for the HTTPS smoke")
    run(parser.parse_args())
