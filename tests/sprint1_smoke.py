"""Run against a disposable MySQL-backed BlueMoon instance with an existing admin."""
import argparse
import http.cookiejar
import json
import os
import secrets
import subprocess
import urllib.error
import urllib.parse
import urllib.request
import uuid


class Client:
    def __init__(self, base):
        self.base = base + "/api/v1"
        self.session = urllib.request.build_opener(
            urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar())
        )

    def call(self, path, expect=200, method="GET", data=None, csrf=True, extra_headers=None):
        headers = {"Accept": "application/json", **(extra_headers or {})}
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


def free_apartment_codes(admin, count=1, floor=None, area_each=100):
    """Pick codes on a floor that still has room: V23 caps each floor at the 450 m² site."""
    floors = [floor] if floor is not None else secrets.SystemRandom().sample(range(1, 31), 30)
    for candidate in floors:
        rows = admin.call(f"/apartments?floor={candidate}&size=100")["items"]
        used = {row["code"] for row in rows}
        used_area = sum(float(row["areaM2"]) for row in rows)
        available = [f"A-{candidate}{unit:02d}" for unit in range(1, 100)
                     if f"A-{candidate}{unit:02d}" not in used]
        if len(available) >= count and used_area + count * area_each <= 450:
            return secrets.SystemRandom().sample(available, count)
    raise AssertionError("The test schema has no suitable apartment codes left.")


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


def apartments(base, admin):
    code = "DEMO-" + uuid.uuid4().hex[:10]
    payload = {"code": code, "floor": 2, "areaM2": "70.25", "active": True,
               "household": {"label": "Hộ kiểm thử", "startedOn": "2026-12-01"}}
    assert admin.call("/apartments", 400, "POST", {**payload, "areaM2": "0"})
    bad = admin.call("/apartments", 400, "POST", {**payload, "household": {"label": "Demo"}})
    assert "household.startedOn" in bad["fieldErrors"]
    apartment = admin.call("/apartments", 201, "POST", payload)
    path = "/apartments/" + apartment["id"]
    assert apartment["household"]["label"] == "Hộ kiểm thử"
    assert admin.call(path)["areaM2"] == "70.25"
    admin.call("/apartments", 409, "POST", payload)
    assert admin.call("/apartments?code=" + code + "&floor=2&active=true")["total"] == 1
    assert admin.call("/apartments?code=" + code + "&floor=9")["total"] == 0
    update = {key: value for key, value in payload.items() if key != "household"}
    assert admin.call(path, 200, "PATCH", {**update, "active": False})["active"] is False
    admin.call("/apartments/0", 404)
    cashier = login_cashier(base, admin)
    assert set(cashier.call(path)) == {"id", "code"}
    assert set(cashier.call("/apartments?code=" + code)["items"][0]) == {"id", "code"}
    cashier.call("/apartments?floor=2", 403)
    cashier.call("/apartments", 403, "POST", payload)
    cashier.call(path, 403, "PATCH", update)
    print("Apartments: atomic household create, duplicate, validation, filters, update and redaction passed")
    return apartment


def login_cashier(base, admin):
    login = "demo_" + uuid.uuid4().hex[:12]
    password = secrets.token_urlsafe(24)
    admin.call("/accounts", 201, "POST", {
        "login": login, "displayName": "Thủ quỹ kiểm thử", "role": "CASHIER", "initialPassword": password,
    })
    cashier = Client(base)
    cashier.login(login, password)
    return cashier


def households(base, admin):
    code = "HOUSE-" + uuid.uuid4().hex[:8]
    admin.call("/apartments", 201, "POST", {"code": code, "floor": 1, "areaM2": "51.25", "active": True})
    payload = {"apartmentCode": code, "label": "Hộ kiểm thử độc lập", "startedOn": "2026-12-01"}
    admin.call("/households", 404, "POST", {**payload, "apartmentCode": "missing-" + code})
    household = admin.call("/households", 201, "POST", payload)
    admin.call("/households", 409, "POST", payload)
    path = "/households/" + household["id"]
    assert admin.call("/households?apartmentCode=" + code)["total"] == 1
    assert "fullName" in admin.call(path + "/residents", 400, "POST", {})["fieldErrors"]
    assert admin.call(path + "/residents")["total"] == 0
    admin.call("/households/0/residents", 404, "POST", {"fullName": "Không ghi"})
    resident = admin.call(path + "/residents", 201, "POST", {"fullName": "Nhân khẩu kiểm thử"})
    assert resident["apartmentCode"] == code and resident["householdId"] == household["id"]
    other = apartments(base, admin)
    other_id = other["household"]["id"]
    other_path = "/households/" + other_id
    admin.call(other_path + "/head", 400, "PATCH", {"residentId": resident["id"]})
    admin.call(other_path + "/residents/" + resident["id"], 404, "PATCH", {"fullName": "Không ghi"})
    head = admin.call(path + "/head", 200, "PATCH", {"residentId": resident["id"]})
    assert head["headResidentId"] == resident["id"]
    assert admin.call(path + "/residents/" + resident["id"], 200, "PATCH",
                      {"fullName": "Nhân khẩu đã sửa"})["head"]
    assert admin.call(path + "/residents?fullName=" + urllib.parse.quote("đã sửa"))["total"] == 1
    assert admin.call("/residents?apartmentCode=" + code)["items"][0]["fullName"] == "Nhân khẩu đã sửa"
    cashier = login_cashier(base, admin)
    for endpoint in ("/households", "/residents", path + "/residents"):
        cashier.call(endpoint, 403)
    cashier.call(path + "/head", 403, "PATCH", {"residentId": resident["id"]})
    print("Households: link, duplicate, residents, cross-household checks, head and permissions passed")


def fees(base, admin, db_history):
    code = "FEE-" + uuid.uuid4().hex[:10]
    data = {"code": code, "name": "Phí kiểm thử", "nature": "MANDATORY"}
    admin.call("/fee-types", 400, "POST", {**data, "name": ""})
    admin.call("/fee-types", 400, "POST", {**data, "nature": "INVALID"})
    type_ = admin.call("/fee-types", 201, "POST", data)
    admin.call("/fee-types", 409, "POST", data)
    assert admin.call("/fee-types?code=" + code + "&active=true")["items"] == [type_]
    path = "/fee-types/" + type_["id"]
    voluntary = {"name": "Khoản góp kiểm thử", "nature": "VOLUNTARY", "active": True}
    assert admin.call(path, 200, "PATCH", voluntary)["nature"] == "VOLUNTARY"
    admin.call("/fee-types/0", 404, "PATCH", voluntary)
    mandatory = {"name": "Phí kiểm thử", "nature": "MANDATORY", "active": True}
    assert admin.call(path, 200, "PATCH", mandatory)["nature"] == "MANDATORY"
    cashier = login_cashier(base, admin)
    cashier.call("/fee-types", 403)
    cashier.call("/fee-types", 403, "POST", data)
    cashier.call(path, 403, "PATCH", voluntary)
    if db_history:
        check_finalized_history(admin, type_, mandatory)
    else:
        admin.call(path, 403, "DELETE")
        assert not admin.call(path, 200, "PATCH", {**mandatory, "active": False})["active"]
    assert admin.call("/fee-types?code=" + code + "&active=false")["total"] == 1
    print("Fees: classification, validation, duplicate, permissions and retirement passed")


def check_finalized_history(admin, type_, update):
    """Create a fixture only on the disposable MySQL instance."""
    id_ = int(type_["id"])
    code = "FIX-" + uuid.uuid4().hex[:18]

    def sql(statement):
        return subprocess.check_output([
            "mysql", "--no-defaults", "-h", "127.0.0.1", "-P", "33306", "-u", "bluemoon_app",
            "--batch", "--skip-column-names", "bluemoon_db", "-e", statement,
        ], text=True).strip()

    sql(f"""
        SET @actor = (SELECT MIN(id) FROM accounts WHERE role = 'ADMIN');
        SET @month = (SELECT DATE_ADD('2100-01-01', INTERVAL COUNT(*) MONTH) FROM billing_periods);
        INSERT INTO apartments (code, floor, area_m2) VALUES ('{code}', 1, 55);
        SET @apartment = LAST_INSERT_ID();
        INSERT INTO households (apartment_id, label, started_on) VALUES (@apartment, 'Demo', '2026-12-01');
        SET @household = LAST_INSERT_ID();
        INSERT INTO fee_rates (fee_type_id, effective_month, unit_price, created_by)
        VALUES ({id_}, @month, 1000, @actor);
        SET @fee_rate = LAST_INSERT_ID();
        INSERT INTO billing_periods (billing_month, status, due_on, finalized_at, finalized_by)
        VALUES (@month, 'FINALIZED', @month, CURRENT_TIMESTAMP, @actor);
        SET @period = LAST_INSERT_ID();
        INSERT INTO charges (period_id, apartment_id, household_id, fee_type_id, fee_rate_id,
            area_snapshot, rate_snapshot, fee_name_snapshot, amount)
        VALUES (@period, @apartment, @household, {id_}, @fee_rate, 55, 1000, 'Demo', 55000);
    """)
    path = "/fee-types/" + str(id_)
    admin.call(path, 403, "DELETE")
    admin.call(path, 409, "PATCH", {**update, "nature": "VOLUNTARY"})
    assert not admin.call(path, 200, "PATCH", {**update, "name": "Đã ngừng", "active": False})["active"]
    assert sql(f"""
        SELECT CONCAT(t.nature, ':', t.active, ':', bp.status, ':', c.amount)
        FROM charges c JOIN billing_periods bp ON bp.id = c.period_id
        JOIN fee_types t ON t.id = c.fee_type_id WHERE t.id = {id_}
    """) == "MANDATORY:0:FINALIZED:55000"
    print("Fees: finalized-period history preserved in MySQL")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", default="http://127.0.0.1:15173")
    parser.add_argument("--module", choices=["accounts", "apartments", "households", "fees", "all"], default="all")
    parser.add_argument("--db-history", action="store_true",
                        help="Seed a finalized fee only on the disposable MySQL instance at port 33306")
    args = parser.parse_args()
    admin = Client(args.base)
    admin.login(os.environ["SMOKE_ADMIN_LOGIN"], os.environ["SMOKE_ADMIN_PASSWORD"])
    if args.module in ("accounts", "all"):
        accounts(args.base, admin)
    if args.module in ("apartments", "all"):
        apartments(args.base, admin)
    if args.module in ("households", "all"):
        households(args.base, admin)
    if args.module in ("fees", "all"):
        fees(args.base, admin, args.db_history)


if __name__ == "__main__":
    main()
