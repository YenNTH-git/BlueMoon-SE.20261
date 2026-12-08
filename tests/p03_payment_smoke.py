"""Payment operation concurrency, recovery and transactional rollback on a disposable database."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import os
import secrets
import string
import subprocess
import threading
from uuid import uuid4

from sprint1_smoke import Client


def run(args):
    base = args.base
    admin = Client(base)
    admin.login(os.environ['SMOKE_ADMIN_LOGIN'], os.environ['SMOKE_ADMIN_PASSWORD'])

    def cashier():
        login = 'p03_' + secrets.token_hex(6)
        password = secrets.token_urlsafe(24)
        account = admin.call('/accounts', 201, 'POST', {
            'login': login, 'displayName': 'Thủ quỹ kiểm thử P0.3', 'initialPassword': password,
        })
        client = Client(base)
        session = client.login(login, password)
        assert session['accountId'] == account['id']
        return client, account

    alice, alice_account = cashier()
    bob, bob_account = cashier()
    suffix = ''.join(secrets.choice(string.ascii_uppercase) for _ in range(7))
    today = datetime.now(timezone(timedelta(hours=7))).date()
    used_months = {row['month'] for row in admin.call('/billing-periods?size=100')['items']}
    year = next(year for year in range(today.year + 3, today.year + 30) if f'{year}-10' not in used_months)
    month = f'{year}-10'
    apartments = []
    for unit in (1201, 1202, 1203):
        code = f'{suffix}-{unit}'
        apartments.append(admin.call('/apartments', 201, 'POST', {'code': code, 'areaM2': '80'}))
        admin.call('/residents', 201, 'POST', {
            'apartmentCode': code, 'fullName': 'Chủ hộ giả lập', 'householdLabel': f'Hộ giả lập {unit}',
            'phone': '0000000001', 'role': 'HEAD', 'residencyType': 'PERMANENT',
        })
    fee = admin.call('/fee-types', 201, 'POST', {
        'name': 'Phí kiểm thử toàn vẹn ' + suffix, 'description': 'Dữ liệu giả lập',
        'unit': 'căn', 'calculationType': 'FLAT', 'unitPrice': '100000', 'effectiveMonth': month,
    })
    period = admin.call('/billing-periods', 201, 'POST', {'month': month})
    period_path = '/billing-periods/' + period['id']
    admin.call(period_path + '/finalize', 200, 'POST', {
        'revision': period['revision'], 'acceptWarnings': period['requiresConfirmation'],
    })
    charges = []
    for apt in apartments:
        charges.append(alice.call(f"/charges?apartmentCode={apt['code']}&month={month}&feeTypeId={fee['id']}")['items'][0])
    a, b, c = charges
    campaign = admin.call('/campaigns', 201, 'POST', {
        'title': 'Quỹ kiểm thử phục hồi', 'purpose': 'Dữ liệu giả lập', 'target': '200000',
        'endOn': (today + timedelta(days=5)).isoformat(),
    })

    def endpoint(charge):
        return f"/charges/{charge['id']}/payments"

    payer = {'payerName': 'Người nộp giả lập', 'method': 'CASH', 'note': 'Dữ liệu kiểm thử'}

    def record(client, path, amount, key, expected=201, extra=None, headers=None):
        return client.call(path, expected, 'POST', {**payer, 'amount': amount, **(extra or {})},
                           extra_headers={'Idempotency-Key': key, **(headers or {})})

    def race(*tasks):
        gate = threading.Barrier(len(tasks))
        def ready(task):
            gate.wait(timeout=5)
            return task()
        with ThreadPoolExecutor(max_workers=len(tasks)) as pool:
            futures = [pool.submit(ready, task) for task in tasks]
            return [future.result() for future in futures]

    def either(client, path, amount, key, alternate, extra=None):
        try:
            return 201, record(client, path, amount, key, extra=extra)
        except AssertionError as problem:
            if not str(problem).endswith('got ' + str(alternate)):
                raise
            if alternate == 200:
                return 200, record(client, path, amount, key, 200, extra=extra)
            return alternate, None

    def summary():
        return admin.call(period_path)['paid'], admin.call('/dashboard?month=' + month)['fees']['paid'], (
            admin.call('/reports/fees?month=' + month)['totals']['paid'])

    assert summary() == ('0', '0', '0')
    invalid = ('0', '-1', '1.23', '1e3', '1,000', '1000000000000000000')
    for amount in invalid:
        key = str(uuid4())
        record(alice, endpoint(a), amount, key, 400)
        alice.call('/payments/operations/' + key, 404)

    key = str(uuid4())
    lookup = '/payments/operations/' + key
    alice.call(lookup, 404)
    admin.call(lookup, 403)
    Client(base).call(lookup, 401)
    record(alice, endpoint(a), '25000', key, 401, headers={'X-Payment-Account': bob_account['id']})
    same = race(lambda: either(alice, endpoint(a), '25000', key, 200),
                lambda: either(alice, endpoint(a), '25000', key, 200))
    assert sorted(status for status, _ in same) == [200, 201] and same[0][1] == same[1][1]
    payment = same[0][1]
    for _ in range(3):
        assert record(alice, endpoint(a), '25000', key, 200) == payment
    record(alice, endpoint(a), '26000', key, 409)
    record(alice, endpoint(b), '25000', key, 409)
    assert alice.call(lookup) == {'status': 'COMMITTED', 'id': payment['id'],
                                  'receiptCode': payment['receiptCode'], 'shortCode': payment['shortCode'],
                                  'amount': '25000', 'reversed': False}
    bob.call(lookup, 404)
    bob.call(lookup + '/close', 404, 'POST')
    assert alice.call(lookup + '/close', 200, 'POST')['id'] == payment['id']
    assert alice.call(endpoint(a))['total'] == 1 and summary() == ('25000', '25000', '25000')

    record(alice, endpoint(a), '25000', str(uuid4()))
    assert alice.call(endpoint(a))['total'] == 2 and summary() == ('50000', '50000', '50000')
    contenders = race(lambda: either(alice, endpoint(a), '40000', str(uuid4()), 409),
                      lambda: either(bob, endpoint(a), '40000', str(uuid4()), 409))
    assert sorted(status for status, _ in contenders) == [201, 409]
    record(bob, endpoint(a), '10000', str(uuid4()))
    record(bob, endpoint(a), '1', str(uuid4()), 409)
    assert admin.call('/charges/' + a['id'])['paymentStatus'] == 'PAID'
    assert summary() == ('100000', '100000', '100000')

    closed_key = str(uuid4())
    closed_path = '/payments/operations/' + closed_key
    assert alice.call(closed_path + '/close', 200, 'POST')['status'] == 'CLOSED'
    assert alice.call(closed_path)['status'] == 'CLOSED'
    record(alice, endpoint(b), '1', closed_key, 409)
    race_key = str(uuid4())
    race_path = '/payments/operations/' + race_key
    submission, resolution = race(lambda: either(alice, endpoint(b), '10000', race_key, 409),
        lambda: alice.call(race_path + '/close', 200, 'POST'))
    assert (submission[0], resolution['status']) in [(201, 'COMMITTED'), (409, 'CLOSED')]
    assert alice.call(race_path) == resolution

    gift = {'campaignId': campaign['id'], 'apartmentId': apartments[0]['id']}
    gift_key = str(uuid4())
    gifts = race(lambda: either(alice, '/payments', '12000', gift_key, 200, gift),
                 lambda: either(alice, '/payments', '12000', gift_key, 200, gift))
    assert sorted(status for status, _ in gifts) == [200, 201] and gifts[0][1] == gifts[1][1]
    assert alice.call('/payments/operations/' + gift_key)['id'] == gifts[0][1]['id']
    record(alice, '/payments', '12001', gift_key, 409, gift)
    record(alice, '/payments', '25000', key, 409, gift)
    record(alice, '/payments', '12000', str(uuid4()), extra=gift)
    assert admin.call(f"/campaigns/{campaign['id']}/payments")['total'] == 2

    if args.mysql:
        assert args.db_name.startswith('p03_'), 'Use a disposable P0.3 schema'
        db = [args.mysql, '--no-defaults', '--protocol=TCP', '--host=127.0.0.1',
              '--port=' + str(args.db_port), '--user=' + args.db_user, '--batch', '--skip-column-names', args.db_name]
        def sql(query):
            return subprocess.check_output([*db, '-e', query], text=True).strip()
        # Force failure after payment INSERT, inside the same transaction, on an isolated schema.
        trigger = 'p03_fail_payment_audit'
        sql(f"""CREATE TRIGGER {trigger} BEFORE INSERT ON audit_events FOR EACH ROW
             SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='P03 rollback fixture'""")
        fault_key = str(uuid4())
        before = summary()
        try:
            record(bob, endpoint(c), '10000', fault_key, 503)
            assert sql(f"SELECT COUNT(*) FROM payments WHERE operation_id='{fault_key}'") == '0'
            assert sql(f"SELECT COUNT(*) FROM payment_operations WHERE operation_id='{fault_key}'") == '0'
            assert summary() == before
        finally:
            sql(f'DROP TRIGGER {trigger}')
        result = record(bob, endpoint(c), '10000', fault_key)
        assert sql(f"SELECT COUNT(*) FROM audit_events WHERE action='RECORD_PAYMENT' AND resource_id={int(result['id'])}") == '1'

    receipt_route = '/transactions/' + payment['id'] + '/receipt'
    receipt = bob.call(receipt_route)
    admin.call('/accounts/' + alice_account['id'], 204, 'DELETE')
    alice.call(lookup, 401)
    assert bob.call(receipt_route) == receipt
    bob.call('/transactions/' + payment['id'], 403, 'PATCH', {})
    bob.call('/transactions/' + payment['id'], 403, 'DELETE')
    print('P0.3 API passed: repeated/concurrent keys, protected lookup, close race, exact money, debt, snapshot, audit rollback')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--base', required=True)
    parser.add_argument('--mysql')
    parser.add_argument('--db-name')
    parser.add_argument('--db-port', type=int, default=33319)
    parser.add_argument('--db-user', default='p03')
    run(parser.parse_args())
