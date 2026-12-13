"""US26 extension. Run against a disposable MySQL schema migrated to V19."""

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
    login, password = "utility_" + uuid4().hex[:10], uuid4().hex
    admin.call("/accounts", 201, "POST", {
        "login": login, "initialPassword": password, "displayName": "Thủ quỹ kiểm thử thu hộ",
    })
    cashier.login(login, password)

    tower = "TH" + "".join(secrets.choice(string.ascii_uppercase) for _ in range(5))
    occupied, vacant = tower + "-101", tower + "-102"
    for code in (occupied, vacant):
        admin.call("/apartments", 201, "POST", {"code": code, "areaM2": "74"})
    admin.call("/residents", 201, "POST", {
        "apartmentCode": occupied, "fullName": "Chủ hộ mẫu", "householdLabel": "Hộ thu hộ mẫu",
        "phone": "0000000001", "role": "HEAD", "residencyType": "PERMANENT",
    })
    year = datetime.now(timezone(timedelta(hours=7))).year + 12
    months = {row["month"] for row in admin.call("/billing-periods?size=100")["items"]}
    month = next(f"{candidate}-06" for candidate in range(year, year + 100) if f"{candidate}-06" not in months)
    labels = {"ELECTRICITY": "Tiền điện", "WATER": "Tiền nước", "INTERNET": "Tiền internet"}

    def create(kind="ELECTRICITY", code=occupied, amount="230000", expected=201, client=cashier):
        return client.call("/charges/utilities", expected, "POST", {
            "apartmentCode": code, "month": month, "kind": kind, "amount": amount,
        })

    create(expected=404)
    period = admin.call("/billing-periods", 201, "POST", {"month": month})
    path = f"/billing-periods/{period['id']}"
    listing = f"/charges?apartmentCode={occupied}&month={month}"
    assert {row["feeName"] for row in cashier.call(listing)["items"]}.isdisjoint(labels.values())
    assert {row.get("feeName") for row in admin.call(path + "/issues")["items"]}.isdisjoint(labels.values())
    create(expected=403, client=admin)
    create(code=vacant, expected=409)
    create(amount="0", expected=400)
    create(amount="1.5", expected=400)
    create(amount="1000000000000", expected=400)

    charges = {kind: create(kind) for kind in labels}
    for kind, charge in charges.items():
        assert charge["feeName"] == labels[kind]
        assert charge["paymentStatus"] == "UNPAID"
        assert Decimal(charge["balance"]) == 230000
    create(expected=409)
    admin.call(path + "/finalize", 409, "POST", {
        "revision": period["revision"], "acceptWarnings": True,
    })
    current = admin.call(path)
    regenerated = admin.call(path + "/regenerate", 200, "POST", {"revision": current["revision"]})
    listed_ids = {row["id"] for row in cashier.call(listing)["items"]}
    assert {charge["id"] for charge in charges.values()} <= listed_ids
    admin.call(path + "/finalize", 200, "POST", {
        "revision": regenerated["revision"], "acceptWarnings": True,
    })
    create(expected=409)

    charge_path = "/charges/" + charges["ELECTRICITY"]["id"]
    payment = cashier.call(charge_path + "/payments", 201, "POST", {
        "payerName": "Người nộp mẫu", "method": "CASH", "amount": "230000",
    }, extra_headers={"Idempotency-Key": str(uuid4())})
    assert cashier.call(charge_path)["paymentStatus"] == "PAID"
    assert Decimal(admin.call(charge_path)["balance"]) == 0
    assert cashier.call(f"/transactions/{payment['id']}/receipt")["receiptCode"] == payment["receiptCode"]
    print("US26 passed: cashier-only creation, validation, no automatic utilities, draft revision, preserved snapshots, payment and receipt.")


if __name__ == "__main__":
    run(sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:18221")
