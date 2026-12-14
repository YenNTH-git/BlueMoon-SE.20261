"""BRS receipts and campaigns on a dedicated MySQL-backed test instance."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import os
import secrets
import subprocess
import uuid

from sprint1_smoke import Client, free_apartment_codes


def create_cashier(admin, base, suffix):
    login = "brs_" + uuid.uuid4().hex
    password = secrets.token_urlsafe(24)
    account = admin.call("/accounts", 201, "POST", {
        "login": login, "displayName": "Thủ quỹ BRS " + suffix, "initialPassword": password,
    })
    client = Client(base)
    client.login(login, password)
    return client, account, login, password


def operation():
    return {"Idempotency-Key": str(uuid.uuid4())}


def collected(client, path, query, expect, headers=None, **fields):
    return client.call(path, expect, "POST", {**query, **fields}, extra_headers=headers or operation())


def available_month(admin, today):
    used = set()
    for page in range(100):
        response = admin.call(f"/billing-periods?size=100&page={page}")
        used.update(row["month"] for row in response["items"])
        if (page + 1) * response["size"] >= response["total"]:
            break
    return next(f"{today.year + offset}-07" for offset in range(40, 80) if f"{today.year + offset}-07" not in used)


def fees(admin, cashier, alternate, base, today, suite):
    code, = free_apartment_codes(admin)
    apartment = admin.call("/apartments", 201, "POST", {"code": code, "areaM2": "82"})
    resident = admin.call("/residents", 201, "POST", {
        "apartmentCode": apartment["code"], "fullName": "Chủ hộ kiểm thử", "phone": "0901234321",
        "role": "HEAD", "residencyType": "PERMANENT",
    })
    month = available_month(admin, today)
    fee = admin.call("/fee-types", 201, "POST", {
        "name": "Phí quản lý kiểm thử " + suite, "description": "Cố định snapshot diện tích khi lập khoản",
        "unit": "m²", "calculationType": "AREA", "unitPrice": "7500", "effectiveMonth": month,
    })
    period = admin.call("/billing-periods", 201, "POST", {"month": month})
    query = f"/charges?apartmentCode={apartment['code']}&month={month}&feeTypeId={fee['id']}"
    Client(base).call(query, 401)
    listed = admin.call(query)
    assert listed == cashier.call(query)
    assert listed["total"] == 1
    charge = listed["items"][0]
    assert charge["headName"] == resident["fullName"]
    assert (charge["amount"], charge["quantity"], charge["unitPrice"]) == ("615000", "82", "7500")
    assert admin.call("/charges/" + charge["id"]) == charge
    path = "/charges/" + charge["id"] + "/payments"
    body = {"amount": "200000", "payerName": resident["fullName"], "method": "CASH", "note": "Mẫu thu 1"}
    collected(admin, path, body, 403)
    cashier.call(path, 400, "POST", {"amount": "200000"}, extra_headers=operation())
    for amount in ("0", "-1", "1.25"):
        collected(cashier, path, body, 400, amount=amount)
    collected(cashier, path, body, 409, amount="615001")
    assert cashier.call(path)["total"] == 0
    key = operation()
    payment = collected(cashier, path, body, 201, headers=key)
    assert collected(cashier, path, body, 200, headers=key) == payment
    collected(cashier, path, body, 409, headers=key, method="TRANSFER")
    collected(alternate, path, body, 409, headers=key)
    assert cashier.call(query)["summary"]["balance"] == "415000"
    period_path = "/billing-periods/" + period["id"]
    admin.call(period_path + "/finalize", 200, "POST", {
        "revision": period["revision"], "acceptWarnings": period["requiresConfirmation"],
    })
    apartment_path = "/apartments/" + apartment["id"]
    debt = admin.call(apartment_path)["balance"]
    admin.call("/residents/" + resident["id"], 204, "DELETE")
    vacant = admin.call(apartment_path, 200, "PATCH", {"status": "VACANT"})
    assert vacant["status"] == "VACANT" and vacant["balance"] == debt

    def race(client):
        try:
            collected(client, path, body, 201, amount="300000", method="TRANSFER")
            return True
        except AssertionError as error:
            if "got 409" not in str(error):
                raise
            return False

    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sum(pool.map(race, [cashier, alternate])) == 1
    assert admin.call(query)["summary"]["balance"] == "115000"
    collected(cashier, path, body, 201, amount="115000", method="TRANSFER")
    assert admin.call(query)["items"][0]["paymentStatus"] == "PAID"
    collected(cashier, path, body, 409, amount="1")
    history = admin.call(path)["items"]
    assert [row["amount"] for row in history] == ["115000", "300000", "200000"]
    assert len({row["receiptCode"] for row in history}) == 3
    assert admin.call("/transactions/" + payment["id"])["history"]["total"] == 3
    print("T02, T16, T17 API, T18–T22: fee reads, validation, open/closed/empty collection, race, idempotence and history")
    return apartment, query, payment


def expire_fixture(args, campaign_id, suite):
    if not args.mysql:
        print("T26 skipped. Provide --mysql and isolated test DB options to simulate crossing end date.")
        return False
    if not args.db_name or not args.db_port or not args.db_user:
        raise ValueError("T26 requires --db-name, --db-port and --db-user on the dedicated test schema.")
    sql = ("UPDATE campaigns SET start_on='2000-01-01',end_on='2000-01-02' WHERE id="
           + str(int(campaign_id)) + f" AND title LIKE '%{suite}'; SELECT ROW_COUNT();")
    result = subprocess.check_output([args.mysql, "--no-defaults", "--host=127.0.0.1", "--protocol=TCP",
                                      f"--port={args.db_port}", f"--user={args.db_user}", "--batch",
                                      "--skip-column-names", args.db_name, "-e", sql], text=True)
    assert result.strip() == "1", "The disposable expiration fixture was not updated."
    return True


def contributions(args, admin, cashier, apartment, fee_query, today, suite):
    data = {"title": "Quỹ kiểm thử " + suite, "purpose": "Kiểm thử góp nhiều lần",
            "target": "10000000", "endOn": today.isoformat()}
    admin.call("/campaigns", 400, "POST", {**data, "endOn": None})
    fund = admin.call("/campaigns", 201, "POST", data)
    before = admin.call(fee_query)["summary"]
    payment = {"campaignId": fund["id"], "apartmentId": apartment["id"], "payerName": "Người góp mẫu",
               "amount": "8400000", "method": "CASH"}
    collected(admin, "/payments", payment, 403)
    first_key = operation()
    first = collected(cashier, "/payments", payment, 201, headers=first_key)
    assert collected(cashier, "/payments", payment, 200, headers=first_key) == first
    second = collected(cashier, "/payments", payment, 201, amount="2000000", method="TRANSFER")
    code, = free_apartment_codes(admin)
    other = admin.call("/apartments", 201, "POST", {"code": code, "areaM2": "45"})
    collected(cashier, "/payments", payment, 201, apartmentId=other["id"], amount="1")
    fund_path = "/campaigns/" + fund["id"]
    view = admin.call(fund_path)
    assert (view["received"], view["remaining"], view["status"]) == ("10400001", "0", "OPEN")
    assert float(view["percent"]) == 104
    assert admin.call(fee_query)["summary"] == before
    transaction = "/transactions/" + second["id"]
    assert cashier.call(transaction)["history"]["total"] == 2
    before_print = cashier.call(fund_path + "/payments")["total"]
    receipt = cashier.call(transaction + "/receipt")
    assert receipt["amount"] == "2000000" and receipt["receiptCode"] == second["receiptCode"]
    assert cashier.call(transaction + "/receipt") == receipt
    admin.call(transaction + "/receipt", 403)
    assert cashier.call(fund_path + "/payments")["total"] == before_print == 3

    under = admin.call("/campaigns", 201, "POST", {**data, "title": "Quỹ đóng sớm " + suite})
    admin.call(f"/campaigns/{under['id']}/close", 204, "POST")
    assert admin.call("/campaigns/" + under["id"])["status"] == "CLOSED"
    collected(cashier, "/payments", payment, 409, campaignId=under["id"])
    admin.call(f"/campaigns/{under['id']}/reopen", 404, "POST")

    expired = admin.call("/campaigns", 201, "POST", {**data, "title": "Quỹ hết hạn " + suite})
    if expire_fixture(args, expired["id"], suite):
        collected(cashier, "/payments", payment, 409, campaignId=expired["id"])
        reread = admin.call("/campaigns/" + expired["id"])
        assert reread["status"] == "CLOSED" and reread["closedAt"]
        print("T26: direct receipt attempt closed expired fund, then persisted CLOSED and rejected payment")
    print("T23–T25, T27 API, T28: expiry fields, over-goal totals, closure, receipt reads and same-house histories")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", default="http://127.0.0.1:18127")
    parser.add_argument("--mysql")
    parser.add_argument("--db-name")
    parser.add_argument("--db-port", type=int)
    parser.add_argument("--db-user")
    args = parser.parse_args()
    admin = Client(args.base)
    admin.login(os.environ["SMOKE_ADMIN_LOGIN"], os.environ["SMOKE_ADMIN_PASSWORD"])
    cashier, account, login, password = create_cashier(admin, args.base, "Một")
    alternate, _, _, _ = create_cashier(admin, args.base, "Hai")
    today = datetime.now(timezone(timedelta(hours=7))).date()
    suite = "Z" + "".join(secrets.choice("ABCDEFGHIJKLMNOPQRSTUVWXYZ") for _ in range(6))
    apartment, fee_query, payment = fees(admin, cashier, alternate, args.base, today, suite)
    contributions(args, admin, cashier, apartment, fee_query, today, suite)
    admin.call("/accounts/" + account["id"], 204, "DELETE")
    cashier.call("/charges", 401)
    cashier.login(login, password, 401)
    receipt = alternate.call(f"/transactions/{payment['id']}/receipt")
    assert receipt["collector"] == account["displayName"] and receipt["payerName"] == "Chủ hộ kiểm thử"
    print("T08 receipt snapshot, T34: deleted cashier cannot sign in but former collector and payer are preserved")


if __name__ == "__main__":
    main()
