"""Smart database (V12-V17) checks on a DISPOSABLE MySQL schema migrated by Flyway.

Usage:
  python tests/smart_db_smoke.py --mysql "C:/Program Files/MySQL/MySQL Server 8.0/bin/mysql.exe" \
      --port 33341 --user root --db smart_fresh --hash-file <file with SET @bluemoon_demo_password_hash=...>

The password for --user is read from MYSQL_PWD. The script writes fixtures, so it refuses
schema names that do not start with smart_ or test_. Never point it at a personal database.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
import re
import secrets
import subprocess
import sys
import time

PASSED = []


class SqlError(Exception):
    pass


class Db:
    def __init__(self, args):
        self.base = [args.mysql, '--no-defaults', '--protocol=TCP', '--host=127.0.0.1',
                     '--port=' + str(args.port), '--user=' + args.user,
                     '--default-character-set=utf8mb4', '--batch', '--skip-column-names', args.db]

    def run(self, sql):
        done = subprocess.run([*self.base], input=sql, text=True, capture_output=True, encoding='utf-8')
        if done.returncode != 0:
            raise SqlError(done.stderr.strip())
        return done.stdout.strip()

    def one(self, sql):
        return self.run(sql).split('\n')[-1]

    def fails(self, sql, expected):
        try:
            self.run(sql)
        except SqlError as error:
            assert re.search(expected, str(error)), f'expected {expected!r}, got {error}'
            return str(error)
        raise AssertionError(f'statement succeeded but {expected!r} was expected:\n{sql}')


def check(name):
    def wrap(fn):
        def run(*a):
            result = fn(*a)
            PASSED.append(name)
            print('PASS', name)
            return result
        return run
    return wrap


@check('T01 Flyway at V17 with triggers and views')
def schema(db, _):
    assert db.one("SELECT MAX(CAST(version AS UNSIGNED)) FROM flyway_schema_history WHERE success=1") == '17'
    assert db.one("SELECT COUNT(*) FROM flyway_schema_history WHERE success=0") == '0'
    triggers = int(db.one("SELECT COUNT(*) FROM information_schema.triggers WHERE trigger_schema=DATABASE()"))
    assert triggers >= 19, triggers
    for view in ('resident_effective_status', 'mandatory_charge_debt', 'resident_relationships',
                 'household_residency_summary', 'apartment_period_debt', 'apartment_profiles',
                 'building_period_debt', 'building_occupancy', 'payment_ledger', 'monthly_collection_summary',
                 'campaign_contribution_summary', 'cashier_assignment_overview', 'cashier_active_buildings',
                 'cashier_registration_overview'):
        db.run(f'SELECT COUNT(*) FROM {view}')


def fixtures(db, s):
    """Admin, second admin, buildings, a household with residents, one fee and period."""
    db.run(f"""
    INSERT INTO accounts(login,password_hash,display_name,contact,role,status)
    VALUES ('adm_{s}','!x','Admin {s}','adm_{s}@demo.invalid','ADMIN','ACTIVE'),
           ('adm2_{s}','!x','Admin 2 {s}',NULL,'ADMIN','ACTIVE'),
           ('lockedadm_{s}','!x','Locked admin {s}',NULL,'ADMIN','LOCKED'),
           ('cas_{s}','!x','Cashier {s}',NULL,'CASHIER','ACTIVE');
    INSERT INTO buildings(code,name) VALUES ('X{s}','Tòa X {s}'),('Y{s}','Tòa Y {s}');
    INSERT INTO buildings(code,name,active) VALUES ('Z{s}','Tòa Z {s}',FALSE);
    """)
    ids = dict(line.split('\t') for line in db.run(f"""
    SELECT 'admin',id FROM accounts WHERE login='adm_{s}' UNION ALL
    SELECT 'admin2',id FROM accounts WHERE login='adm2_{s}' UNION ALL
    SELECT 'locked',id FROM accounts WHERE login='lockedadm_{s}' UNION ALL
    SELECT 'cashier',id FROM accounts WHERE login='cas_{s}' UNION ALL
    SELECT 'bx',id FROM buildings WHERE code='X{s}' UNION ALL
    SELECT 'by',id FROM buildings WHERE code='Y{s}' UNION ALL
    SELECT 'bz',id FROM buildings WHERE code='Z{s}'""").split('\n'))
    return {k: int(v) for k, v in ids.items()}


@check('T02 Apartments resolve buildings; tower is derived and read-only')
def buildings(db, s, ids):
    db.run(f"INSERT INTO apartments(code,tower,floor,area_m2) VALUES ('Q{s}-0101','Q{s}',1,50)")
    row = db.one(f"""SELECT CONCAT(b.code,'|',b.active,'|',a.tower) FROM apartments a JOIN buildings b ON b.id=a.building_id
                    WHERE a.code='Q{s}-0101'""")
    assert row == f'Q{s}|1|Q{s}', row
    db.run(f"INSERT INTO apartments(code,building_id,floor,area_m2) VALUES ('X{s}-0101',{ids['bx']},1,60.5)")
    assert db.one(f"SELECT tower FROM apartments WHERE code='X{s}-0101'") == f'X{s}'
    db.fails(f"UPDATE apartments SET tower='Y{s}' WHERE code='X{s}-0101'", 'APARTMENT_TOWER_READ_ONLY')
    db.run(f"UPDATE apartments SET building_id={ids['by']} WHERE code='Q{s}-0101'")
    assert db.one(f"SELECT tower FROM apartments WHERE code='Q{s}-0101'") == f'Y{s}'
    db.fails(f"INSERT INTO apartments(code,floor,area_m2) VALUES ('NOTOWER{s}',1,10)", 'APARTMENT_BUILDING_REQUIRED')
    db.fails(f"DELETE FROM buildings WHERE id={ids['by']}", 'foreign key constraint')


def submit(db, s, tag, building, email=None, phone='0900000000'):
    email_sql = 'NULL' if email is None else f"'{email}'"
    db.run(f"""INSERT INTO cashier_registration_requests(full_name,requested_login,phone,email,requested_building_id,note)
               VALUES ('Ứng viên {tag}','reg_{tag}_{s}','{phone}',{email_sql},{building},'demo')""")
    return int(db.one(f"SELECT id FROM cashier_registration_requests WHERE requested_login='reg_{tag}_{s}'"))


def counts(db, s):
    return db.one(f"""SELECT CONCAT((SELECT COUNT(*) FROM accounts),'|',(SELECT COUNT(*) FROM cashier_building_assignments),'|',
                      (SELECT COUNT(*) FROM audit_events))""")


@check('T03 Approval trigger provisions account, assignment and audit atomically')
def approve(db, s, ids, hash_sql):
    req = submit(db, s, 'ok', ids['bx'], email=f'ok_{s}@demo.invalid')
    db.run(f"""{hash_sql}
        UPDATE cashier_registration_requests SET status='APPROVED', reviewed_by={ids['admin']},
               approved_password_hash=@bluemoon_demo_password_hash WHERE id={req};""")
    row = db.run(f"""SELECT r.status, a.login, a.role, a.status, a.created_by, a.password_hash LIKE '{{bcrypt}}$2%',
                            r.approved_password_hash IS NULL, r.reviewed_at IS NOT NULL
                     FROM cashier_registration_requests r JOIN accounts a ON a.id=r.account_id WHERE r.id={req}""").split('\t')
    assert row == ['APPROVED', f'reg_ok_{s}', 'CASHIER', 'ACTIVE', str(ids['admin']), '1', '1', '1'], row
    assign = db.one(f"""SELECT CONCAT(building_id,'|',assigned_by,'|',ends_on IS NULL,'|',starts_on=DATE(UTC_TIMESTAMP()+INTERVAL 7 HOUR))
                        FROM cashier_building_assignments WHERE registration_request_id={req}""")
    assert assign == f"{ids['bx']}|{ids['admin']}|1|1", assign
    actions = db.run(f"""SELECT action FROM audit_events WHERE (resource_type='CASHIER_REGISTRATION' AND resource_id={req})
                         OR (resource_type='ACCOUNT' AND resource_id=(SELECT account_id FROM cashier_registration_requests WHERE id={req}))
                         ORDER BY action""").split('\n')
    assert actions == ['APPROVE_CASHIER_REGISTRATION', 'CREATE_CASHIER'], actions
    assert db.one(f"SELECT COUNT(*) FROM cashier_active_buildings WHERE building_id={ids['bx']}") == '1'
    return req


@check('T04 Repeated approval and any edit after review are rejected without side effects')
def repeat(db, s, ids, hash_sql, req):
    before = counts(db, s)
    db.fails(f"""{hash_sql} UPDATE cashier_registration_requests SET status='APPROVED', reviewed_by={ids['admin2']},
                 approved_password_hash=@bluemoon_demo_password_hash WHERE id={req};""", 'REGISTRATION_ALREADY_REVIEWED')
    db.fails(f"UPDATE cashier_registration_requests SET status='REJECTED', rejection_reason='x', reviewed_by={ids['admin']} WHERE id={req}",
             'REGISTRATION_ALREADY_REVIEWED')
    db.fails(f"DELETE FROM cashier_registration_requests WHERE id={req}", 'REGISTRATION_ALREADY_REVIEWED')
    assert counts(db, s) == before


@check('T05 Rejection needs a reason, creates no account and is final')
def reject(db, s, ids):
    req = submit(db, s, 'no', ids['bx'])
    before = counts(db, s)
    db.fails(f"UPDATE cashier_registration_requests SET status='REJECTED', reviewed_by={ids['admin']} WHERE id={req}",
             'REGISTRATION_REJECTION_REASON_REQUIRED')
    db.run(f"""UPDATE cashier_registration_requests SET status='REJECTED', reviewed_by={ids['admin']},
               rejection_reason='Không thuộc ban quản lý' WHERE id={req}""")
    assert db.one(f"SELECT CONCAT(status,'|',account_id IS NULL) FROM cashier_registration_requests WHERE id={req}") == 'REJECTED|1'
    assert db.one(f"SELECT COUNT(*) FROM accounts WHERE login='reg_no_{s}'") == '0'
    a, g, e = before.split('|')
    assert counts(db, s) == f'{a}|{g}|{int(e) + 1}'  # only the REJECT audit row
    db.fails(f"UPDATE cashier_registration_requests SET status='PENDING', reviewed_by=NULL, reviewed_at=NULL, rejection_reason=NULL WHERE id={req}",
             'REGISTRATION_ALREADY_REVIEWED')


@check('T06 Guard rails: username taken, bad hash, inactive building, non-admin, self review, direct insert')
def guards(db, s, ids, hash_sql):
    approve_sql = lambda req, admin: f"""{hash_sql} UPDATE cashier_registration_requests SET status='APPROVED',
        reviewed_by={admin}, approved_password_hash=@bluemoon_demo_password_hash WHERE id={req};"""
    # Username taken after submission: whole approval rolls back (no account, assignment or audit).
    req = submit(db, s, 'dup', ids['bx'])
    db.run(f"INSERT INTO accounts(login,password_hash,display_name,role,status) VALUES ('reg_dup_{s}','!x','Squatter','CASHIER','ACTIVE')")
    before = counts(db, s)
    db.fails(approve_sql(req, ids['admin']), 'REGISTRATION_LOGIN_TAKEN')
    assert counts(db, s) == before
    assert db.one(f"SELECT status FROM cashier_registration_requests WHERE id={req}") == 'PENDING'
    db.fails(f"INSERT INTO cashier_registration_requests(full_name,requested_login,phone,requested_building_id) VALUES ('x','reg_dup_{s}','0900',{ids['bx']})",
             'REGISTRATION_LOGIN_TAKEN')
    # Missing / plaintext / unprefixed hash.
    req = submit(db, s, 'hash', ids['bx'])
    db.fails(f"UPDATE cashier_registration_requests SET status='APPROVED', reviewed_by={ids['admin']} WHERE id={req}", 'PASSWORD_HASH_REQUIRED')
    db.fails(f"UPDATE cashier_registration_requests SET status='APPROVED', reviewed_by={ids['admin']}, approved_password_hash='bkhn-plain-text' WHERE id={req}",
             'PASSWORD_HASH_REQUIRED')
    db.fails(f"""{hash_sql} UPDATE cashier_registration_requests SET status='APPROVED', reviewed_by={ids['admin']},
                 approved_password_hash=SUBSTRING(@bluemoon_demo_password_hash, 9) WHERE id={req};""", 'PASSWORD_HASH_REQUIRED')
    # Reviewer must be an active ADMIN.
    db.fails(approve_sql(req, ids['cashier']), 'REGISTRATION_ADMIN_REQUIRED')
    db.fails(approve_sql(req, ids['locked']), 'REGISTRATION_ADMIN_REQUIRED')
    db.fails(f"UPDATE cashier_registration_requests SET reviewed_by={ids['admin']} WHERE id={req}", 'REVIEW_FIELDS_REQUIRE_DECISION')
    # Self review: reviewer shares the applicant's contact.
    req2 = submit(db, s, 'self', ids['bx'], email=f'adm_{s}@demo.invalid')
    db.fails(approve_sql(req2, ids['admin']), 'REGISTRATION_SELF_REVIEW')
    db.run(approve_sql(req2, ids['admin2']))
    # Inactive building: cannot submit, and cannot be approved into one.
    db.fails(f"INSERT INTO cashier_registration_requests(full_name,requested_login,phone,requested_building_id) VALUES ('x','reg_z_{s}','0900',{ids['bz']})",
             'REGISTRATION_BUILDING_INACTIVE')
    db.fails(f"""{hash_sql} UPDATE cashier_registration_requests SET status='APPROVED', reviewed_by={ids['admin']},
                 requested_building_id={ids['bz']}, approved_password_hash=@bluemoon_demo_password_hash WHERE id={req};""",
             'REGISTRATION_BUILDING_INACTIVE')
    # Requests cannot be born approved, nor carry a generated account id.
    db.fails(f"""INSERT INTO cashier_registration_requests(full_name,requested_login,phone,requested_building_id,status,reviewed_by,reviewed_at,account_id)
                 VALUES ('x','reg_born_{s}','0900',{ids['bx']},'APPROVED',{ids['admin']},NOW(),{ids['cashier']})""", 'MUST_START_PENDING')
    db.fails(f"UPDATE cashier_registration_requests SET account_id={ids['cashier']} WHERE id={req}", 'ACCOUNT_IS_GENERATED')
    # Two pending requests cannot claim the same login.
    db.fails(f"INSERT INTO cashier_registration_requests(full_name,requested_login,phone,requested_building_id) VALUES ('x','reg_hash_{s}','0900',{ids['bx']})",
             'Duplicate entry')


@check('T07 Concurrent approvals of one request create exactly one account')
def concurrent_approval(db, s, ids, hash_sql):
    req = submit(db, s, 'race', ids['by'])

    def attempt(admin):
        try:
            db.run(f"""{hash_sql} START TRANSACTION;
                UPDATE cashier_registration_requests SET status='APPROVED', reviewed_by={admin},
                       approved_password_hash=@bluemoon_demo_password_hash WHERE id={req};
                DO SLEEP(1); COMMIT;""")
            return 'ok'
        except SqlError as error:
            return str(error)

    with ThreadPoolExecutor(4) as pool:
        results = list(pool.map(attempt, [ids['admin'], ids['admin2'], ids['admin'], ids['admin2']]))
    assert results.count('ok') == 1, results
    assert all('REGISTRATION_ALREADY_REVIEWED' in r for r in results if r != 'ok'), results
    assert db.one(f"SELECT COUNT(*) FROM accounts WHERE login='reg_race_{s}'") == '1'
    assert db.one(f"SELECT COUNT(*) FROM cashier_building_assignments WHERE registration_request_id={req}") == '1'
    assert db.one(f"SELECT COUNT(*) FROM audit_events WHERE action='APPROVE_CASHIER_REGISTRATION' AND resource_id={req}") == '1'


@check('T08 Building assignments: many-to-many, no overlap, append-only history, scope view')
def assignments(db, s, ids):
    c, a = ids['cashier'], ids['admin']
    db.run(f"""INSERT INTO cashier_building_assignments(cashier_id,building_id,starts_on,assigned_by)
               VALUES ({c},{ids['bx']},'2026-01-01',{a}),({c},{ids['by']},'2026-01-01',{a})""")
    db.fails(f"INSERT INTO cashier_building_assignments(cashier_id,building_id,starts_on,assigned_by) VALUES ({c},{ids['bx']},'2026-06-01',{a})",
             'ASSIGNMENT_OVERLAP')
    db.fails(f"INSERT INTO cashier_building_assignments(cashier_id,building_id,starts_on,ends_on,assigned_by) VALUES ({c},{ids['bx']},'2025-06-01','2026-02-01',{a})",
             'ASSIGNMENT_OVERLAP')
    db.run(f"INSERT INTO cashier_building_assignments(cashier_id,building_id,starts_on,ends_on,assigned_by,ended_by,ended_at) VALUES ({c},{ids['bx']},'2025-01-01','2025-12-31',{a},{a},NOW())")
    db.fails(f"INSERT INTO cashier_building_assignments(cashier_id,building_id,starts_on,assigned_by) VALUES ({ids['admin2']},{ids['bx']},'2026-01-01',{a})",
             'ASSIGNMENT_CASHIER_INVALID')
    db.fails(f"INSERT INTO cashier_building_assignments(cashier_id,building_id,starts_on,assigned_by) VALUES ({c},{ids['bz']},'2026-01-01',{a})",
             'ASSIGNMENT_BUILDING_INACTIVE')
    db.fails(f"INSERT INTO cashier_building_assignments(cashier_id,building_id,starts_on,assigned_by) VALUES ({c},{ids['bz']},'2026-01-01',{c})",
             'ASSIGNMENT_ADMIN_REQUIRED')
    active = db.run(f"SELECT building_id FROM cashier_active_buildings WHERE cashier_id={c} ORDER BY building_id").split('\n')
    assert active == [str(ids['bx']), str(ids['by'])], active
    # Building X has several cashiers (registration ones and this one).
    assert int(db.one(f"SELECT COUNT(DISTINCT cashier_id) FROM cashier_active_buildings WHERE building_id={ids['bx']}")) >= 2
    target = db.one(f"SELECT id FROM cashier_building_assignments WHERE cashier_id={c} AND building_id={ids['by']} AND ends_on IS NULL")
    db.fails(f"UPDATE cashier_building_assignments SET ends_on='2026-03-01', ended_by={c} WHERE id={target}", 'ASSIGNMENT_ADMIN_REQUIRED')
    db.run(f"UPDATE cashier_building_assignments SET ends_on='2026-03-01', ended_by={a} WHERE id={target}")
    assert db.one(f"SELECT ended_at IS NOT NULL FROM cashier_building_assignments WHERE id={target}") == '1'
    db.fails(f"UPDATE cashier_building_assignments SET ends_on=NULL, ended_by=NULL, ended_at=NULL WHERE id={target}", 'ASSIGNMENT_ALREADY_ENDED')
    db.fails(f"UPDATE cashier_building_assignments SET building_id={ids['bx']} WHERE id={target}", 'ASSIGNMENT_HISTORY_READ_ONLY')
    db.fails(f"DELETE FROM cashier_building_assignments WHERE id={target}", 'ASSIGNMENT_HISTORY_READ_ONLY')
    assert db.one(f"SELECT COUNT(*) FROM cashier_active_buildings WHERE cashier_id={c} AND building_id={ids['by']}") == '0'
    # A new open assignment after the ended one is fine; locked cashiers drop out of scope.
    db.run(f"INSERT INTO cashier_building_assignments(cashier_id,building_id,starts_on,assigned_by) VALUES ({c},{ids['by']},'2026-03-02',{a})")
    db.run(f"UPDATE accounts SET status='LOCKED' WHERE id={c}")
    assert db.one(f"SELECT COUNT(*) FROM cashier_active_buildings WHERE cashier_id={c}") == '0'
    db.run(f"UPDATE accounts SET status='ACTIVE' WHERE id={c}")


def household(db, s, ids, code):
    db.run(f"""INSERT INTO apartments(code,building_id,floor,area_m2,active,occupancy_status) VALUES ('{code}',{ids['bx']},2,80,TRUE,'OCCUPIED');
        INSERT INTO households(apartment_id,label,started_on) SELECT id,'Hộ {code}','2025-01-01' FROM apartments WHERE code='{code}';""")
    hid = int(db.one(f"SELECT h.id FROM households h JOIN apartments a ON a.id=h.apartment_id WHERE a.code='{code}'"))
    aid = int(db.one(f"SELECT id FROM apartments WHERE code='{code}'"))
    return aid, hid


@check('T09 Relationships to head, single head, head change flags members for review')
def relationships(db, s, ids):
    _, hid = household(db, s, ids, f'X{s}-0201')
    db.run(f"""INSERT INTO residents(household_id,full_name,current_status,resident_code,household_role,residency_type,verification_status)
        VALUES ({hid},'Chủ {s}','RECORDED','NK-{s}-1','HEAD','PERMANENT','VERIFIED'),
               ({hid},'Vợ {s}','RECORDED','NK-{s}-2','MEMBER','PERMANENT','VERIFIED'),
               ({hid},'Con {s}','RECORDED','NK-{s}-3','MEMBER','PERMANENT','VERIFIED'),
               ({hid},'Thuê {s}','RECORDED','NK-{s}-4','TENANT','TEMPORARY','PENDING');""")
    r = {code: int(db.one(f"SELECT id FROM residents WHERE resident_code='NK-{s}-{code}'")) for code in '1234'}
    assert db.one(f"SELECT relationship_to_head FROM residents WHERE id={r['3']}") == 'UNKNOWN'  # default, no guessing
    db.run(f"""UPDATE households SET head_resident_id={r['1']} WHERE id={hid};
        UPDATE residents SET relationship_to_head='HEAD', relationship_head_id={r['1']} WHERE id={r['1']};
        UPDATE residents SET relationship_to_head='SPOUSE', relationship_head_id={r['1']} WHERE id={r['2']};
        UPDATE residents SET relationship_to_head='TENANT' WHERE id={r['4']};""")
    def view():
        rows = db.run(f"""SELECT resident_id, CONCAT(effective_relationship,'|',needs_review)
                          FROM resident_relationships WHERE household_id={hid}""").split('\n')
        return dict(row.split('\t', 1) for row in rows)
    v = view()
    assert v[str(r['1'])] == 'HEAD|0' and v[str(r['2'])] == 'SPOUSE|0' and v[str(r['3'])] == 'UNKNOWN|1' and v[str(r['4'])] == 'TENANT|0', v
    db.fails(f"UPDATE residents SET relationship_to_head='COUSIN' WHERE id={r['3']}", 'chk_residents_relationship')
    db.fails(f"UPDATE residents SET relationship_to_head='CHILD' WHERE id={r['3']}", 'chk_residents_relationship_anchor')
    db.fails(f"UPDATE residents SET household_role='HEAD' WHERE id={r['3']}", 'uq_residents_current_head')
    # Change head exactly as HouseholdService does: old head -> MEMBER, new head -> HEAD.
    db.run(f"""UPDATE residents SET household_role='MEMBER' WHERE id={r['1']};
               UPDATE residents SET household_role='HEAD' WHERE id={r['2']};
               UPDATE households SET head_resident_id={r['2']} WHERE id={hid};""")
    v = view()
    assert v[str(r['2'])] == 'HEAD|0' and v[str(r['1'])] == 'NEEDS_REVIEW|1' and v[str(r['4'])] == 'TENANT|0', v
    db.run(f"UPDATE residents SET relationship_to_head='SPOUSE', relationship_head_id={r['2']} WHERE id={r['1']}")
    assert view()[str(r['1'])] == 'SPOUSE|0'
    _, other = household(db, s, ids, f'X{s}-0202')
    db.fails(f"UPDATE households SET head_resident_id={r['1']} WHERE id={other}",
             'foreign key constraint')  # head must belong to the same household (V5)


def pay(db, s, charge=None, campaign=None, apartment=None, amount=1000, received="UTC_TIMESTAMP(6)", cashier=None, fail=None):
    op = secrets.token_hex(16)
    op = f'{op[:8]}-{op[8:12]}-{op[12:16]}-{op[16:20]}-{op[20:32]}'
    subject = (f"charge_id={charge}" if charge else f"campaign_id={campaign}, apartment_id={apartment}")
    cols = 'charge_id' if charge else 'campaign_id,apartment_id'
    vals = f'{charge}' if charge else f'{campaign},{apartment}'
    db.run(f"""SET time_zone='+00:00'; START TRANSACTION;
        INSERT INTO payment_operations(operation_id,owner_id) VALUES ('{op}',{cashier});
        INSERT INTO payments(receipt_code,{cols},amount,received_at,recorded_by,operation_id,request_fingerprint)
        VALUES ('BM-{op}',{vals},{amount},{received},{cashier},'{op}',REPEAT('a',64));
        {fail or ''}
        COMMIT;""")
    return db.one(f"SELECT short_code FROM payments WHERE operation_id='{op}'")


@check('T10 Debt per apartment/building/period: unpaid, partial, paid, reversal excluded')
def debt(db, s, ids):
    c, a = ids['cashier'], ids['admin']
    apts = [household(db, s, ids, f'X{s}-03{n:02d}') for n in range(1, 4)]
    month = db.one("SELECT DATE_FORMAT(DATE_ADD(MAX(billing_month), INTERVAL 1 MONTH), '%Y-%m-01') FROM billing_periods")
    if month == 'NULL':
        month = '2090-01-01'
    db.run(f"""INSERT INTO fee_types(code,name,nature,calculation_type,unit) VALUES ('F{s}','Phí test {s}','MANDATORY','FLAT','căn');
        INSERT INTO fee_rates(fee_type_id,effective_month,unit_price,created_by) SELECT id,'2020-01-01',100000,{a} FROM fee_types WHERE code='F{s}';
        INSERT INTO billing_periods(billing_month,status) VALUES ('{month}','DRAFT');""")
    pid = db.one(f"SELECT id FROM billing_periods WHERE billing_month='{month}'")
    for aid, hid in apts:
        db.run(f"""INSERT INTO charges(period_id,apartment_id,household_id,fee_type_id,fee_rate_id,area_snapshot,rate_snapshot,fee_name_snapshot,amount,quantity_snapshot)
            SELECT {pid},{aid},{hid},f.id,r.id,80,100000,f.name,100000,1 FROM fee_types f JOIN fee_rates r ON r.fee_type_id=f.id WHERE f.code='F{s}'""")
    charge = {aid: db.one(f"SELECT id FROM charges WHERE period_id={pid} AND apartment_id={aid}") for aid, _ in apts}
    (a1, _), (a2, _), (a3, _) = apts
    pay(db, s, charge=charge[a2], amount=40000, cashier=c)
    pay(db, s, charge=charge[a3], amount=60000, cashier=c)
    pay(db, s, charge=charge[a3], amount=40000, cashier=c)
    wrong = pay(db, s, charge=charge[a1], amount=30000, cashier=c)
    db.run(f"""INSERT INTO payment_reversals(payment_id,reason,reversed_by,reversed_at)
               SELECT id,'Ghi nhầm',{a},UTC_TIMESTAMP(6) FROM payments WHERE short_code='{wrong}'""")
    rows = db.run(f"SELECT apartment_id, CONCAT(charged,'|',paid,'|',balance,'|',payment_status) FROM apartment_period_debt WHERE period_id={pid} ORDER BY apartment_id").split('\n')
    got = dict(r.split('\t') for r in rows)
    assert got == {str(a1): '100000|0|100000|UNPAID', str(a2): '100000|40000|60000|PARTIAL', str(a3): '100000|100000|0|PAID'}, got
    b = db.one(f"""SELECT CONCAT(apartment_count,'|',charged,'|',paid,'|',balance,'|',paid_apartments,'|',partial_apartments,'|',unpaid_apartments)
                   FROM building_period_debt WHERE period_id={pid} AND building_id={ids['bx']}""")
    assert b == '3|300000|140000|160000|1|1|1', b
    prof = db.one(f"SELECT CONCAT(total_charged,'|',total_paid,'|',total_balance,'|',building_code) FROM apartment_profiles WHERE apartment_id={a2}")
    assert prof == f'100000|40000|60000|X{s}', prof
    ledger = db.one(f"SELECT CONCAT(reversed,'|',payment_kind,'|',building_code) FROM payment_ledger WHERE short_code='{wrong}'")
    assert ledger == f'1|MANDATORY|X{s}', ledger
    return pid, charge, apts


@check('T11 Billing history guards: finalized period, used rate, paid charge')
def billing_guards(db, s, ids, pid, charge, apts):
    a = ids['admin']
    db.fails(f"DELETE FROM charges WHERE id={charge[apts[1][0]]}", 'CHARGE_HISTORY_READ_ONLY')
    db.fails(f"UPDATE fee_rates SET unit_price=1 WHERE fee_type_id=(SELECT id FROM fee_types WHERE code='F{s}')", 'FEE_RATE_IN_USE')
    db.fails(f"UPDATE fee_types SET nature='VOLUNTARY' WHERE code='F{s}'", 'FEE_TYPE_IN_USE')
    db.fails(f"DELETE FROM fee_types WHERE code='F{s}'", 'foreign key constraint')
    db.fails(f"INSERT INTO fee_rates(fee_type_id,effective_month,unit_price,created_by) SELECT id,'2021-01-01',-1,{a} FROM fee_types WHERE code='F{s}'",
             'chk_fee_rate_nonnegative')
    db.run(f"UPDATE billing_periods SET status='FINALIZED', finalized_by={a}, finalized_at=UTC_TIMESTAMP(6) WHERE id={pid}")
    db.fails(f"UPDATE charges SET amount=1 WHERE id={charge[apts[0][0]]}", 'PERIOD_FINALIZED')
    db.fails(f"UPDATE billing_periods SET status='DRAFT', finalized_by=NULL, finalized_at=NULL WHERE id={pid}", 'PERIOD_FINALIZED')
    db.fails(f"DELETE FROM billing_periods WHERE id={pid}", 'PERIOD_FINALIZED')
    db.fails(f"""INSERT INTO charges(period_id,apartment_id,household_id,fee_type_id,fee_rate_id,area_snapshot,rate_snapshot,fee_name_snapshot,amount,quantity_snapshot)
                 SELECT period_id,apartment_id,household_id,fee_type_id,fee_rate_id,1,1,'x',1,1 FROM charges WHERE id={charge[apts[0][0]]}""",
             'PERIOD_FINALIZED')
    # Collecting on a finalized period's charges still works (BRS: finalized periods keep collecting).
    pay(db, s, charge=charge[apts[0][0]], amount=1000, cashier=ids['cashier'])


@check('T12 Short codes: format, VN month boundary, immutability, overflow, rollback, concurrency')
def short_codes(db, s, ids, charge, apts):
    c = ids['cashier']
    any_charge = charge[apts[0][0]]
    # Counters persist per schema, so pick a year (within TIMESTAMP range) not used yet.
    used = set(db.run("SELECT DISTINCT LEFT(period, 2) FROM payment_code_counters").split('\n'))
    yy = next((y for y in range(37, 26, -1) if str(y) not in used), None)
    assert yy, 'no unused test year left in this schema; migrate a fresh one'
    Y = 2000 + yy
    pt12, pt11, dg12, pt03 = f'PT{yy}12', f'PT{yy}11', f'DG{yy}12', f'PT{yy}03'
    # Y-11-30 17:30 UTC is Y-12-01 00:30 in Vietnam -> month 12.
    assert pay(db, s, charge=any_charge, amount=1, received=f"'{Y}-11-30 17:30:00'", cashier=c) == f'{pt12}-0001'
    assert pay(db, s, charge=any_charge, amount=1, received=f"'{Y}-11-30 16:59:59'", cashier=c) == f'{pt11}-0001'
    db.run(f"INSERT INTO campaigns(title,start_on,status) VALUES ('Quỹ {s}','2026-01-01','OPEN')")
    camp = db.one(f"SELECT id FROM campaigns WHERE title='Quỹ {s}'")
    assert pay(db, s, campaign=camp, apartment=apts[0][0], amount=5000, received=f"'{Y}-11-30 17:30:00'",
               cashier=c) == f'{dg12}-0001'
    first = f'{pt12}-0001'
    db.fails(f"UPDATE payments SET short_code='{pt12}-9999' WHERE short_code='{first}'", 'PAYMENT_IMMUTABLE')
    db.fails(f"UPDATE payments SET amount=2 WHERE short_code='{first}'", 'PAYMENT_IMMUTABLE')
    db.run(f"UPDATE payments SET payer_name='Người nộp {s}' WHERE short_code='{first}'")
    assert db.one(f"SELECT short_code FROM payments WHERE payer_name='Người nộp {s}'") == first
    db.fails(f"DELETE FROM payments WHERE short_code='{first}'", 'PAYMENT_HISTORY_READ_ONLY')
    db.fails("DELETE FROM payment_reversals LIMIT 1", 'PAYMENT_HISTORY_READ_ONLY')
    db.fails(f"""SET @op=UUID(); INSERT INTO payment_operations(operation_id,owner_id) VALUES (@op,{c});
        INSERT INTO payments(receipt_code,short_code,charge_id,amount,received_at,recorded_by,operation_id,request_fingerprint)
        VALUES (CONCAT('BM-',@op),'{pt12}-0777',{any_charge},1,UTC_TIMESTAMP(6),{c},@op,REPEAT('a',64));""",
             'SHORT_CODE_IS_GENERATED')
    # Rollback after the counter moved: the number is not consumed.
    db.fails(f"""SET time_zone='+00:00'; SET @op=UUID(); START TRANSACTION;
        INSERT INTO payment_operations(operation_id,owner_id) VALUES (@op,{c});
        INSERT INTO payments(receipt_code,charge_id,amount,received_at,recorded_by,operation_id,request_fingerprint)
        VALUES (CONCAT('BM-',@op),{any_charge},1,'{Y}-12-15 00:00:00',{c},@op,REPEAT('a',64));
        INSERT INTO payments(receipt_code,charge_id,amount,received_at,recorded_by,operation_id,request_fingerprint)
        VALUES (CONCAT('BM-',@op),{any_charge},1,'{Y}-12-15 00:00:00',{c},@op,REPEAT('a',64)); COMMIT;""",
             'Duplicate entry')
    assert db.one(f"SELECT last_number FROM payment_code_counters WHERE prefix='PT' AND period='{yy}12'") == '1'
    assert pay(db, s, charge=any_charge, amount=1, received=f"'{Y}-12-15 00:00:00'", cashier=c) == f'{pt12}-0002'
    # Overflow past 9999 widens the number instead of wrapping.
    db.run(f"UPDATE payment_code_counters SET last_number=9999 WHERE prefix='PT' AND period='{yy}12'")
    assert pay(db, s, charge=any_charge, amount=1, received=f"'{Y}-12-20 00:00:00'", cashier=c) == f'{pt12}-10000'
    # Concurrency: 24 parallel transactions in one month get 24 distinct, gap-free numbers.
    received = f"'{Y}-03-10 03:00:00'"
    with ThreadPoolExecutor(12) as pool:
        codes = list(pool.map(lambda _: pay(db, s, charge=any_charge, amount=1, received=received, cashier=c,
                                            fail='DO SLEEP(0.05);'), range(24)))
    assert sorted(codes) == [f'{pt03}-{n:04d}' for n in range(1, 25)], sorted(codes)
    assert db.one(f"SELECT COUNT(*) FROM payments WHERE short_code LIKE '{pt03}-%'") == '24'
    assert db.one(f"SELECT COUNT(*) FROM payment_ledger WHERE short_code='{pt03}-0007'") == '1'


@check('T13 Referential integrity: no orphan rows across every foreign key')
def orphans(db, *_):
    rows = db.run("""SELECT k.constraint_name, k.table_name, k.column_name, k.referenced_table_name, k.referenced_column_name
                     FROM information_schema.key_column_usage k
                     WHERE k.table_schema=DATABASE() AND k.referenced_table_name IS NOT NULL
                     ORDER BY k.table_name, k.constraint_name, k.ordinal_position""").split('\n')
    constraints = {}
    for row in rows:
        name, t, col, rt, rcol = row.split('\t')
        constraints.setdefault((t, name, rt), []).append((col, rcol))
    for (t, name, rt), pairs in constraints.items():
        present = ' AND '.join(f'x.`{c}` IS NOT NULL' for c, _ in pairs)  # MySQL skips FKs with a NULL part
        match = ' AND '.join(f'y.`{r}`=x.`{c}`' for c, r in pairs)
        n = db.one(f"SELECT COUNT(*) FROM `{t}` x WHERE {present} AND NOT EXISTS (SELECT 1 FROM `{rt}` y WHERE {match})")
        assert n == '0', (t, name, n)
    assert len(constraints) >= 37, len(constraints)  # V1-V17 declare 37 FK constraints
    assert db.one("SELECT COUNT(*) FROM apartments WHERE building_id IS NULL") == '0'
    assert db.one("SELECT COUNT(*) FROM payments WHERE short_code IS NULL") == '0'
    assert db.one("""SELECT COUNT(*) FROM households h JOIN residents r ON r.id=h.head_resident_id
                     WHERE r.household_id<>h.id""") == '0'
    assert db.one("""SELECT COUNT(*) FROM (SELECT household_id FROM residents WHERE household_role='HEAD' AND deleted_at IS NULL
                     GROUP BY household_id HAVING COUNT(*)>1) x""") == '0'


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--mysql', required=True)
    parser.add_argument('--port', type=int, default=33341)
    parser.add_argument('--user', default='root')
    parser.add_argument('--db', required=True)
    parser.add_argument('--hash-file', required=True)
    args = parser.parse_args()
    if not re.fullmatch(r'(smart|test)_[a-z0-9_]+', args.db):
        sys.exit('Refusing to write fixtures: use a disposable schema named smart_* or test_*.')
    hash_sql = open(args.hash_file, encoding='ascii').read().strip()
    assert hash_sql.startswith('SET @bluemoon_demo_password_hash')
    db = Db(args)
    s = secrets.token_hex(3).upper()
    started = time.time()
    schema(db, s)
    ids = fixtures(db, s)
    buildings(db, s, ids)
    req = approve(db, s, ids, hash_sql)
    repeat(db, s, ids, hash_sql, req)
    reject(db, s, ids)
    guards(db, s, ids, hash_sql)
    concurrent_approval(db, s, ids, hash_sql)
    assignments(db, s, ids)
    relationships(db, s, ids)
    pid, charge, apts = debt(db, s, ids)
    billing_guards(db, s, ids, pid, charge, apts)
    short_codes(db, s, ids, charge, apts)
    orphans(db)
    print(f'{len(PASSED)} checks passed in {time.time() - started:.1f}s on {args.db} (suffix {s})')


if __name__ == '__main__':
    main()
