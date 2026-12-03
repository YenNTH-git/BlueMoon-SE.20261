"""Verify Sprint 2 campaigns and residency using a disposable MySQL-backed instance."""
import os
import sys
import uuid
from datetime import datetime, timedelta, timezone

from sprint1_smoke import Client, login_cashier


def run():
    base = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:18083"
    admin = Client(base)
    admin.login(os.environ["SMOKE_ADMIN_LOGIN"], os.environ["SMOKE_ADMIN_PASSWORD"])
    cashier = login_cashier(base, admin)
    key = uuid.uuid4().hex[:8]
    fee_id = admin.call("/fee-types", 201, "POST", {
        "code": "S2-CAMP-" + key, "name": "Đóng góp mẫu", "nature": "VOLUNTARY",
    })["id"]
    wrong_id = admin.call("/fee-types", 201, "POST", {
        "code": "S2-MAND-" + key, "name": "Phí bắt buộc mẫu", "nature": "MANDATORY",
    })["id"]
    data = {"feeTypeId": fee_id, "title": "Đợt góp mẫu", "startOn": "2105-01-01", "endOn": "2105-03-01"}
    Client(base).call("/campaigns", 401)
    cashier.call("/campaigns", 403, "POST", data)
    admin.call("/campaigns", 400, "POST", {**data, "feeTypeId": wrong_id})
    admin.call("/campaigns", 400, "POST", {**data, "endOn": "2104-12-31"})
    admin.call("/campaigns", 400, "POST", {**data, "title": ""})
    campaign = admin.call("/campaigns", 201, "POST", data)
    assert campaign["status"] == "OPEN" and campaign["feeTypeId"] == fee_id
    assert cashier.call("/campaigns")["items"][0]["id"] == campaign["id"]
    close = "/campaigns/" + campaign["id"] + "/close"
    cashier.call(close, 403, "POST")
    admin.call(close, 204, "POST")
    admin.call(close, 204, "POST")
    assert admin.call("/campaigns")["items"][0]["status"] == "CLOSED"
    assert admin.call("/campaigns", 404, "POST", {**data, "feeTypeId": "999999999"})
    admin.call("/fee-types/" + fee_id, 200, "PATCH", {"name": "Góp mẫu", "nature": "VOLUNTARY", "active": False})
    admin.call("/campaigns", 400, "POST", data)
    print("Campaigns: create, filters by fee eligibility, invalid dates, role and idempotent close passed")

    today = datetime.now(timezone(timedelta(hours=7))).date()
    day = lambda offset: (today + timedelta(days=offset)).isoformat()
    household = admin.call("/apartments", 201, "POST", {
        "code": "S2-RES-" + key, "floor": 1, "areaM2": "48", "active": True,
        "household": {"label": "Hộ kiểm thử cư trú", "startedOn": day(-20)},
    })["household"]
    resident = admin.call("/households/" + household["id"] + "/residents", 201, "POST", {"fullName": "Nhân khẩu kiểm thử"})
    path = "/residents/" + resident["id"] + "/residency-events"
    assert admin.call(path)["currentStatus"] == "RECORDED"
    admin.call("/residents/0/residency-events", 404)
    cashier.call(path, 403)
    cashier.call(path, 403, "POST", {"type": "ARRIVAL", "startOn": day(-5)})
    assert admin.call(path, 201, "POST", {"type": "ARRIVAL", "startOn": day(-5)})["currentStatus"] == "ARRIVAL"
    assert admin.call(path, 201, "POST", {
        "type": "TEMP_ABSENCE", "startOn": day(-3), "endOn": day(-2),
    })["currentStatus"] == "ARRIVAL"
    admin.call(path, 400, "POST", {"type": "TEMP_STAY", "startOn": day(0), "endOn": day(-1)})
    admin.call(path, 409, "POST", {"type": "DEPARTURE", "startOn": day(-3)})
    assert admin.call(path, 201, "POST", {
        "type": "TEMP_STAY", "startOn": day(0), "endOn": day(2),
    })["currentStatus"] == "TEMP_STAY"
    history = admin.call(path)
    assert history["currentStatus"] == "TEMP_STAY" and history["total"] == 3
    assert [event["type"] for event in history["items"]] == ["TEMP_STAY", "TEMP_ABSENCE", "ARRIVAL"]
    print("Residency: events, current status, expired temporary event, bad dates, overlap and role passed")


if __name__ == "__main__":
    run()
