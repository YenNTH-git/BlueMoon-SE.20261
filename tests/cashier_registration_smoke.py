"""Registration and approval on a disposable schema migrated to V21."""

import os
import secrets
import string
import sys
from uuid import uuid4

from sprint1_smoke import Client


def run(base):
    guest, admin, direct_cashier = (Client(base) for _ in range(3))
    admin.login(os.environ["SMOKE_ADMIN_LOGIN"], os.environ["SMOKE_ADMIN_PASSWORD"])
    tower = "DK" + "".join(secrets.choice(string.ascii_uppercase) for _ in range(5))
    admin.call("/apartments", 201, "POST", {"code": tower + "-101", "areaM2": "76"})

    registration = "/cashier-registration"
    queue = "/accounts/registration-requests"
    buildings = guest.call(registration + "/buildings")
    assert all(set(row) == {"id", "code", "name"} for row in buildings)
    building_id = next(row["id"] for row in buildings if row["code"] == tower)

    direct_login, direct_password = "direct_" + uuid4().hex[:10], uuid4().hex
    admin.call("/accounts", 201, "POST", {
        "login": direct_login, "initialPassword": direct_password, "displayName": "Thủ quỹ cấp trực tiếp",
    })
    assert direct_cashier.login(direct_login, direct_password)["role"] == "CASHIER"
    guest.call(queue, 401)
    direct_cashier.call(queue, 403)

    login, password = "register_" + uuid4().hex[:10], "QA " + uuid4().hex + " "
    input_data = {
        "fullName": "Ứng viên thủ quỹ mẫu", "login": login, "phone": "0000000001", "buildingId": building_id,
        "note": "Kiểm tra luồng đăng ký", "password": password, "confirmPassword": password,
    }
    guest.call(registration, 403, "POST", input_data, csrf=False)
    guest.call(registration, 400, "POST", {**input_data, "phone": None})
    guest.call(registration, 400, "POST", {**input_data, "confirmPassword": "does-not-match"})
    guest.call(registration, 400, "POST", {**input_data, "password": "ạ" * 25, "confirmPassword": "ạ" * 25})
    guest.call(registration, 400, "POST", {**input_data, "buildingId": "999999999"})
    guest.call(registration, 409, "POST", {**input_data, "login": direct_login})
    guest.call(registration, 204, "POST", input_data)
    guest.call(registration, 409, "POST", input_data)
    guest.login(login, password, expect=401)

    def find_request(login, state):
        data = admin.call(queue + f"?status={state}")
        return next(row for row in data["items"] if row["login"] == login)

    pending = find_request(login, "PENDING")
    assert pending["hasPassword"] and pending["phone"] == input_data["phone"]
    assert set(pending).isdisjoint({"password", "passwordHash", "pendingPasswordHash", "approvedPasswordHash"})
    path = f"{queue}/{pending['id']}/review"
    direct_cashier.call(path, 403, "POST", {"decision": "APPROVED"})
    admin.call(path, 204, "POST", {"decision": "APPROVED"})
    admin.call(path, 409, "POST", {"decision": "APPROVED"})
    assert not find_request(login, "APPROVED")["hasPassword"]
    approved = guest.login(login, password)
    assert approved["role"] == "CASHIER" and approved["contact"] == input_data["phone"]
    assert admin.call("/accounts?search=" + login)["total"] == 1
    replaced = uuid4().hex
    guest.call("/me/password", 204, "POST", {
        "currentPassword": password, "newPassword": replaced, "confirmPassword": replaced,
    })
    guest.login(login, password, expect=401)
    assert guest.login(login, replaced)["role"] == "CASHIER"
    guest.call("/auth/logout", 204, "POST")

    rejected_login = "reject_" + uuid4().hex[:10]
    guest.call(registration, 204, "POST", {
        **input_data, "login": rejected_login, "phone": None, "email": "applicant@example.test",
    })
    pending_rejection = find_request(rejected_login, "PENDING")
    path = f"{queue}/{pending_rejection['id']}/review"
    admin.call(path, 400, "POST", {"decision": "REJECTED", "reason": " "})
    admin.call(path, 204, "POST", {"decision": "REJECTED", "reason": "Chưa xác minh phân công."})
    rejected = find_request(rejected_login, "REJECTED")
    assert rejected["reason"] == "Chưa xác minh phân công." and not rejected["hasPassword"]
    guest.login(rejected_login, password, expect=401)
    print("Cashier registration passed: guest rules, admin review, own password, rejection, direct provisioning and access control.")


if __name__ == "__main__":
    run(sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:18226")
