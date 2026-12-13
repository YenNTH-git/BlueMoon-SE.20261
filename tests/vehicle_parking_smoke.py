"""US25 integration checks. Run only on a disposable MySQL schema with V18."""

import os
import secrets
import string
import sys
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from uuid import uuid4

from sprint1_smoke import Client


def run(base):
    admin, cashier = Client(base), Client(base)
    admin.login(os.environ["SMOKE_ADMIN_LOGIN"], os.environ["SMOKE_ADMIN_PASSWORD"])
    login, password = "parking_" + uuid4().hex[:10], uuid4().hex
    admin.call("/accounts", 201, "POST", {
        "login": login, "initialPassword": password, "displayName": "Thủ quỹ kiểm thử xe",
    })
    cashier.login(login, password)
    tower = "XE" + "".join(secrets.choice(string.ascii_uppercase) for _ in range(5))
    apartment, other, empty = (tower + suffix for suffix in ("-1101", "-1102", "-1103"))
    for code in (apartment, other, empty):
        admin.call("/apartments", 201, "POST", {"code": code, "areaM2": "82"})
    def create_head(code):
        return admin.call("/residents", 201, "POST", {
            "apartmentCode": code, "fullName": "Chủ hộ mẫu " + code,
            "householdLabel": "Hộ mẫu " + code, "phone": "0000000001",
            "role": "HEAD", "residencyType": "PERMANENT",
        })
    head = create_head(apartment)
    create_head(other)

    def register(plate, kind, code=apartment, expected=201, client=admin):
        return client.call("/household-vehicles", expected, "POST", {
            "apartmentCode": code, "vehicleType": kind, "plate": plate,
        })

    cashier.call("/household-vehicles", 403)
    register("30A-123.45", "CAR", expected=403, client=cashier)
    register("30A-123.45", "CAR", code=empty, expected=409)
    register("30@123.45", "CAR", expected=400)
    plate = "30A-" + uuid4().hex[:5].upper()
    assert register(plate, "CAR")["plate"] == plate.replace("-", "")
    register(plate.lower().replace("-", " "), "MOTORBIKE", code=other, expected=409)
    register("30A-" + uuid4().hex[:8].upper(), "CAR")
    for _ in range(3):
        register("29B1-" + uuid4().hex[:8].upper(), "MOTORBIKE")
    assert admin.call("/household-vehicles?apartmentCode=" + apartment)["total"] == 5

    today = datetime.now(timezone(timedelta(hours=7))).date()
    used = {row["month"][:4] for row in admin.call("/billing-periods?size=100")["items"]}
    year = next(year for year in range(today.year + 3, today.year + 100) if str(year) not in used)
    month = f"{year}-01"
    rates = {
        code: Decimal(admin.call("/fee-types?code=" + code)["items"][0]["unitPrice"])
        for code in ("PARKING-CAR", "PARKING-MOTORBIKE")
    }
    assert rates == {"PARKING-CAR": Decimal(1200000), "PARKING-MOTORBIKE": Decimal(70000)}

    def parking_lines(period):
        return {
            (row["apartmentCode"], row["feeName"]): (Decimal(row["quantity"]), Decimal(row["amount"]))
            for row in admin.call(f"/billing-periods/{period['id']}/charges?size=100")["items"]
            if row["apartmentCode"] in (apartment, other, empty)
            and row["feeName"] in ("Phí gửi ô tô", "Phí gửi xe máy")
        }

    period = admin.call("/billing-periods", 201, "POST", {"month": month})
    expected = {
        (apartment, "Phí gửi ô tô"): (2, 2400000),
        (apartment, "Phí gửi xe máy"): (3, 210000),
    }
    assert parking_lines(period) == expected
    admin.call(f"/billing-periods/{period['id']}/finalize", 200, "POST", {
        "revision": period["revision"], "acceptWarnings": True,
    })
    register("29B1-" + uuid4().hex[:8].upper(), "MOTORBIKE")
    assert parking_lines(period) == expected
    following = admin.call("/billing-periods", 201, "POST", {"month": f"{year}-02"})
    expected[(apartment, "Phí gửi xe máy")] = (4, 280000)
    assert parking_lines(following) == expected
    admin.call(f"/residents/{head['id']}/residency-events", 201, "POST", {
        "type": "DEPARTURE", "startOn": today.isoformat(),
    })
    assert create_head(apartment)["householdId"] != head["householdId"]
    after_move = admin.call("/billing-periods", 201, "POST", {"month": f"{year}-03"})
    assert parking_lines(after_move) == {}
    print("US25 passed: RBAC, normalized uniqueness, rates, quantities, snapshots and household changes.")


if __name__ == "__main__":
    run(sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:18218")
