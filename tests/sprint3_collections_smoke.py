"""Run after sprint2_billing_smoke.py against the same disposable backend."""
import os
import sys
import uuid
from concurrent.futures import ThreadPoolExecutor

from sprint1_smoke import Client, login_cashier


def run():
    base = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:18086"
    admin = Client(base)
    admin.login(os.environ["SMOKE_ADMIN_LOGIN"], os.environ["SMOKE_ADMIN_PASSWORD"])
    cashier = login_cashier(base, admin)
    second_cashier = login_cashier(base, admin)
    active = "/charges?apartmentCode=SPRINT2-TEST-01&month=2105-01"
    Client(base).call(active, 401)
    initial = admin.call(active)
    assert initial["total"] == 1 and initial["items"][0]["balance"] == "55501"
    assert initial["summary"] == {"amount": "55501", "paid": "0", "balance": "55501"}
    assert admin.call("/charges?month=2105-02")["total"] == 0
    assert admin.call(active + "&paymentStatus=UNPAID")["total"] == 1
    path = "/charges/" + initial["items"][0]["id"] + "/payments"

    Client(base).call(path, 401)
    assert cashier.call(path)["total"] == 0

    def pay(client, expected, amount, key=None):
        headers = {"Idempotency-Key": key or str(uuid.uuid4())}
        return client.call(path, expected, "POST", {"amount": amount}, extra_headers=headers)

    pay(admin, 403, "10000")
    pay(cashier, 400, "0")
    pay(cashier, 400, "1.5")
    pay(cashier, 409, "55502")
    key = str(uuid.uuid4())
    first = pay(cashier, 201, "10000", key)
    assert pay(cashier, 200, "10000", key) == first
    pay(cashier, 409, "10001", key)
    pay(second_cashier, 409, "10000", key)
    second = pay(cashier, 201, "10000")
    assert first["id"] != second["id"]
    result = admin.call(active + "&paymentStatus=PARTIAL")["items"][0]
    assert result["paid"] == "20000" and result["balance"] == "35501"

    def race(client):
        try:
            pay(client, 201, "30000")
            return True
        except AssertionError as error:
            if "got 409" not in str(error):
                raise
            return False

    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sum(pool.map(race, [cashier, second_cashier])) == 1
    assert cashier.call(active)["items"][0]["balance"] == "5501"
    pay(cashier, 201, "5501")
    final = admin.call(active + "&paymentStatus=PAID")["items"][0]
    assert final["paid"] == "55501" and final["balance"] == "0"
    assert admin.call(active + "&paymentStatus=PARTIAL")["total"] == 0
    history = admin.call(path + "?size=2")
    assert history["total"] == 4 and len(history["items"]) == 2
    assert [row["amount"] for row in history["items"]] == ["5501", "30000"]
    assert history["items"][0]["operator"] and history["items"][0]["receivedAt"] and not history["items"][0]["reversed"]
    cashier.call("/charges/0/payments", 404)
    next_period = next(row for row in admin.call("/billing-periods")["items"] if row["month"] == "2105-02")
    admin.call(f"/billing-periods/{next_period['id']}/finalize", 200, "POST", {"revision": next_period["revision"]})
    next_charge = admin.call("/charges?apartmentCode=SPRINT2-TEST-01&month=2105-02")["items"][0]
    other = cashier.call(f"/charges/{next_charge['id']}/payments", 201, "POST",
        {"amount": "10000"}, extra_headers={"Idempotency-Key": str(uuid.uuid4())})
    assert other["id"] != first["id"] and other["chargeId"] != first["chargeId"] and other["amount"] == first["amount"]
    print("Mandatory collections: filters, authorization, partial payments, idempotency, concurrent overrun protection and balance passed")


if __name__ == "__main__":
    run()
