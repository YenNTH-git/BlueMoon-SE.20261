"""P0.2 API regression. Run against disposable billing or migrated fixtures."""
import csv
import io
import os
import sys
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode
from uuid import uuid4

from sprint1_smoke import Client


def signed_in(base):
    admin = Client(base)
    admin.login(os.environ["SMOKE_ADMIN_LOGIN"], os.environ["SMOKE_ADMIN_PASSWORD"])
    return admin


def run(base):
    admin = signed_in(base)
    cashier = Client(base)
    login = 'p02_' + uuid4().hex[:12]
    password = uuid4().hex
    admin.call('/accounts', 201, 'POST', {'login': login, 'displayName': 'Thủ quỹ P0.2', 'initialPassword': password})
    cashier.login(login, password)
    today = datetime.now(timezone(timedelta(hours=7))).date()
    year = today.year + 2
    month, following = f'{year}-02', f'{year}-03'
    past = (today.replace(day=1) - timedelta(days=1)).strftime('%Y-%m')
    admin.call('/billing-periods', 409, 'POST', {'month': past})
    empty = admin.call('/billing-periods', 201, 'POST', {'month': f'{year}-01'})
    assert empty['chargeCount'] == 0
    admin.call(f"/billing-periods/{empty['id']}/finalize", 409, 'POST', {'revision': empty['revision'], 'acceptWarnings': True})

    apt_code, other_code, empty_code = 'DEMO-1203', 'DEMO-1303', 'DEMO-1204'
    apt = admin.call('/apartments', 201, 'POST', {'code': apt_code, 'areaM2': '82'})
    for code in (other_code, empty_code):
        admin.call('/apartments', 201, 'POST', {'code': code, 'areaM2': '75'})
    previous = admin.call('/residents', 201, 'POST', {
        'apartmentCode': apt_code, 'fullName': 'Chủ hộ cũ P0.2', 'householdLabel': 'Hộ cũ P0.2',
        'phone': '0000000001', 'role': 'HEAD', 'residencyType': 'PERMANENT',
    })
    stable = admin.call('/residents', 201, 'POST', {
        'apartmentCode': other_code, 'fullName': 'Chủ hộ hiện hành P0.2', 'householdLabel': 'Hộ hiện hành P0.2',
        'phone': '0000000002', 'role': 'HEAD', 'residencyType': 'PERMANENT',
    })

    def fee(name, price, formula='AREA', from_month=month, expect=201):
        return admin.call('/fee-types', expect, 'POST', {
            'name': name, 'description': 'Biểu phí mẫu P0.2', 'unit': 'm²' if formula == 'AREA' else 'căn',
            'calculationType': formula, 'unitPrice': price, 'effectiveMonth': from_month,
        })

    fee('Giá âm không hợp lệ', '-1', expect=400)
    fee('Giá lẻ không hợp lệ', '0.25', expect=400)
    management = fee('Phí quản lý chung cư', '7500')
    service = fee('Phí dịch vụ chung cư', '3500')
    fee('Phí cố định mẫu', '10000', 'FLAT')
    missing = fee('Phí chưa có giá hiệu lực', '100', 'FLAT', following)
    fixed_config = admin.call('/fee-types?' + urlencode({'search': 'Phí quản lý chung cư'}))
    assert [item['id'] for item in fixed_config['items']] == [management['id']]
    rate_path = f"/fee-types/{management['id']}/rates"
    admin.call(rate_path, 409, 'POST', {'effectiveMonth': month, 'unitPrice': '7750', 'reason': 'Trùng tháng'})
    admin.call(rate_path, 201, 'POST', {'effectiveMonth': following, 'unitPrice': '8000', 'reason': 'Tháng kế tiếp'})

    period = admin.call('/billing-periods', 201, 'POST', {'month': month})
    path = '/billing-periods/' + period['id']
    assert period['chargeCount'] == 6 and period['requiresConfirmation']
    issues = admin.call(path + '/issues')['items']
    assert any(row['code'] == 'RATE_NOT_EFFECTIVE' and row['feeName'] == missing['name'] for row in issues)
    assert any(row['code'] == 'VACANT' and row['apartmentCode'] == empty_code for row in issues)
    admin.call(path + '/finalize', 409, 'POST', {'revision': period['revision']})
    cashier.call(path + '/notices', 403)
    admin.call(path + '/notices/export', 409)
    notice_path = path + '/notices/' + previous['householdId']
    admin.call(notice_path, 409)
    initial = admin.call(notice_path + '?preview=true')
    assert initial['preview'] and (initial['total'], initial['paid'], initial['balance']) == ('912000', '0', '912000')
    expected = {'Phí quản lý chung cư': ('615000', '82'), 'Phí dịch vụ chung cư': ('287000', '82'),
                'Phí cố định mẫu': ('10000', '1')}
    for row in initial['items']:
        assert (row['amount'], str(float(row['quantity'])).removesuffix('.0')) == expected[row['feeName']]
    assert len(admin.call(path + '/notices')['items']) == 2
    assert admin.call(path + '/charges?apartmentCode=' + apt_code)['total'] == 3
    query = '/charges?' + urlencode({'apartmentCode': apt_code, 'month': month, 'feeTypeId': management['id']})
    Client(base).call(query, 401)
    due = cashier.call(query)['items'][0]
    assert due['paymentStatus'] == 'UNPAID'

    def pay(due_id, amount):
        return cashier.call('/charges/' + due_id + '/payments', 201, 'POST', {
            'amount': amount, 'payerName': previous['fullName'], 'method': 'CASH',
        }, extra_headers={'Idempotency-Key': str(uuid4())})

    payment = pay(due['id'], '200000')
    receipt_path = '/transactions/' + payment['id'] + '/receipt'
    receipt = cashier.call(receipt_path)
    assert cashier.call(query)['items'][0]['paymentStatus'] == 'PARTIAL'
    admin.call('/residents/' + previous['id'] + '/residency-events', 201, 'POST',
               {'type': 'DEPARTURE', 'startOn': today.isoformat()})
    current = admin.call('/residents', 201, 'POST', {
        'apartmentCode': apt_code, 'fullName': 'Chủ hộ mới P0.2', 'householdLabel': 'Hộ mới P0.2',
        'phone': '0000000003', 'role': 'HEAD', 'residencyType': 'PERMANENT',
    })
    late = fee('Phí thêm cùng kỳ', '5000', 'FLAT')
    updated = admin.call(path + '/regenerate', 200, 'POST', {'revision': period['revision']})
    assert updated['chargeCount'] == 7 and updated['requiresConfirmation']
    assert any(row['code'] == 'HOUSEHOLD_CHANGED' for row in admin.call(path + '/issues')['items'])
    admin.call(path + '/regenerate', 409, 'POST', {'revision': period['revision']})
    admin.call(path + '/finalize', 409, 'POST', {'revision': updated['revision']})
    admin.call(path + '/finalize', 200, 'POST', {'revision': updated['revision'], 'acceptWarnings': True})
    admin.call(path + '/regenerate', 409, 'POST', {'revision': updated['revision'] + 1})
    admin.call('/billing-periods', 409, 'POST', {'month': month})

    notice = admin.call(notice_path)
    assert not notice['preview'] and notice['generatedAt'] and notice['headName'] == previous['fullName']
    assert (notice['total'], notice['paid'], notice['balance']) == ('912000', '200000', '712000')
    assert cashier.call(query)['items'][0]['id'] == due['id']
    assert cashier.call('/charges?householdId=' + current['householdId'])['total'] == 0
    assert admin.call('/households/' + previous['householdId'])['balance'] == '712000'
    assert admin.call('/households/' + current['householdId'])['balance'] == '0'
    assert admin.call('/apartments/' + apt['id'])['balance'] == '712000'
    assert admin.call('/reports/fees?' + urlencode({'month': month, 'apartmentCode': apt_code}))['totals']['balance'] == '712000'
    assert admin.call('/dashboard?month=' + month)['fees']['balance'] == admin.call(path)['balance']
    with admin.session.open(admin.base + path + '/notices/export?apartmentCode=' + apt_code, timeout=10) as response:
        rows = list(csv.reader(io.StringIO(response.read().decode('utf-8-sig'))))
    assert len(rows) == 2 and rows[1][1:3] == [apt_code, previous['householdId']]
    assert rows[1][5:8] == ['912000', '200000', '712000']

    # Leave one partially paid notice for browser and manual acceptance.
    stable_query = '/charges?' + urlencode({'apartmentCode': other_code, 'month': month, 'feeTypeId': service['id']})
    pay(cashier.call(stable_query)['items'][0]['id'], '50000')
    pay(due['id'], '415000')
    assert cashier.call(query)['items'][0]['paymentStatus'] == 'PAID'
    assert cashier.call(receipt_path) == receipt

    future = admin.call('/billing-periods', 201, 'POST', {'month': following})
    assert future['chargeCount'] == 10
    future_query = '/charges?' + urlencode({'month': following, 'householdId': current['householdId'], 'feeTypeId': management['id']})
    assert cashier.call(future_query)['items'][0]['amount'] == '656000'
    assert cashier.call(query)['items'][0]['amount'] == '615000'
    assert admin.call('/charges?householdId=' + stable['householdId'])['total'] == 9
    admin.call(f"/fee-types/{late['id']}", 200, 'PATCH', {'name': late['name'], 'active': False})
    assert any(row['feeName'] == late['name'] for row in admin.call(path + '/charges?apartmentCode=' + other_code)['items'])
    print('P0.2 API passed: AREA/FLAT, rate validation and snapshots, safe periods, notices/CSV, partial/full and separated debt')
    print('Demo month:', month, 'partially paid notice apartment:', other_code)


def legacy(base):
    admin = signed_in(base)
    charge = admin.call('/charges?apartmentCode=LEGACY-1203&month=2026-12')['items'][0]
    assert (charge['amount'], charge['paid'], charge['balance']) == ('615000', '0', '615000')
    assert charge['paymentStatus'] == 'UNPAID'
    txn = admin.call('/transactions?search=LEGACY-TXN')['items'][0]
    assert txn['reversed']
    assert admin.call('/transactions/' + txn['id'])['charge']['balance'] == '615000'
    notice_id = admin.call('/billing-periods?month=2026-12')['items'][0]['id']
    notice = admin.call(f"/billing-periods/{notice_id}/notices/{charge['householdId']}")
    assert (notice['total'], notice['paid'], notice['balance']) == ('615000', '0', '615000')
    assert admin.call('/households/' + charge['householdId'])['balance'] == '615000'
    assert admin.call('/reports/fees?month=2026-12')['totals']['balance'] == '615000'
    print('P0.2 V9 upgrade passed: reversed payment preserved and excluded consistently in debt, notice, transaction and report')


if __name__ == '__main__':
    (legacy if '--legacy' in sys.argv[2:] else run)(sys.argv[1])
