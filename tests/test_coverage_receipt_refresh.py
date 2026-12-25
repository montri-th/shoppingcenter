"""scripts/refresh-coverage-receipt.py: a points-only core change, an owner-decided hierarchy change of named venues, or a
roster refresh that accounts for every published shop."""
import hashlib
import json
import pathlib
import subprocess
import sys
import tempfile
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent
SCRIPT = ROOT / 'scripts' / 'refresh-coverage-receipt.py'


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


class CoverageReceiptRefresh(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.data = pathlib.Path(self.tmp.name) / 'data'
        (self.data / 'tenants').mkdir(parents=True)
        shard = json.dumps({'venues': {'P': {'items': [{'id': 'x'}]}}}).encode()
        (self.data / 'tenants' / '00.json').write_bytes(shard)
        self.rows = [
            {'id': 'P', 'name': 'Block', 'group': 'other', 'groupBasis': 'evidence', 'countable': True, 'lat': 13.7, 'lon': 100.5},
            {'id': 'A', 'name': 'Zone', 'group': 'mall', 'countable': True, 'countRole': 'venue_site', 'lat': 13.7, 'lon': 100.5},
            {'id': 'B', 'name': 'Other', 'group': 'mall', 'countable': True, 'lat': 13.8, 'lon': 100.6},
        ]
        self.previous = pathlib.Path(self.tmp.name) / 'previous.json'
        raw = json.dumps({'rows': self.rows}).encode()
        self.previous.write_bytes(raw)
        self.receipt = {'publicRosterShardCount': 1, 'publicRosterSha256': sha(shard), 'venueCoreSha256': sha(raw)}
        (self.data / 'tenant-coverage-audit.json').write_text(json.dumps(self.receipt))

    def tearDown(self):
        self.tmp.cleanup()

    def core(self, change):
        rows = json.loads(json.dumps(self.rows))
        change({r['id']: r for r in rows})
        (self.data / 'venues.json').write_text(json.dumps({'rows': rows}))

    def run_script(self, *args):
        return subprocess.run([sys.executable, '-I', str(SCRIPT), '--previous', str(self.previous), '--data', str(self.data), *args],
                              capture_output=True, text=True)

    def hierarchy(self, by):
        by['A'].update(parentId='P', countRole='child_zone', countable=False, countHold='component')
        by['P'].update(children=['A'], group='mall', groupBasis='sub-areas')

    def test_points_only_still_passes(self):
        self.core(lambda by: by['B'].update(lat=13.81))
        result = self.run_script()
        self.assertEqual(result.returncode, 0, result.stderr)
        receipt = json.loads((self.data / 'tenant-coverage-audit.json').read_text())
        self.assertEqual(receipt['venueCoreRefresh']['fieldsChanged'], ['lat'])
        self.assertNotIn('hierarchyChange', receipt['venueCoreRefresh'])

    def test_hierarchy_needs_the_named_venues_and_the_decision(self):
        self.core(self.hierarchy)
        self.assertNotEqual(self.run_script().returncode, 0, 'a hierarchy change is not a points-only change')
        self.assertIn('--decision', self.run_script('--hierarchy', 'A,P').stderr)
        partly = self.run_script('--hierarchy', 'A', '--decision', 'owner decision')
        self.assertNotEqual(partly.returncode, 0)
        self.assertIn('P:', partly.stderr, 'the parent changed too and was not named')
        self.assertNotEqual(self.run_script('--hierarchy', 'A,P,B', '--decision', 'owner decision').returncode, 0,
                            'a named venue that did not change')
        self.assertNotEqual(self.run_script('--hierarchy', 'A,P,ZZ', '--decision', 'owner decision').returncode, 0)
        before = (self.data / 'tenant-coverage-audit.json').read_text()
        self.assertEqual(before, json.dumps(self.receipt), 'nothing is written when it stops')

    def test_hierarchy_change_is_receipted(self):
        self.core(self.hierarchy)
        result = self.run_script('--hierarchy', 'A,P', '--decision', 'D41 owner decision', '--reason', 'hierarchy')
        self.assertEqual(result.returncode, 0, result.stderr)
        refresh = json.loads((self.data / 'tenant-coverage-audit.json').read_text())['venueCoreRefresh']
        self.assertEqual(refresh['hierarchyChange']['decision'], 'D41 owner decision')
        self.assertEqual([v['venueId'] for v in refresh['hierarchyChange']['venues']], ['A', 'P'])
        self.assertEqual(refresh['hierarchyChange']['venues'][0]['parentId'], 'P')
        self.assertTrue(refresh['rosterUnchanged'])

    def test_a_name_change_of_a_named_venue_still_stops(self):
        def change(by):
            self.hierarchy(by)
            by['A']['name'] = 'Renamed'
        self.core(change)
        result = self.run_script('--hierarchy', 'A,P', '--decision', 'owner decision')
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("A: ['name']", result.stderr)

    def test_a_roster_change_stops(self):
        self.core(self.hierarchy)
        (self.data / 'tenants' / '00.json').write_text('{"venues": {}}')
        self.assertNotEqual(self.run_script('--hierarchy', 'A,P', '--decision', 'owner decision').returncode, 0)


    def owner_rows(self, by):
        by['B']['operationGroup'] = 'operating_source_evidence'

    def test_added_rows_and_operation_groups_need_the_owner_decision(self):
        def change(by):
            self.owner_rows(by)
        self.core(change)
        rows = json.loads((self.data / 'venues.json').read_text())['rows'] + [{'id': 'N', 'name': 'New market', 'group': 'market', 'countable': True, 'lat': 13.9, 'lon': 100.5}]
        (self.data / 'venues.json').write_text(json.dumps({'rows': rows, 'meta': {'counts': {'registry': 12}}}))
        self.assertNotEqual(self.run_script().returncode, 0, 'a new venue is not a points-only change')
        self.assertIn('--decision', self.run_script('--added', 'N', '--changed', 'B').stderr)
        self.assertNotEqual(self.run_script('--changed', 'B', '--decision', 'owner').returncode, 0, 'the new venue must be named')
        self.assertNotEqual(self.run_script('--added', 'N', '--decision', 'owner').returncode, 0, 'the operation group must be named')
        self.assertNotEqual(self.run_script('--added', 'N,ZZ', '--changed', 'B', '--decision', 'owner').returncode, 0)
        before = (self.data / 'tenant-coverage-audit.json').read_text()
        self.assertEqual(before, json.dumps(self.receipt), 'nothing is written when it stops')
        result = self.run_script('--added', 'N', '--changed', 'B', '--decision', 'owner 0.9.1')
        self.assertEqual(result.returncode, 0, result.stderr)
        refresh = json.loads((self.data / 'tenant-coverage-audit.json').read_text())['venueCoreRefresh']
        self.assertEqual(refresh['ownerRefresh']['decision'], 'owner 0.9.1')
        self.assertEqual([v['venueId'] for v in refresh['ownerRefresh']['added']], ['N'])
        self.assertEqual(refresh['ownerRefresh']['changed'], [{'venueId': 'B', 'fieldsChanged': ['operationGroup'], 'operationGroup': 'operating_source_evidence'}])
        self.assertEqual(refresh['rowsAdded'], 1)
        self.assertTrue(refresh['rosterUnchanged'])

    def test_a_status_change_still_needs_the_audit(self):
        self.core(lambda by: by['B'].update(status='closed', operationGroup='closed'))
        result = self.run_script('--changed', 'B', '--decision', 'owner')
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("B: ['status']", result.stderr)


NAMED = 'dataset_source_named_host_listing'


class RosterRefresh(unittest.TestCase):
    """--previous-roster: not an audit; the receipt names the new roster only when every published item is accounted for."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        root = pathlib.Path(self.tmp.name)
        self.data, self.before = root / 'data', root / 'before'
        (self.data / 'tenants').mkdir(parents=True)
        self.before.mkdir()
        core = json.dumps({'rows': [{'id': v} for v in ('V1', 'V2')]}).encode()
        (self.data / 'venues.json').write_bytes(core)
        proof = {'sourceObservationId': 'obs-1', 'sourceSha256': 'a', 'sourceHashScope': 's', 'checkedOn': '2026-11-07', 'sourceUrl': 'https://a.example/'}
        self.network = {'id': 'research.TH.nail:02_STORES:N1', 'dataset': 'research.TH.nail', 'sourceRole': 'official_venue_directory', 'brand': 'Nail — เครือที่มีสาขา',
                        'matchedSourceStoreIds': ['N1'], 'sourceEvidence': [proof], 'unitFloor': 'ชั้น 2 / ห้อง 233 หมู่ที่ 4'}
        own = lambda x, **more: {'id': f'research.TH.sport:02_STORES:{x}', 'dataset': 'research.TH.sport', 'sourceRole': NAMED, 'sourceRowKey': x, **more}
        self.own = own
        self.shard(self.before, {'V1': [self.network, own('A'), own('B', sourceObservationIds=['B', 'B2']), own('C'), own('D'), own('E')]})
        self.now = {'V1': [{**self.network, 'displayName': 'Nail', 'displayBrand': 'Nail', 'unitFloor': 'ชั้น 2 / ห้อง 233',
                            'corroboratingMembershipEvidence': [own('A')]}, own('A'),
                           own('B2', sourceObservationIds=['B2', 'B']), own('NEW')], 'V2': [own('C'), own('F', sourceObservationIds=['F', 'E'])]}
        self.change = {'removed': [{'id': 'research.TH.sport:02_STORES:D', 'venueId': 'V1', 'reason': 'closed'}],
                       'moved': [{'id': 'research.TH.sport:02_STORES:C', 'from': 'V1', 'to': 'V2'},
                                 {'id': 'research.TH.sport:02_STORES:E', 'from': 'V1', 'to': 'V2', 'joinedItem': 'research.TH.sport:02_STORES:F'}],
                       'rekeyed': [{'from': 'research.TH.sport:02_STORES:B', 'to': 'research.TH.sport:02_STORES:B2', 'venueId': 'V1'}]}
        self.reviewed = root / 'reviewed.json'
        self.reviewed.write_text(json.dumps({'memberships': [{'dataset': 'research.TH.nail', 'sourceRowKey': 'obs-1', 'venueIds': ['V1'], 'canonicalOutletIds': ['N1'],
                                                              **{k: v for k, v in proof.items() if k != 'sourceObservationId'}}]}))
        self.receipt = {'asOf': '2026-11-07', 'coverage': {'publishedListingItems': 6, 'requiredAdmittedSourceMemberships': 1}, 'publicRosterShardCount': 1,
                        'publicRosterSha256': sha((self.before / '00.json').read_bytes()), 'venueCoreSha256': sha(core),
                        'reviewedMembershipReceiptSha256': sha(self.reviewed.read_bytes()), 'builtFrom': {'publicRosterSha256': 'f' * 64}}
        self.write()

    def tearDown(self):
        self.tmp.cleanup()

    @staticmethod
    def shard(folder, venues):
        (folder / '00.json').write_text(json.dumps({'venues': {v: {'items': i} for v, i in venues.items()}}))

    def write(self):
        self.shard(self.data / 'tenants', self.now)
        (self.data / 'tenants' / 'build-report.json').write_text(json.dumps({'sheetsReadOn': '2026-12-25', 'linkedDatasets': {'research.TH.sport': {'refresh': self.change}}}))
        (self.data / 'tenant-coverage-audit.json').write_text(json.dumps(self.receipt))

    def run_script(self, *args):
        return subprocess.run([sys.executable, '-I', str(SCRIPT), '--previous-roster', str(self.before), '--data', str(self.data), '--reviewed', str(self.reviewed),
                               '--reason', 'sheets read again', *(args or ('--decision', 'pending'))], capture_output=True, text=True)

    def stops(self, why):
        self.write()
        result = self.run_script()
        self.assertNotEqual(result.returncode, 0)
        self.assertIn(why, result.stderr)
        self.assertEqual(json.loads((self.data / 'tenant-coverage-audit.json').read_text()), self.receipt, 'nothing is written when it stops')

    def test_a_refresh_that_accounts_for_every_item_is_named_and_says_that_no_audit_was_run(self):
        self.assertIn('--decision', self.run_script('--decision', ' ').stderr)
        result = self.run_script()
        self.assertEqual(result.returncode, 0, result.stderr)
        receipt = json.loads((self.data / 'tenant-coverage-audit.json').read_text())
        note = receipt['rosterRefresh']
        self.assertEqual(receipt['coverage'], self.receipt['coverage'], 'the audit keeps its own counts')
        self.assertTrue(note['statement'].startswith('No new audit was run. The coverage counts above are the audit\'s own, of 2026-11-07'))
        self.assertEqual(note['items'], {'audited': 6, 'previous': 6, 'now': 6})
        self.assertEqual(note['publishedItems'], {'otherStepsUnchanged': 1, 'kept': 1, 'keptUnderTheirLiveRow': 1, 'moved': 1, 'movedOntoAShopAlreadyListed': 1, 'removed': {'closed': 1}})
        self.assertEqual((note['newItems'], note['reviewedMembershipsFoundOnce'], note['decision']), (2, 1, 'pending'))
        self.assertEqual((note['auditedRosterSha256'], note['previousRosterSha256']), ('f' * 64, self.receipt['publicRosterSha256']))
        self.assertEqual(receipt['publicRosterSha256'], note['rosterSha256'])
        self.assertIn('already names', subprocess.run([sys.executable, '-I', str(SCRIPT), '--previous-roster', str(self.data / 'tenants'), '--data', str(self.data), '--decision', 'x',
                                                       '--reviewed', str(self.reviewed)], capture_output=True, text=True).stderr)

    def test_an_item_without_a_reason_stops(self):
        self.now['V1'] = [i for i in self.now['V1'] if i['sourceRowKey' if 'sourceRowKey' in i else 'id'] != 'A']
        self.stops('A at V1: gone, and the build report gives no reason')

    def test_a_lost_outlet_id_stops(self):
        self.now['V1'][2] = self.own('B2')
        self.stops("outlet ids ['B'] stand nowhere now")

    def test_an_item_of_another_step_may_only_gain_the_sheets_evidence(self):
        self.now['V1'][0] = {**self.now['V1'][0], 'brand': 'Other'}
        self.stops('an item of another step changed')

    def test_only_the_village_number_may_leave_the_unit_of_another_step(self):
        self.now['V1'][0] = {**self.now['V1'][0], 'unitFloor': 'ชั้น 3 / ห้อง 233'}
        self.stops('an item of another step changed')

    def test_a_reviewed_membership_that_is_gone_or_twice_stops(self):
        self.now['V1'].append({**self.network, 'id': 'research.TH.nail:02_STORES:N2'})
        self.stops('research.TH.nail/obs-1: occurs 2 times in public evidence')

    def test_a_new_item_of_another_step_stops(self):
        self.now['V2'].append({'id': 'research.TH.nail:02_STORES:N9', 'dataset': 'research.TH.nail', 'sourceRole': 'official_venue_directory'})
        self.stops('N9 at V2: new, and not from the refresh step')

    def test_another_core_or_another_previous_roster_stops(self):
        self.receipt['venueCoreSha256'] = '0' * 64
        self.stops('the venue core changed too')
        self.receipt['venueCoreSha256'] = sha((self.data / 'venues.json').read_bytes())
        self.receipt['publicRosterSha256'] = '0' * 64
        self.stops('is not the roster the coverage receipt names')


if __name__ == '__main__':
    unittest.main()
