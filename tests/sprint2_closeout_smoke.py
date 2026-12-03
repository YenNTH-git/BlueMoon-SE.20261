"""Verify voluntary receipts, allocation isolation and audit on an integrated disposable instance."""
import os
import sys
import uuid
from datetime import datetime, timedelta, timezone

from sprint1_smoke import Client, login_cashier


def run():
    base = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:15185"
    admin = Client(base)
    admin.login(os.environ["SMOKE_ADMIN_LOGIN"], os.environ["SMOKE_ADMIN_PASSWORD"])
    cashier = login_cashier(base, admin)
    period = next(row for row in admin.call("/billing-periods")["items"] if row["status"] == "FINALIZED")
    path = f"/billing-periods/{period['id']}/charges"
    before = admin.call(path)
    charge = before["items"][0]
    assert charge["paid"] == "0" and charge["balance"] == charge["amount"]
    today = datetime.now(timezone(timedelta(hours=7))).date().isoformat()
    apartment = admin.call("/apartments", 201, "POST", {
        "code": "CLOSEOUT-" + uuid.uuid4().hex[:8], "floor": 1, "areaM2": "45", "active": True,
        "household": {"label": "Hộ góp thử", "startedOn": today},
    })
    code = apartment["code"]
    lookup = "/contribution-household?apartmentCode=" + code
    assert cashier.call(lookup) == {"id": apartment["household"]["id"], "apartmentCode": code}
    admin.call(lookup, 403)
    cashier.call("/contribution-household?apartmentCode=UNMATCHED", 404)
    fee = admin.call("/fee-types", 201, "POST", {
        "code": "GIFT-" + uuid.uuid4().hex[:8], "name": "Quỹ kiểm thử", "nature": "VOLUNTARY",
    })
    campaign = admin.call("/campaigns", 201, "POST", {
        "feeTypeId": fee["id"], "title": "Đợt góp kiểm thử", "startOn": today,
    })
    data = {"campaignId": campaign["id"], "householdId": apartment["household"]["id"], "amount": "123000"}
    operation = {"Idempotency-Key": str(uuid.uuid4())}
    admin.call("/payments", 403, "POST", data, extra_headers=operation)
    cashier.call("/payments", 400, "POST", data)
    cashier.call("/payments", 400, "POST", {**data, "amount": "0"}, extra_headers=operation)
    cashier.call("/payments", 400, "POST", {**data, "amount": "1.25"}, extra_headers=operation)
    cashier.call("/payments", 404, "POST", {**data, "householdId": "999999999"}, extra_headers=operation)
    saved = cashier.call("/payments", 201, "POST", data, extra_headers=operation)
    assert all(saved[k] == data[k] for k in ("campaignId", "householdId", "amount"))
    assert cashier.call("/payments", 200, "POST", data, extra_headers=operation) == saved
    cashier.call("/payments", 409, "POST", {**data, "amount": "123001"}, extra_headers=operation)
    login_cashier(base, admin).call("/payments", 409, "POST", data, extra_headers=operation)
    admin.call(f"/campaigns/{campaign['id']}/close", 204, "POST")
    assert cashier.call("/payments", 200, "POST", data, extra_headers=operation) == saved
    cashier.call("/payments", 409, "POST", data, extra_headers={"Idempotency-Key": str(uuid.uuid4())})
    assert admin.call(path) == before
    for client in (admin, cashier):
        client.call("/audit-events/1", 403, "PATCH", {"action": "INVALID"})
        client.call("/audit-events/1", 403, "DELETE")
    print("US12: voluntary receipt, replay isolation and mandatory balances passed; TS04 audit writes denied")
    print("Recorded test receipt: " + saved["receiptCode"])


if __name__ == "__main__":
    run()
