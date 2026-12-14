"""Exercise BRS T10–T15 on a disposable instance with an administrator."""

from decimal import Decimal
from datetime import date
import os
import secrets
import string
import sys

from sprint1_smoke import Client, free_apartment_codes


def run(base):
    admin = Client(base)
    admin.login(os.environ["SMOKE_ADMIN_LOGIN"], os.environ["SMOKE_ADMIN_PASSWORD"])
    used = {row["month"] for row in admin.call("/billing-periods?size=100")["items"]}
    year = next(year for year in range(date.today().year + 100, date.today().year + 150)
        if not used.intersection({f"{year}-12", f"{year + 1}-01", f"{year + 1}-03", f"{year + 1}-06"}))
    dec_month, jan, feb, mar, apr, may, jun = (f"{year}-12", *(f"{year + 1}-{month:02}" for month in range(1, 7)))
    tower = "".join(secrets.choice(string.ascii_uppercase) for _ in range(7))
    occupied, vacant = free_apartment_codes(admin, 2)

    def add_resident(code):
        admin.call("/residents", 201, "POST", {
            "apartmentCode": code, "fullName": "Nhân khẩu kiểm thử kỳ thu",
            "phone": "0900000027", "role": "HEAD", "residencyType": "PERMANENT",
        })

    for code in (occupied, vacant):
        admin.call("/apartments", 201, "POST", {"code": code, "areaM2": "82"})
    add_resident(occupied)

    def fee(name, formula, version_month, price):
        return admin.call("/fee-types", 201, "POST", {
            "name": f"{name} {tower}", "description": "Kiểm thử BRS",
            "unit": "m²" if formula == "AREA" else "căn", "calculationType": formula,
            "unitPrice": price, "effectiveMonth": version_month,
        })

    area_fee = fee("Quản lý", "AREA", dec_month, "7500")
    flat_fee = fee("Vệ sinh", "FLAT", dec_month, "0")
    unknown_fee = fee("Chưa cấu hình", "UNCONFIGURED", dec_month, "1000")
    late_fee = fee("Chờ giá", "AREA", apr, "1000")
    fee_names = {entry["name"] for entry in (area_fee, flat_fee, unknown_fee, late_fee)}
    rate_path = f"/fee-types/{area_fee['id']}/rates"

    def add_rate(month, price, expected=201):
        return admin.call(rate_path, expected, "POST", {
            "effectiveMonth": month, "unitPrice": price, "reason": "Điều chỉnh kiểm thử",
        })

    def period(month):
        return admin.call("/billing-periods", 201, "POST", {"month": month})

    def period_charges(billing):
        rows = admin.call(f"/billing-periods/{billing['id']}/charges?size=100")["items"]
        return {
            (row["apartmentCode"], row["feeName"]): row for row in rows
            if row["apartmentCode"] in (occupied, vacant) and row["feeName"] in fee_names
        }

    december = period(dec_month)
    dec_path = f"/billing-periods/{december['id']}"
    dec_charges = period_charges(december)
    assert set(dec_charges) == {(occupied, area_fee["name"]), (occupied, flat_fee["name"])}
    assert dec_charges[(occupied, area_fee["name"])]["amount"] == "615000"
    assert Decimal(dec_charges[(occupied, area_fee["name"])]["quantity"]) == Decimal("82")
    assert dec_charges[(occupied, flat_fee["name"])]["amount"] == "0"
    assert Decimal(dec_charges[(occupied, flat_fee["name"])]["quantity"]) == Decimal("1")
    assert unknown_fee["name"] in december["warnings"] and late_fee["name"] in december["warnings"]
    print("T10/T14: excluded vacant apartment, skipped unconfigured/missing rates, allowed zero flat charge")

    add_rate(jan, "8500")
    assert add_rate(jan, "8600", 409)["code"] == "DUPLICATE_RATE"
    january = period(jan)
    assert period_charges(january)[(occupied, area_fee["name"])]["amount"] == "697000"
    assert period_charges(december)[(occupied, area_fee["name"])] == dec_charges[(occupied, area_fee["name"])]
    march = period(mar)
    assert add_rate(feb, "9000", 409)["code"] == "RATE_AFFECTS_EXISTING_CHARGE"
    add_rate(may, "9500")
    june = period(jun)
    add_rate(apr, "9200")
    assert period_charges(june)[(occupied, area_fee["name"])]["amount"] == "779000"
    assert all(row["unitPrice"] for row in admin.call(rate_path)["items"])
    print("T11/T12: selected monthly versions, preserved December snapshot, rejected duplicate/conflicting rates")

    add_resident(vacant)
    regenerated = admin.call(dec_path + "/regenerate", 200, "POST", {"revision": december["revision"]})
    after = period_charges(december)
    assert len(after) == 4
    assert all(after[key] == snapshot for key, snapshot in dec_charges.items())
    again = admin.call(dec_path + "/regenerate", 200, "POST", {"revision": regenerated["revision"]})
    assert period_charges(december) == after
    assert period_charges(march)[(occupied, area_fee["name"])]["amount"] == "697000"
    print("T13: generation added missing rows once and left all existing IDs and snapshots intact")

    admin.call(dec_path + "/finalize", 409, "POST", {"revision": again["revision"]})
    closed = admin.call(dec_path + "/finalize", 200, "POST", {
        "revision": again["revision"], "acceptWarnings": True,
    })
    reloaded = Client(base)
    reloaded.login(os.environ["SMOKE_ADMIN_LOGIN"], os.environ["SMOKE_ADMIN_PASSWORD"])
    assert reloaded.call(dec_path)["status"] == "FINALIZED"
    reloaded.call(dec_path + "/regenerate", 409, "POST", {"revision": closed["revision"]})
    reloaded.call(dec_path + "/reopen", 404, "POST")
    assert period_charges(december) == after
    print("T15: a fresh session saw final status, regeneration and reopening were unavailable")


if __name__ == "__main__":
    run(sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:18127")
