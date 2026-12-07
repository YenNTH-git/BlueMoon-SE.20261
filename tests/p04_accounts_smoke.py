"""Account lifecycle, profile permissions and payment proof against a disposable schema."""
import argparse
from datetime import datetime, timedelta, timezone
import os
import secrets
import string
import subprocess
from uuid import uuid4

from sprint1_smoke import Client


def run(args):
    base = args.base
    admin = Client(base)
    original = admin.login(os.environ['SMOKE_ADMIN_LOGIN'], os.environ['SMOKE_ADMIN_PASSWORD'])
    admin_id = original['accountId']
    assert original['role'] == 'ADMIN' and original['status'] == 'ACTIVE'

    def cashier_account():
        login = 'p04_' + secrets.token_hex(6)
        password = secrets.token_urlsafe(24)
        request = {'login': login, 'displayName': 'Thủ quỹ thử P0.4', 'initialPassword': password}
        admin.call('/accounts', 400, 'POST', {**request, 'role': 'ADMIN'})
        account = admin.call('/accounts', 201, 'POST', request)
        admin.call('/accounts', 409, 'POST', request)
        assert account['createdBy'] == admin_id and account['status'] == 'ACTIVE'
        return account, password

    account, old_password = cashier_account()
    viewer, viewer_password = cashier_account()
    path = '/accounts/' + account['id']
    client = Client(base)
    client.login(account['login'], old_password)
    viewer_session = Client(base)
    viewer_session.login(viewer['login'], viewer_password)

    assert admin.call(path)['id'] == account['id']
    assert admin.call('/accounts?status=ACTIVE&size=1')['total'] >= 2
    assert admin.call('/accounts?search=' + account['login'])['total'] == 1
    admin.call('/accounts/' + admin_id, 403)
    admin.call('/accounts/' + admin_id, 403, 'PATCH', {'displayName': 'Không được sửa'})
    admin.call(path, 400, 'PATCH', {'role': 'ADMIN', 'status': 'ACTIVE'})
    admin.call(path, 400, 'PATCH', {'contact': 'owner@example.invalid'})
    names = admin.call(path, 200, 'PATCH', {'displayName': 'Thủ quỹ đã đổi tên'})
    assert names['displayName'] == client.call('/me')['displayName']

    client.call('/accounts', 403)
    client.call(path, 403)
    client.call('/accounts/' + viewer['id'], 403, 'PATCH', {'displayName': 'Không được sửa'})
    client.call('/me/' + viewer['id'], 403, 'PATCH', {'displayName': 'Không được sửa'})
    client.call('/me', 403, 'PATCH', {'displayName': 'Thiếu CSRF'}, csrf=False)
    Client(base).call('/me', 401)
    for added in ({'role': 'ADMIN'}, {'status': 'LOCKED'}, {'id': viewer['id']}, {'accountId': viewer['id']},
                  {'authorities': ['ROLE_ADMIN']}, {'login': viewer['login']}):
        client.call('/me', 400, 'PATCH', {'displayName': 'Tên không được lưu', **added})
    assert client.call('/me')['displayName'] == names['displayName']
    for invalid in ('khong-phai-lien-he', 'bad@@example.invalid', 'name@nodot', '12', 12345678):
        client.call('/me', 400, 'PATCH', {'contact': invalid})
    client.call('/me', 400, 'PATCH', {'displayName': '   '})
    client.call('/me', 400, 'PATCH', {'displayName': None})
    client.call('/me', 400, 'PATCH', {'displayName': 123})
    client.call('/me', 400, 'PATCH', {})
    profile = client.call('/me', 200, 'PATCH', {'displayName': 'Thủ quỹ tự sửa', 'contact': 'cashier@example.invalid'})
    assert (profile['displayName'], profile['contact'], profile['role'], profile['status']) == (
        'Thủ quỹ tự sửa', 'cashier@example.invalid', 'CASHIER', 'ACTIVE')
    second = Client(base)
    second.login(account['login'], old_password)
    assert second.call('/me') == profile
    assert client.call('/me', 200, 'PATCH', {'contact': '+84 000 000 000'})['displayName'] == profile['displayName']
    assert client.call('/me', 200, 'PATCH', {'contact': None})['contact'] is None
    assert viewer_session.call('/me')['contact'] is None
    changed_admin = admin.call('/me', 200, 'PATCH', {'contact': 'admin@example.invalid'})
    assert changed_admin['accountId'] == admin_id and changed_admin['contact'] == 'admin@example.invalid'

    month = f'{datetime.now(timezone(timedelta(hours=7))).year + 12}-08'
    while admin.call('/billing-periods?month=' + month)['total']:
        month = f'{int(month[:4]) + 1}-08'
    apt = ''.join(secrets.choice(string.ascii_uppercase) for _ in range(7)) + '-1203'
    admin.call('/apartments', 201, 'POST', {'code': apt, 'areaM2': '80'})
    admin.call('/residents', 201, 'POST', {'apartmentCode': apt, 'fullName': 'Cư dân thử P0.4',
        'phone': '0000000001', 'role': 'HEAD', 'residencyType': 'PERMANENT'})
    fee = admin.call('/fee-types', 201, 'POST', {'name': 'Phí thử hồ sơ ' + apt, 'description': 'Kiểm thử',
        'unit': 'căn', 'calculationType': 'FLAT', 'unitPrice': '100000', 'effectiveMonth': month})
    rates = '/fee-types/' + fee['id'] + '/rates'
    rate = {'effectiveMonth': month[:4] + '-09', 'unitPrice': '110000', 'reason': 'Kiểm thử phân quyền'}
    client.call(rates, 403, 'POST', rate)
    assert admin.call(rates, 201, 'POST', rate)['createdBy'] == admin_id
    admin.call('/billing-periods', 201, 'POST', {'month': month})
    charge = client.call(f"/charges?apartmentCode={apt}&month={month}&feeTypeId={fee['id']}")['items'][0]
    key = str(uuid4())
    payment = client.call('/charges/' + charge['id'] + '/payments', 201, 'POST',
        {'amount': '25000', 'payerName': 'Người nộp thử P0.4', 'method': 'CASH'}, extra_headers={'Idempotency-Key': key})
    look = '/payments/operations/' + key
    receipt_path = '/transactions/' + payment['id'] + '/receipt'
    receipt = viewer_session.call(receipt_path)
    assert receipt['collector'] == profile['displayName']

    new_password = secrets.token_urlsafe(24)
    values = {'currentPassword': old_password, 'newPassword': new_password, 'confirmPassword': new_password}
    client.call('/me/password', 400, 'POST', {**values, 'currentPassword': 'wrong'})
    client.call('/me/password', 400, 'POST', {**values, 'confirmPassword': 'not-a-match'})
    excessive = 'ế' * 30
    client.call('/me/password', 400, 'POST', {**values, 'newPassword': excessive, 'confirmPassword': excessive})
    client.call('/me/password', 204, 'POST', values)
    client.call(look, 401)
    second.call('/me', 401)
    client.login(account['login'], old_password, 401)
    assert client.login(account['login'], new_password)['accountId'] == account['id']
    assert client.call(look)['id'] == payment['id']
    viewer_session.call(look, 404)

    admin.call(path, 200, 'PATCH', {'status': 'LOCKED'})
    client.call('/me', 401)
    client.login(account['login'], new_password, 401)
    admin.call(path, 200, 'PATCH', {'status': 'ACTIVE'})
    client.login(account['login'], new_password)
    reset = secrets.token_urlsafe(24)
    admin.call(path + '/password', 400, 'POST', {'newPassword': reset, 'confirmPassword': 'not-a-match'})
    admin.call(path + '/password', 204, 'POST', {'newPassword': reset, 'confirmPassword': reset})
    client.call('/me', 401)
    client.login(account['login'], new_password, 401)
    client.login(account['login'], reset)
    assert client.call(look)['receiptCode'] == receipt['receiptCode']

    admin.call(path, 204, 'DELETE')
    client.call('/me', 401)
    client.login(account['login'], reset, 401)
    assert admin.call(path)['status'] == 'DELETED'
    admin.call(path, 409, 'PATCH', {'status': 'ACTIVE'})
    admin.call('/accounts', 409, 'POST', {'login': account['login'], 'displayName': 'Tên bị giữ', 'initialPassword': reset})
    assert viewer_session.call(receipt_path) == receipt
    assert admin.call('/transactions?search=' + payment['receiptCode'])['total'] == 1

    if args.mysql:
        assert args.db_name.startswith('p04_')
        mysql = [args.mysql, '--no-defaults', '--protocol=TCP', '-h', '127.0.0.1',
                 '-P', str(args.db_port), '-u', args.db_user, '-N', args.db_name]
        def sql(query):
            return subprocess.check_output([*mysql, '-e', query], text=True).strip()
        actions = dict(line.split() for line in sql(
            f"SELECT action,actor_id FROM audit_events WHERE resource_type='ACCOUNT' AND resource_id={int(account['id'])}"
        ).splitlines())
        for action in ('CREATE_CASHIER', 'UPDATE_CASHIER_NAME', 'LOCK_CASHIER', 'UNLOCK_CASHIER',
                       'RESET_CASHIER_PASSWORD', 'SOFT_DELETE_CASHIER'):
            assert actions[action] == admin_id
        for action in ('UPDATE_OWN_PROFILE', 'CHANGE_OWN_PASSWORD'):
            assert actions[action] == account['id']
        assert sql(f"SELECT password_hash LIKE '{{bcrypt}}%' FROM accounts WHERE id={int(account['id'])}") == '1'
        assert sql(f"SELECT COUNT(*) FROM audit_events WHERE resource_type='ACCOUNT' AND resource_id={int(account['id'])} AND metadata IS NOT NULL") == '0'

    print('P0.4 API passed: self profile validation, role/target protections, cashier detail and lifecycle, audit, BCrypt and P0.3 proof')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--base', required=True)
    parser.add_argument('--mysql')
    parser.add_argument('--db-name')
    parser.add_argument('--db-port', type=int, default=33319)
    parser.add_argument('--db-user', default='p04')
    run(parser.parse_args())
