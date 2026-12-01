"""Exercise pricing, period snapshots, permissions and notices on a disposable BlueMoon instance."""
import os
import sys

from sprint1_smoke import Client, login_cashier


def run():
    base = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:18082"
    admin = Client(base)
    admin.login(os.environ["SMOKE_ADMIN_LOGIN"], os.environ["SMOKE_ADMIN_PASSWORD"])
    cashier = login_cashier(base, admin)
    apartment = admin.call("/apartments", 201, "POST", {
        "code": "SPRINT2-TEST-01", "floor": 1, "areaM2": "55.50", "active": True,
        "household": {"label": "Hộ kiểm thử", "startedOn": "2105-01-01"},
    })
    admin.call("/apartments", 201, "POST", {
        "code": "SPRINT2-TEST-EMPTY", "floor": 1, "areaM2": "55.50", "active": True,
    })
    fee = admin.call("/fee-types", 201, "POST", {
        "code": "SPRINT2-TEST-SVC", "name": "Phí dịch vụ kiểm thử", "nature": "MANDATORY",
    })
    voluntary = admin.call("/fee-types", 201, "POST", {
        "code": "SPRINT2-TEST-GIFT", "name": "Đóng góp kiểm thử", "nature": "VOLUNTARY",
    })
    rates = "/fee-types/" + fee["id"] + "/rates"
    period_input = {"month": "2105-01", "dueOn": "2105-01-25"}
    cashier.call(rates, 403, "POST", {"effectiveMonth": "2105-01", "unitPrice": "1000"})
    cashier.call("/billing-periods", 403)
    Client(base).call("/billing-periods", 401)
    assert admin.call("/billing-periods", 409, "POST", period_input)["code"] == "MISSING_RATE"
    assert admin.call("/billing-periods")["total"] == 0
    admin.call(rates, 400, "POST", {"effectiveMonth": "2105-01", "unitPrice": "0"})
    admin.call("/fee-types/" + voluntary["id"] + "/rates", 400, "POST", {
        "effectiveMonth": "2105-01", "unitPrice": "1000",
    })
    rate = admin.call(rates, 201, "POST", {"effectiveMonth": "2105-01", "unitPrice": "1000.01"})
    assert rate["createdBy"]
    admin.call(rates, 409, "POST", {"effectiveMonth": "2105-01", "unitPrice": "2000"})
    assert admin.call(rates)["total"] == 1
    draft = admin.call("/billing-periods", 201, "POST", period_input)
    assert draft["status"] == "DRAFT" and draft["total"] == "55501"
    path = "/billing-periods/" + draft["id"]
    assert admin.call(path + "/charges")["total"] == 1
    notice_path = path + "/notices/" + apartment["household"]["id"]
    admin.call(notice_path, 409)
    revised = admin.call(path + "/regenerate", 200, "POST", {"revision": draft["revision"]})
    admin.call(path + "/finalize", 409, "POST", {"revision": draft["revision"]})
    assert admin.call(path + "/finalize", 200, "POST", {"revision": revised["revision"]})["status"] == "FINALIZED"
    admin.call(path + "/regenerate", 409, "POST", {"revision": revised["revision"] + 1})
    admin.call("/billing-periods", 409, "POST", period_input)
    notice = admin.call(notice_path)
    assert notice["total"] == "55501" and notice["items"][0]["unitPrice"] == "1000.0100"

    admin.call(rates, 201, "POST", {"effectiveMonth": "2105-02", "unitPrice": "2000"})
    second = admin.call("/billing-periods", 201, "POST", {"month": "2105-02", "dueOn": "2105-02-25"})
    assert second["total"] == "111000"
    assert admin.call(notice_path)["total"] == "55501"
    print("Pricing and periods: access, validation, rollback, rounding, stale revision, notices and immutable snapshots passed")


if __name__ == "__main__":
    run()
