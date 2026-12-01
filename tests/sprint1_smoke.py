"""Run against a disposable MySQL-backed BlueMoon instance with an existing admin."""
import argparse
import http.cookiejar
import json
import os
import secrets
import urllib.error
import urllib.request
import uuid


class Client:
    def __init__(self, base):
        self.base = base + "/api/v1"
        self.session = urllib.request.build_opener(
            urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar())
        )

    def call(self, path, expect=200, method="GET", data=None, csrf=True):
        headers = {"Accept": "application/json"}
        if method != "GET" and csrf:
            token = self.call("/auth/csrf")
            headers[token["headerName"]] = token["token"]
        payload = None if data is None else json.dumps(data).encode()
        if payload is not None:
            headers["Content-Type"] = "application/json"
        request = urllib.request.Request(self.base + path, payload, headers, method=method)
        try:
            with self.session.open(request, timeout=10) as response:
                status, body = response.status, response.read()
        except urllib.error.HTTPError as error:
            status, body = error.code, error.read()
        if status != expect:
            # Do not echo submitted credentials or unexpected response bodies.
            raise AssertionError(f"{method} {path}: expected {expect}, got {status}")
        return json.loads(body) if body else None

    def login(self, login, password, expect=200):
        return self.call("/auth/login", expect, "POST", {"login": login, "password": password})


def accounts(base, admin):
    assert admin.call("/health")["database"] == "UP"
    cashier = Client(base)
    cashier.call("/accounts", 401)
    login = "demo_" + uuid.uuid4().hex[:12]
    password = secrets.token_urlsafe(24)
    updated = secrets.token_urlsafe(24)
    payload = {"login": login, "displayName": "Tài khoản kiểm thử", "role": "CASHIER", "initialPassword": password}
    assert admin.call("/accounts", 400, "POST", {**payload, "role": "UNKNOWN"})
    assert admin.call("/accounts", 400, "POST", {**payload, "initialPassword": "short"})
    admin.call("/accounts", 403, "POST", payload, csrf=False)
    account = admin.call("/accounts", 201, "POST", payload)
    path = "/accounts/" + account["id"]
    assert account["status"] == "ACTIVE" and account["createdBy"] and "passwordHash" not in account
    admin.call("/accounts", 409, "POST", payload)
    assert admin.call("/accounts?size=100")["total"] > 1
    cashier.login(login, password)
    cashier.call("/accounts", 403)
    cashier.call("/accounts", 403, "POST", payload)
    cashier.call(path, 403, "PATCH", {"displayName": "Demo", "role": "ADMIN", "status": "ACTIVE"})
    cashier.call("/me/password", 400, "POST", {"currentPassword": "incorrect", "newPassword": updated})
    another = Client(base)
    another.login(login, password)
    cashier.call("/me/password", 204, "POST", {"currentPassword": password, "newPassword": updated})
    another.call("/me", 401)
    cashier.login(login, password, 401)
    cashier.login(login, updated)
    promoted = admin.call(path, 200, "PATCH", {"displayName": "Demo", "role": "ADMIN", "status": "ACTIVE"})
    assert promoted["role"] == "ADMIN"
    cashier.call("/me", 401)
    cashier.login(login, updated)
    cashier.call(path, 409, "PATCH", {"displayName": "Demo", "role": "ADMIN", "status": "INACTIVE"})
    blocked = admin.call(path, 200, "PATCH", {"displayName": "Demo", "role": "CASHIER", "status": "INACTIVE"})
    assert blocked["status"] == "INACTIVE"
    cashier.call("/me", 401)
    cashier.login(login, updated, 401)
    print("Accounts: create, duplicate, validation, authorization, profile, role, status and password passed")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", default="http://127.0.0.1:15173")
    parser.add_argument("--module", choices=["accounts"], default="accounts")
    args = parser.parse_args()
    admin = Client(args.base)
    admin.login(os.environ["SMOKE_ADMIN_LOGIN"], os.environ["SMOKE_ADMIN_PASSWORD"])
    accounts(args.base, admin)


if __name__ == "__main__":
    main()
