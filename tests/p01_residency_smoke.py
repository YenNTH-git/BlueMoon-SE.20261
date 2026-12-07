"""P0.1 flows. Run only on a disposable BlueMoon schema."""
import csv
import io
import os
import secrets
import string
import sys
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode
from uuid import uuid4

from sprint1_smoke import Client


def run(base):
    admin = Client(base)
    admin.login(os.environ["SMOKE_ADMIN_LOGIN"], os.environ["SMOKE_ADMIN_PASSWORD"])
    cashier = Client(base)
    login = "p01_" + secrets.token_hex(6)
    password = secrets.token_urlsafe(24)
    admin.call("/accounts", 201, "POST", {
        "login": login, "displayName": "Thủ quỹ P0.1", "initialPassword": password,
    })
    cashier.login(login, password)
    today = datetime.now(timezone(timedelta(hours=7))).date()

    def day(offset):
        return (today + timedelta(days=offset)).isoformat()

    tower = "".join(secrets.choice(string.ascii_uppercase) for _ in range(7))
    code = tower + "-1203"
    apt = admin.call("/apartments", 201, "POST", {"code": code, "areaM2": "82"})
    apt_path = "/apartments/" + apt["id"]
    admin.call("/apartments", 409, "POST", {"code": code, "areaM2": "82"})
    input_data = {"apartmentCode": code, "fullName": "Chủ hộ giai đoạn 1",
                  "householdLabel": "Hộ giai đoạn 1", "householdStartedOn": day(-20),
                  "phone": "0901112233", "role": "HEAD", "residencyType": "PERMANENT"}
    bad = admin.call("/residents", 400, "POST", {**input_data, "phone": ""})
    assert "phone" in bad["fieldErrors"]
    first = admin.call("/residents", 201, "POST", input_data)
    second = admin.call("/residents", 201, "POST", {**input_data, "role": "TENANT", "fullName": "Thành viên P0.1"})
    assert first["householdId"] == second["householdId"]
    first_path, second_path = ("/residents/" + r["id"] for r in (first, second))
    household_path = "/households/" + first["householdId"]
    cashier.call(household_path, 403)
    cashier.call(first_path, 403, "PATCH", {})
    updated = admin.call(first_path, 200, "PATCH", {
        "fullName": "Chủ hộ đã sửa P0.1", "phone": "0901112234", "residencyType": "PERMANENT",
    })
    assert updated["fullName"] == admin.call(first_path)["fullName"]
    renamed = admin.call(household_path, 200, "PATCH", {"label": "Hộ giai đoạn 1 đã sửa"})
    assert renamed["label"] == "Hộ giai đoạn 1 đã sửa"

    history = first_path + "/residency-events"
    cashier.call(history, 403)
    cashier.call(history, 403, "POST", {"type": "ARRIVAL", "startOn": day(-20)})
    assert admin.call(history)["currentStatus"] == "RECORDED"

    def event(path, kind, start, end=None, expect=201):
        return admin.call(path, expect, "POST", {"type": kind, "startOn": day(start), "endOn": day(end) if end is not None else None})

    event(history, "ARRIVAL", -21, expect=400)
    event(history, "ARRIVAL", 1, expect=400)
    assert event(history, "ARRIVAL", -19)["currentStatus"] == "ARRIVAL"
    event(history, "TEMP_STAY", -16, -17, expect=400)
    assert event(history, "TEMP_STAY", -16, -14)["currentStatus"] == "ARRIVAL"
    event(history, "TEMP_ABSENCE", -14, -10, expect=409)
    assert event(history, "TEMP_ABSENCE", -12, -11)["currentStatus"] == "ARRIVAL"
    assert event(history, "TEMP_ABSENCE", -2, 1)["currentStatus"] == "TEMP_ABSENCE"
    result = admin.call(history + "?size=2&page=1")
    assert result["total"] == 4 and len(result["items"]) == 2
    assert admin.call(first_path)["currentStatus"] == "TEMP_ABSENCE"
    assert admin.call("/reports/residency")["temporaryAbsence"] >= 1
    assert admin.call(apt_path)["residentCount"] == 2
    assert admin.call("/residents?" + urlencode({"search": first["code"], "currentStatus": "TEMP_ABSENCE"}))["total"] == 1
    assert admin.call("/residents?search=khong-co-nhan-khau-p01")["total"] == 0

    head = admin.call(household_path + "/head", 200, "PATCH", {"residentId": second["id"]})
    assert head["headResidentId"] == second["id"]
    assert admin.call(first_path)["role"] == "MEMBER" and admin.call(second_path)["role"] == "HEAD"
    second_history = second_path + "/residency-events"
    event(second_history, "ARRIVAL", -18)
    assert event(second_history, "DEPARTURE", -6)["currentStatus"] == "DEPARTURE"
    assert admin.call(apt_path)["status"] == "OCCUPIED" and admin.call(apt_path)["residentCount"] == 1
    assert admin.call(household_path)["headResidentId"] is None
    admin.call(household_path + "/head", 409, "PATCH", {"residentId": second["id"]})
    admin.call(household_path + "/head", 200, "PATCH", {"residentId": first["id"]})

    months = {row["month"] for row in admin.call("/billing-periods?size=100")["items"]}
    year = next(y for y in range(today.year + 210, today.year + 260)
                if not months.intersection({f"{y}-01", f"{y}-02", f"{y}-03"}))
    month = f"{year}-01"
    fee = admin.call("/fee-types", 201, "POST", {
        "name": "Phí P0.1 " + tower, "description": "Kiểm thử công nợ theo hộ",
        "unit": "m²", "calculationType": "AREA", "unitPrice": "7500", "effectiveMonth": month,
    })
    period = admin.call("/billing-periods", 201, "POST", {"month": month})
    prior = admin.call(f"/charges?apartmentCode={code}&month={month}&feeTypeId={fee['id']}")["items"][0]
    assert prior["headName"] == updated["fullName"]
    payment = cashier.call("/charges/" + prior["id"] + "/payments", 201, "POST",
        {"amount": "200000", "payerName": updated["fullName"], "method": "CASH"},
        extra_headers={"Idempotency-Key": str(uuid4())})
    receipt_path = "/transactions/" + payment["id"] + "/receipt"
    receipt = cashier.call(receipt_path)
    admin.call("/billing-periods/" + period["id"] + "/finalize", 200, "POST", {"revision": period["revision"]})

    event(second_history, "ARRIVAL", -5)
    event(second_history, "DEPARTURE", -4)
    event(history, "DEPARTURE", 0, expect=409)
    # The first resident is in an active bounded absence, so use a separate household to test last departure.
    sole_code = tower + "-1204"
    sole = admin.call("/apartments", 201, "POST", {"code": sole_code, "areaM2": "82"})
    occupant = admin.call("/residents", 201, "POST", {**input_data, "apartmentCode": sole_code})
    sole_path = "/apartments/" + sole["id"]
    sole_events = "/residents/" + occupant["id"] + "/residency-events"
    event(sole_events, "ARRIVAL", -18)
    vacant_period = admin.call("/billing-periods", 201, "POST", {"month": f"{year}-02"})
    old_due = admin.call(f"/charges?apartmentCode={sole_code}&month={year}-02&feeTypeId={fee['id']}")["items"][0]
    assert old_due["headName"] == occupant["fullName"]
    old_payment = cashier.call("/charges/" + old_due["id"] + "/payments", 201, "POST",
        {"amount": "200000", "payerName": occupant["fullName"], "method": "CASH"},
        extra_headers={"Idempotency-Key": str(uuid4())})
    old_receipt_path = "/transactions/" + old_payment["id"] + "/receipt"
    old_receipt = cashier.call(old_receipt_path)
    assert vacant_period["status"] == "DRAFT"
    event(sole_events, "DEPARTURE", 0)
    assert admin.call(sole_path)["status"] == "VACANT"
    assert admin.call("/households/" + occupant["householdId"])["endedOn"] == day(0)
    assert admin.call(sole_events)["total"] == 2
    assert admin.call(f"/residents?apartmentCode={sole_code}&scope=HISTORY")["total"] == 1
    admin.call("/residents/" + occupant["id"], 404, "DELETE")
    admin.call("/billing-periods", 201, "POST", {"month": f"{year}-03"})
    assert admin.call(f"/charges?apartmentCode={sole_code}&month={year}-03")["total"] == 0
    admin.call("/residents", 400, "POST", {**input_data, "apartmentCode": sole_code})
    new = admin.call("/residents", 201, "POST", {
        **input_data, "apartmentCode": sole_code, "fullName": "Chủ hộ giai đoạn 2",
        "householdLabel": "Hộ giai đoạn 2", "householdStartedOn": day(0),
    })
    assert new["householdId"] != occupant["householdId"]
    assert admin.call(sole_path)["headName"] == new["fullName"]
    surviving = admin.call("/charges/" + old_due["id"])
    assert surviving["headName"] == occupant["fullName"] and surviving["balance"] == "415000"
    assert cashier.call(old_receipt_path) == old_receipt and cashier.call(receipt_path) == receipt

    admin.call(household_path + "/head", 409, "PATCH", {"residentId": new["id"]})
    temp_code = tower + "-1205"
    admin.call("/apartments", 201, "POST", {"code": temp_code, "areaM2": "75"})
    temp = admin.call("/residents", 201, "POST", {
        **input_data, "apartmentCode": temp_code, "fullName": "Khách tạm trú kiểm thử", "residencyType": "TEMPORARY",
    })
    temp_history = "/residents/" + temp["id"] + "/residency-events"
    assert event(temp_history, "TEMP_STAY", -1, 2)["currentStatus"] == "TEMP_STAY"
    assert admin.call("/reports/residency")["temporaryStay"] >= 1

    admin.call("/residents/export", 400)
    export_path = "/residents/export?" + urlencode({"apartmentCode": sole_code})
    cashier.call(export_path, 403)
    with admin.session.open(admin.base + export_path, timeout=10) as response:
        rows = list(csv.reader(io.StringIO(response.read().decode("utf-8-sig"))))
    assert len(rows) == 3 and all(row[2] == sole_code for row in rows[1:])
    assert "0901112233" not in str(rows) and "DEPARTURE" in str(rows)
    print("P0.1 household/profile, validated timeline, permissions, reporting, exports, debt and receipt preservation passed")


def legacy(base):
    admin = Client(base)
    admin.login(os.environ["SMOKE_ADMIN_LOGIN"], os.environ["SMOKE_ADMIN_PASSWORD"])
    resident = admin.call("/residents?apartmentCode=LEGACY-1203")["items"][0]
    assert resident["currentStatus"] == "ARRIVAL" and resident["phone"] is None
    history = admin.call(f"/residents/{resident['id']}/residency-events")
    assert history["total"] == 2 and [row["type"] for row in history["items"]] == ["TEMP_ABSENCE", "ARRIVAL"]
    prior = admin.call("/charges?apartmentCode=LEGACY-1203&month=2026-12")["items"][0]
    assert (prior["amount"], prior["paid"], prior["balance"]) == ("615000", "200000", "415000")
    assert admin.call("/transactions?search=LEGACY-TXN")["total"] == 1
    assert admin.call("/transactions?search=LEGACY-GIFT-TXN")["total"] == 1
    print("P0.1 V5 upgrade: expired historical absence, two preserved events, debt and receipt IDs verified")


if __name__ == "__main__":
    (legacy if "--legacy" in sys.argv[2:] else run)(sys.argv[1])
