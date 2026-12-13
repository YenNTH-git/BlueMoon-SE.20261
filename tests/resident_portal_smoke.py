"""US27 role, household scope, approvals and integration on disposable MySQL."""

import os
import secrets
import string
import sys
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from uuid import uuid4

from sprint1_smoke import Client


def run(base):
    admin, cashier, first, second = (Client(base) for _ in range(4))
    admin.login(os.environ["SMOKE_ADMIN_LOGIN"], os.environ["SMOKE_ADMIN_PASSWORD"])
    portal = "/resident-portal"
    today = datetime.now(timezone(timedelta(hours=7))).date()
    prefix = "CN" + "".join(secrets.choice(string.ascii_uppercase) for _ in range(5))
    first_code, second_code, vacant_code = (prefix + f"-{n}" for n in (101, 102, 103))
    cashier_login, cashier_password = "cashier_" + uuid4().hex[:8], uuid4().hex
    admin.call("/accounts", 201, "POST", {
        "login": cashier_login, "initialPassword": cashier_password, "displayName": "Thủ quỹ kiểm thử",
    })
    cashier.login(cashier_login, cashier_password)
    for code in (first_code, second_code, vacant_code):
        admin.call("/apartments", 201, "POST", {"code": code, "areaM2": "73"})

    def add_head(code):
        return admin.call("/residents", 201, "POST", {
            "apartmentCode": code, "fullName": "Chủ hộ mẫu " + code, "phone": "0000000001",
            "role": "HEAD", "residencyType": "PERMANENT",
        })

    head = add_head(first_code)
    add_head(second_code)

    def provision(code, expected=204, client=admin):
        login, password = "owner_" + uuid4().hex[:10], uuid4().hex
        client.call(portal + "/admin/accounts", expected, "POST", {
            "apartmentCode": code,
            "account": {"login": login, "initialPassword": password, "displayName": "Chủ hộ " + code},
        })
        return login, password

    provision(vacant_code, 409)
    provision(vacant_code, 403, cashier)
    first_login, first_password = provision(first_code)
    first.login(first_login, first_password)
    second.login(*provision(second_code))
    provision(first_code, 409)
    assert first.call("/me")["role"] == "USER"
    assert all(row["role"] == "CASHIER" for row in admin.call("/accounts")["items"])
    for route in ("/apartments", "/residents", "/charges", "/transactions", "/accounts", portal + "/admin/members"):
        first.call(route, 403)
    assert first.call(portal + "/home?apartmentCode=" + second_code)["code"] == first_code

    member = {"fullName": "Thành viên mẫu " + first_code, "phone": "0000000002",
              "role": "MEMBER", "residencyType": "PERMANENT"}
    first.call(portal + "/members", 400, "POST", {**member, "role": "HEAD"})
    first.call(portal + "/members", 204, "POST", {**member, "apartmentCode": second_code})
    assert len(first.call(portal + "/home")["members"]) == 1
    pending = next(row for row in first.call(portal + "/members")["items"] if row["fullName"] == member["fullName"])
    assert pending["status"] == "PENDING" and pending["apartmentCode"] == first_code
    assert second.call(portal + "/members")["total"] == 0
    review = f"{portal}/admin/members/{pending['id']}/review"
    first.call(review, 403, "POST", {"decision": "APPROVED"})
    admin.call(review, 204, "POST", {"decision": "APPROVED"})
    admin.call(review, 409, "POST", {"decision": "APPROVED"})
    added = [row for row in first.call(portal + "/home")["members"] if row["fullName"] == member["fullName"]]
    assert len(added) == 1 and added[0]["verificationStatus"] == "VERIFIED"
    assert len(second.call(portal + "/home")["members"]) == 1

    for content, decision in (("Sửa chuông sảnh", "APPROVED"), ("Kiểm tra đèn", "REJECTED")):
        first.call(portal + "/feedback", 204, "POST", {"content": content})
        request = first.call(portal + "/feedback")["items"][0]
        assert request["status"] == "PENDING"
        path = f"{portal}/admin/feedback/{request['id']}/review"
        cashier.call(path, 403, "POST", {"decision": decision})
        admin.call(path, 204, "POST", {"decision": decision})
        admin.call(path, 409, "POST", {"decision": "APPROVED"})
        assert first.call(portal + "/feedback")["items"][0]["status"] == decision
    assert second.call(portal + "/feedback")["total"] == 0

    months = {row["month"] for row in admin.call("/billing-periods?size=100")["items"]}
    month = next(f"{year}-08" for year in range(today.year + 5, today.year + 50) if f"{year}-08" not in months)
    admin.call("/billing-periods", 201, "POST", {"month": month})
    created = [
        cashier.call("/charges/utilities", 201, "POST", {
            "apartmentCode": code, "month": month, "kind": "WATER", "amount": "230000",
        }) for code in (first_code, second_code)
    ]
    for charge in created:
        cashier.call(f"/charges/{charge['id']}/payments", 201, "POST", {
            "payerName": "Người đóng mẫu", "method": "CASH", "amount": "100000",
        }, extra_headers={"Idempotency-Key": str(uuid4())})
    charges = first.call(f"{portal}/charges?month={month}&householdId={created[1]['householdId']}")
    assert charges["items"] and all(row["apartmentCode"] == first_code for row in charges["items"])
    assert Decimal(first.call(f"{portal}/charges/{created[0]['id']}")["balance"]) == 130000
    first.call(f"{portal}/charges/{created[1]['id']}", 404)
    for client, charge in zip((first, second), created):
        assert [row["chargeId"] for row in client.call(portal + "/transactions")["items"]] == [charge["id"]]

    campaign = {"title": "Quỹ kiểm thử US27 " + prefix, "purpose": "Kiểm thử",
                "target": "1000000", "endOn": (today + timedelta(days=3)).isoformat()}
    open_fund = admin.call("/campaigns", 201, "POST", campaign)
    closed_fund = admin.call("/campaigns", 201, "POST", {**campaign, "title": "Quỹ đã đóng " + prefix})
    admin.call(f"/campaigns/{closed_fund['id']}/close", 204, "POST")
    visible = {row["id"]: row for row in first.call(portal + "/campaigns")["items"]}
    assert open_fund["id"] in visible and closed_fund["id"] not in visible
    assert Decimal(visible[open_fund["id"]]["received"]) == 0

    account_id = first.call("/me")["accountId"]
    path = f"{portal}/admin/accounts/{account_id}"
    admin.call(path, 204, "PATCH", {"locked": True})
    first.call(portal + "/home", 401)
    admin.call(path, 204, "PATCH", {"locked": False})
    first.login(first_login, first_password)
    new_password = uuid4().hex
    first.call("/me/password", 204, "POST", {
        "currentPassword": first_password, "newPassword": new_password, "confirmPassword": new_password,
    })
    first.login(first_login, new_password)
    admin.call(f"/residents/{head['id']}/residency-events", 201, "POST", {
        "type": "DEPARTURE", "startOn": today.isoformat(),
    })
    first.call(portal + "/home", 403)
    first.call(portal + "/transactions", 403)
    print("US27 passed: role, isolated account and debt, verified members, review, transactions, open funds, lock and password.")


if __name__ == "__main__":
    run(sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:18224")
