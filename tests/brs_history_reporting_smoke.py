"""Check BRS history, receipts, dashboard, report scope and CSV over real HTTP."""

import csv
from datetime import datetime, timedelta, timezone
import io
import os
import re
import secrets
import string
import sys
from urllib.parse import urlencode
import uuid

from sprint1_smoke import Client


def read_csv(client, path):
    with client.session.open(client.base + path, timeout=10) as response:
        assert response.headers.get_content_type() == "text/csv"
        return list(csv.reader(io.StringIO(response.read().decode("utf-8-sig"))))


def run(base):
    admin = Client(base)
    admin.login(os.environ["SMOKE_ADMIN_LOGIN"], os.environ["SMOKE_ADMIN_PASSWORD"])
    cashier = Client(base)
    token = uuid.uuid4().hex[:8]
    login = "brs_history_" + token
    password = "Test-cashier-" + token
    admin.call("/accounts", 201, "POST", {"login": login, "displayName": "Thủ quỹ lịch sử " + token, "initialPassword": password})
    cashier.login(login, password)
    assert admin.call("/health")["database"] == "UP"
    cashier.call("/reports/fees", 403)
    cashier.call("/reports/export?kind=FEES", 403)

    today = datetime.now(timezone(timedelta(hours=7))).date()
    occupied_periods = {item["month"] for item in admin.call("/billing-periods?size=100")["items"]}
    month = next(f"{year}-09" for year in range(today.year + 8, today.year + 39) if f"{year}-09" not in occupied_periods)
    code = "".join(secrets.choice(string.ascii_uppercase) for _ in range(6)) + "-1203"
    apartment = admin.call("/apartments", 201, "POST", {"code": code, "areaM2": "82"})
    admin.call("/residents", 201, "POST", {
        "fullName": "Chủ hộ báo cáo", "apartmentCode": code, "phone": "0912345678", "role": "HEAD", "residencyType": "PERMANENT",
    })
    fee = admin.call("/fee-types", 201, "POST", {
        "name": "Phí báo cáo " + token, "description": "Ca thử BRS", "unit": "m²", "calculationType": "AREA",
        "unitPrice": "7500", "effectiveMonth": month,
    })
    admin.call("/billing-periods", 201, "POST", {"month": month})
    filter_ = urlencode({"month": month, "apartmentCode": code, "feeTypeId": fee["id"]})
    charges = admin.call("/charges?" + filter_)["items"]
    assert len(charges) == 1
    path = "/charges/" + charges[0]["id"] + "/payments"

    def pay(path, data):
        return cashier.call(path, 201, "POST", data, extra_headers={"Idempotency-Key": str(uuid.uuid4())})

    first = pay(path, {"payerName": "=Tên kiểm thử CSV", "amount": "200000", "method": "CASH"})
    second = pay(path, {"payerName": "Người nộp kiểm thử", "amount": "100000", "method": "TRANSFER", "note": "Tham chiếu thử"})
    campaign = admin.call("/campaigns", 201, "POST", {
        "title": "Quỹ báo cáo " + token, "purpose": "Kiểm thử", "target": "25000", "endOn": today.isoformat(),
    })
    gift = pay("/payments", {
        "campaignId": campaign["id"], "apartmentId": apartment["id"],
        "payerName": "Người góp kiểm thử", "amount": "50000", "method": "CASH",
    })

    detail = admin.call("/transactions/" + first["id"])
    assert detail["payment"]["id"] == first["id"]
    assert detail["charge"] == {"amount": "615000", "paid": "300000", "balance": "315000"}
    assert {item["id"] for item in detail["history"]["items"]} == {first["id"], second["id"]}
    gift_path = "/transactions/" + gift["id"]
    assert [item["id"] for item in admin.call(gift_path)["history"]["items"]] == [gift["id"]]
    admin.call(gift_path + "/receipt", 403)
    assert cashier.call(gift_path + "/receipt") == cashier.call(gift_path + "/receipt")
    assert admin.call(gift_path)["history"]["total"] == 1
    assert cashier.call("/transactions?" + urlencode({"search": first["receiptCode"], "method": "CASH", "kind": "FEE"}))["total"] == 1
    csv_rows = read_csv(admin, "/transactions/export?" + urlencode({"search": first["receiptCode"]}))
    assert len(csv_rows) == 3 and csv_rows[2][0] == first["shortCode"] and csv_rows[2][2].startswith("'=")
    assert csv_rows[2][5] == "200000"
    for payment, prefix in [(first, "PT"), (gift, "DG")]:
        code = payment["shortCode"]
        assert re.fullmatch(prefix + r"\d{4}-\d{4,}", code)
        assert payment["receiptCode"].startswith("BM-") and payment["operationId"]
        query = urlencode({"search": code.lower()})
        found = cashier.call("/transactions?" + query)["items"]
        assert [item["id"] for item in found] == [payment["id"]]
        assert cashier.call("/transactions/" + payment["id"] + "/receipt")["shortCode"] == code
        assert read_csv(admin, "/transactions/export?" + query)[2][0] == code
    assert {item["shortCode"] for item in cashier.call(path)["items"]} == {first["shortCode"], second["shortCode"]}
    assert cashier.call("/campaigns/" + campaign["id"] + "/payments")["items"][0]["shortCode"] == gift["shortCode"]

    totals = admin.call("/reports/fees?" + filter_)["totals"]
    assert totals == {"amount": "615000", "paid": "300000", "balance": "315000", "rate": "48.78"}
    fund = next(item for item in admin.call("/reports/campaigns") if item["id"] == campaign["id"])
    assert fund["received"] == "50000" and fund["transactions"] == 1 and fund["target"] == "25000"
    assert admin.call("/reports/residency")["residents"] >= 1
    assert read_csv(admin, "/reports/export?kind=FEES&" + filter_)[2][3:] == ["615000", "300000", "315000"]
    assert any(item[0] == campaign["title"] for item in read_csv(admin, "/reports/export?kind=CAMPAIGNS"))
    assert len(read_csv(admin, "/reports/export?kind=RESIDENCY")) == 3
    dashboard = admin.call("/dashboard?month=" + month)
    assert dashboard["month"] == month and int(dashboard["fees"]["paid"]) == 300000
    assert int(cashier.call("/dashboard")["contributionToday"]) >= 50000
    assert admin.call("/transactions/" + first["id"], 403, "PATCH", {"amount": "1"})
    print("T22/T27 (receipt API)/T28/T29: transaction scopes, immutable receipt, real reports, admin/cashier KPI and CSV verified.")


if __name__ == "__main__":
    run(sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:18127")
