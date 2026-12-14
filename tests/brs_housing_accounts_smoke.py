"""BRS APT, RES, and ACC API checks against a disposable BlueMoon instance."""

import argparse
import os
import secrets
from urllib.parse import urlencode

from sprint1_smoke import Client, free_apartment_codes


def run(base, admin_login, admin_password):
    admin = Client(base)
    admin.login(admin_login, admin_password)
    suffix = secrets.token_hex(6)
    login = "brs.cashier." + suffix
    password = "Cashier1"
    updated = "Cashier2"
    reset = "Cashier3"
    account = {"login": login, "displayName": "Thủ quỹ BRS", "initialPassword": password}
    admin.call("/accounts", 400, "POST", {**account, "role": "ADMIN"})
    cashier_id = admin.call("/accounts", 201, "POST", account)["id"]
    admin.call("/accounts", 409, "POST", account)
    cashier_path = "/accounts/" + cashier_id
    results = admin.call("/accounts?" + urlencode({"search": login, "status": "ACTIVE"}))
    assert results["total"] == 1 and results["items"][0]["role"] == "CASHIER"
    cashier = Client(base)
    assert cashier.login(login, password)["authorities"] == ["ROLE_CASHIER"]
    cashier.call("/accounts", 403)
    cashier.call("/fee-types", 403)
    cashier.call("/residents", 403)

    # T01, T03–T09: both roles share current residents; only ADMIN can update them.
    code, = free_apartment_codes(admin, floor=30)
    supplied_code = code.lower()
    apartment = admin.call("/apartments", 201, "POST", {"code": supplied_code, "areaM2": "82"})
    path = "/apartments/" + apartment["id"]
    assert apartment["status"] == "VACANT" and apartment["floor"] == 30 and apartment["tower"] == "A"
    assert apartment["residentCount"] == 0 and code in admin.call("/apartments/options")
    cashier.call("/apartments/options", 403)
    cashier.call(path, 403, "PATCH", {"status": "VACANT"})
    admin.call(path, 409, "PATCH", {"status": "OCCUPIED"})
    admin.call("/apartments", 409, "POST", {"code": code, "areaM2": "82"})
    admin.call("/apartments", 400, "POST", {"code": "Y-1403", "areaM2": "19.99"})
    for invalid_code in ("B-1403", "A-3101", "A-001", "A-100"):
        admin.call("/apartments", 400, "POST", {"code": invalid_code, "areaM2": "82"})

    input_data = {
        "apartmentCode": code, "fullName": "Chủ hộ thử nghiệm " + suffix, "phone": "0912345678",
        "role": "HEAD", "residencyType": "PERMANENT",
    }
    head = admin.call("/residents", 201, "POST", input_data)
    assert head["code"].startswith("NK-") and head["verificationStatus"] == "PENDING"
    admin.call("/residents", 409, "POST", {**input_data, "fullName": "Chủ hộ trùng"})
    member = admin.call("/residents", 201, "POST", {
        **input_data, "fullName": "Người thuê thử nghiệm", "role": "TENANT", "residencyType": "TEMPORARY",
    })
    for search in (code, input_data["fullName"]):
        query = "/apartments?" + urlencode({"search": search, "status": "OCCUPIED"})
        records = cashier.call(query)["items"]
        assert any(row["code"] == code and row["residentCount"] == 2 for row in records)
    detail = admin.call(path)
    assert detail == cashier.call(path)
    assert detail["headName"] == input_data["fullName"] and detail["residents"] == [head, member]
    admin.call(path, 409, "PATCH", {"status": "VACANT"})
    verify_path = "/residents/" + head["id"]
    cashier.call(verify_path + "/verify", 403, "POST")
    assert admin.call(verify_path + "/verify", 200, "POST")["verificationStatus"] == "VERIFIED"
    reloaded = Client(base)
    reloaded.login(login, password)
    assert reloaded.call(path)["residents"][0]["verificationStatus"] == "VERIFIED"
    admin.call(verify_path, 204, "DELETE")
    after_delete = cashier.call(path)
    assert after_delete["headName"] is None and after_delete["residents"] == [member]
    assert after_delete["balance"] == detail["balance"]
    admin.call(path, 409, "PATCH", {"status": "VACANT"})
    admin.call("/residents/" + member["id"], 204, "DELETE")
    # P0.1 reconciles occupancy when the last incorrect profile is removed.
    empty = admin.call(path)
    assert empty["status"] == "VACANT" and empty["residentCount"] == 0
    assert admin.call(path, 200, "PATCH", {"status": "VACANT"})["residentCount"] == 0
    assert cashier.call(path)["status"] == "VACANT"
    assert admin.call("/residents?" + urlencode({"apartmentCode": code}))["total"] == 0
    print("Housing: shared details, occupied/vacant checks, verification, one head, and soft delete passed.")

    # T30–T35 and auth persistence: passwords and status invalidate old sessions.
    credentials = {"currentPassword": password, "newPassword": updated, "confirmPassword": updated}
    cashier.call("/me/password", 400, "POST", {**credentials, "currentPassword": "wrong"})
    cashier.call("/me/password", 400, "POST", {**credentials, "confirmPassword": "mismatch"})
    cashier.call("/me/password", 400, "POST", {**credentials, "newPassword": password, "confirmPassword": password})
    cashier.call("/me/password", 204, "POST", credentials)
    cashier.call("/me", 401)
    reloaded.call("/me", 401)
    cashier.login(login, password, 401)
    cashier.login(login, updated)
    admin.call(cashier_path, 200, "PATCH", {"status": "LOCKED"})
    cashier.call("/me", 401)
    cashier.login(login, updated, 401)
    admin.call(cashier_path, 200, "PATCH", {"status": "ACTIVE"})
    cashier.login(login, updated)
    admin.call(cashier_path, 200, "PATCH", {"status": "LOCKED"})
    admin.call(cashier_path + "/password", 400, "POST", {"newPassword": reset, "confirmPassword": "different"})
    admin.call(cashier_path + "/password", 204, "POST", {"newPassword": reset, "confirmPassword": reset})
    cashier.login(login, reset, 401)
    admin.call(cashier_path, 200, "PATCH", {"status": "ACTIVE"})
    cashier.login(login, updated, 401)
    cashier.login(login, reset)
    cashier.call("/auth/logout", 204, "POST")
    cashier.call("/me", 401)
    admin.call(cashier_path, 204, "DELETE")
    cashier.login(login, reset, 401)
    admin.call(cashier_path, 409, "PATCH", {"status": "ACTIVE"})
    assert admin.call("/accounts?" + urlencode({"search": login, "status": "DELETED"}))["total"] == 1
    print("Accounts: role restrictions, session revocation, password workflows, and soft delete passed.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", default="http://127.0.0.1:18127")
    args = parser.parse_args()
    run(args.base, os.environ["SMOKE_ADMIN_LOGIN"], os.environ["SMOKE_ADMIN_PASSWORD"])
