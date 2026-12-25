#!/usr/bin/env python3
"""Build the lazy tenant roster without changing venue or aggregate counts.

The input is a reviewed interchange JSON: {meta: {asOf, ...}, observations: [...] }.
Each observation must carry accepted=true, venueIds and the source-qualified outlet id.
Original primary host links require primary=true. Additional official branch observations
must be primary=false with the explicit reviewed exact-host role and relationship basis;
ordinary candidate / supplemental observations never enter the roster. The extraction
receipt belongs with the research inputs; this public build stores only its content hash.
An optional logo manifest maps "dataset|brandId" to a local file and its recorded SHA-256.
MLA listings use a separate, dated public-membership gate; they never upgrade current
operation or the original registry graph. Explicitly matched existing outlets receive
corroborating evidence rather than a second displayed shop.
A linked research dataset (role dataset_accepted_host_link, e.g. research.TH.fitness) enters through its own gate:
the dataset's sheet of record accepted the branch as identical with and located in exactly one registry venue
(accepted_identity_and_located_in), its public source still lists it, and the published release it comes from is
pinned by commit and SHA-256 (scripts/link-dataset-tenants.py). It never changes venue cores or primary counts.
Research datasets of fifteen industries (role dataset_source_named_host_listing) enter through named_gate: the dataset's
official source lists the branch, its own sheet confirmed one registry venue for it, the row is a current source listing, and
the exported outlet tab is pinned by SHA-256 (scripts/link-research-tenants.py).
"""
import argparse
import hashlib
import json
import re
import sys
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path
from urllib.parse import parse_qs, urlparse

sys.path.insert(0, str(Path(__file__).resolve().parent))
from publication_filter import clean  # noqa: E402  (the last step: no contact data, no service address)

ROOT = Path(__file__).resolve().parent.parent
SHARDS = 32
PRIVATE = re.compile(r'(?:docs|drive)\.google\.com', re.I)
MLA_ROLE = 'mla_dated_public_tenant_listing'
OWNER_ROLE = 'owner_confirmed_tenant_state'
MLA_DATASET = 'research.MLA.PARC'
LINKED_ROLE = 'dataset_accepted_host_link'
LINKED_BASIS = 'research_sheet_accepted_identity_and_located_in_single_registry_venue'
LINKED_HOST_STATUS = 'accepted_identity_and_located_in'
LINKED_DATASETS = {'research.TH.fitness'}
LINKED_STATUSES = {'source_listed'}
# Research datasets (scripts/link-research-tenants.py): the dataset's official source lists the branch and its own sheet
# confirmed exactly one registry venue for it. Vocabularies are the datasets' own; anything else stays out.
NAMED_ROLE = 'dataset_source_named_host_listing'
NAMED_BASIS = 'research_dataset_official_source_explicit_host_label_unique_registry_alias_no_far_point_conflict'
NAMED_DATASETS = {'research.TH.sport', 'research.TH.apparel', 'research.TH.furniture', 'research.TH.pet',
                  'research.TH.massage_spa', 'research.TH.salon_barber', 'research.TH.nail',
                  'research.TH.beauty', 'research.TH.beauty_clinic', 'research.TH.playground', 'research.TH.car_service',
                  'research.TH.cinema_theatre', 'research.TH.hobby', 'research.TH.gold', 'research.TH.bank'}
# the result of scripts/review-candidate-hosts.py, written back to the sheets as their link status
REVIEWED_HOST_STATUS = 'candidate_confirmed_by_citymeter_review'
REVIEWED_JOIN_METHOD = 'official_label_unique_registry_name'
# The sheet confirmed the registry id by its own link status; its method column still tells the older, automatic join.
CONFIRMED_ID_METHOD = 'registry_id_confirmed_in_the_sheet'
NAMED_HOST_STATUSES = {'named_host_evidence_not_field_verified', 'source_named_host_not_field_verified',
                       'named_host_exact_or_curated_alias', 'source_explicit_named_host', 'source_qualified_named_host_identity',
                       'unique_registry_name_with_source_host_context', 'matched_exact_host_context',
                       'source_named_host_unique_canonical_alias', REVIEWED_HOST_STATUS,
                       'linked_primary_located_in_evidence', 'accepted_identity_and_located_in', 'source_supported_match',
                       'source_qualified_primary_host_identity', 'source_qualified_dated_host_identity',
                       'exact_host_primary_branch_evidence', 'exact_primary_consumer_host_unit',
                       'exact_named_host_via_07_and_RETAIL_VENUE_LINKS', 'host_venue_linked', 'host_identity_verified_no_selected_point',
                       'source_qualified_exact_named_hotel_retail_component', 'host_reference_checked'}
NAMED_JOIN_METHODS = {'source_named_host_unique_registry_match', 'reviewed_named_host_and_full_address',
                      'source_exact_named_host_registry_alias', 'source_exact_named_existing_registry_host_context',
                      'source_named_host_exact_or_curated_alias', 'source_explicit_host_label_normalized_exact_unique',
                      'source_explicit_host_alias_reviewed_against_registry', 'source_explicit_nested_host_alias_reviewed_parent_venue_only',
                      'source_explicit_host_normalized_exact_existing_context',
                      'explicit_primary_host_label_plus_unique_registry_name_province_and_postcode_agreement',
                      'unique_registry_name_with_source_host_context', 'matched_exact_host_context',
                      'source_named_host_unique_canonical_alias', REVIEWED_JOIN_METHOD, CONFIRMED_ID_METHOD}
NAMED_STATUSES = {'source_listed', 'source_listed_current_operation_not_field_verified', 'source_listed_current_operation_unconfirmed',
                  'source_listed_not_field_verified', 'source_listed_current_operation_unverified', 'publisher_OPEN_current_operation_unverified',
                  'source_listed_operation_unverified', 'publisher_listed_not_field_verified', 'source_listed_operation_not_field_verified',
                  # Bank: the bank's own locator, booking directory or website, or the Bank of Thailand's branch register
                  'listed_on_official_locator_not_field_verified', 'listed_on_official_booking_directory_not_field_verified',
                  'listed_on_official_directory_not_field_verified', 'listed_on_official_website_not_field_verified',
                  'official_locator_and_bot_registry_listed_not_field_verified', 'registry_listed_not_field_verified',
                  'official_locator_only_not_in_current_bot_registry_review', 'relocated_on_official_locator',
                  # Cinema and theatre: what the operator's or the venue's own page showed on the check date
                  'current_screening_observed', 'official_current_listing', 'official_current_facility', 'official_current_venue_listing',
                  'current_official_active_branch_listed', 'official_current_venue_roster_and_2026_programme',
                  'official_live_programme_2026_11_13', 'official_current_show_booking', 'official_current_show_and_booking_site',
                  'official_current_contact_and_booking_site', 'official_current_programme', 'official_current_november_2026_programme',
                  'official_current_screenings_2026_11_13', 'listed_no_current_screening_operation_unconfirmed'}
MLA_AUTHORITIES = {
    'google_business_profile_listing_observed_by_mla',
    'third_party_branch_directory_observed_by_mla',
    'official_merchant_branch_listing_observed_by_mla',
    'official_venue_directory_observed_by_mla',
    'public_named_host_directory_observed_by_mla',
}
ITEM_FIELDS = ('id', 'name', 'brand', 'brandId', 'dataset', 'branch', 'sourceUrl',
               'checkedOn', 'status', 'category', 'storeFormat', 'unitFloor',
               'evidenceStatus', 'statusSourceUrl', 'statusCheckedOn', 'role',
               'sourceRole', 'relationshipBasis', 'sourceDate', 'sourceSha256',
               'brandCrosswalkBasis', 'sourceObservationIds', 'sourceObservations',
               'sourceObservationCount', 'sourceBranchId', 'sourceIdRole',
               'physicalDistinctness', 'displayQualifier', 'identityStatus',
               'formatLogoKey', 'registeredChildVenueId', 'sourceGate', 'reconciledOn',
               'displayName', 'displayBrand', 'retailerRole', 'sourceStoreName',
               'representedBrands', 'displayIdentityBasis', 'sourceCorrectionBasis',
               'supersededSourceUrl', 'sourceCheckedOn', 'suppressManufacturerLogo',
               'hostIdentityStatus', 'membershipStatus', 'observedOn', 'sourceAuthority',
               'sourceArtifactKey', 'sourceRowKey', 'membershipEvidenceNote',
               'sourceCategoryL1', 'sourceCategoryL2', 'categoryVerificationStatus',
               'categoryConflict', 'latestListingRefreshOn', 'refreshIdentityBasis',
               'matchedSourceStoreIds', 'dedupeDisposition', 'identityNote',
               'ownerAssertionDate', 'aliases', 'parentBrand', 'brandFamilyOwnerReported',
               'replacesObservationId')


def digest(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def shard_of(value):
    h = 0x811c9dc5
    for b in str(value).encode('utf-8'):
        h = ((h ^ b) * 0x01000193) & 0xffffffff
    return h % SHARDS


def public_url(value):
    if not value or PRIVATE.search(str(value)):
        return None
    if any(c.isspace() for c in str(value)):
        return None
    u = urlparse(str(value))
    return str(value) if u.scheme in ('https', 'http') and u.netloc else None


def public_urls(value):
    values = value if isinstance(value, list) else [value]
    found = []
    for entry in values:
        for match in re.findall(r'https?://[^\s<>"\'|]+', str(entry or '')):
            url = public_url(match.rstrip(',;'))
            if url and url not in found:
                found.append(url)
    return found


def iso_date(value):
    if not isinstance(value, str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', value):
        return None
    try:
        return date.fromisoformat(value)
    except ValueError:
        return None


def public_membership_source(value):
    """Reject unscoped home/search pages; exact source scope is still a reviewed input fact."""
    url = public_url(value)
    if not url:
        return False
    parsed = urlparse(url)
    if parsed.username or parsed.password or not parsed.hostname:
        return False
    host = parsed.hostname.lower()
    if host in {'localhost', '127.0.0.1', '::1'} or host.endswith('.googleusercontent.com'):
        return False
    query = parse_qs(parsed.query)
    if host in {'google.com', 'www.google.com'}:
        if parsed.path.startswith('/search'):
            return False
        if parsed.path.startswith('/maps/search') and not query.get('query_place_id'):
            return False
    return bool(parsed.path.strip('/') or query.get('cid') or query.get('query_place_id') or query.get('place_id'))


def mla_gate(observation, as_of):
    """A dated directory membership is neither a movement promotion nor a present-open claim."""
    if observation.get('sourceRole') != MLA_ROLE or observation.get('dataset') != MLA_DATASET:
        return 'mla_source_role'
    if observation.get('accepted') is not True or observation.get('primary') is not False:
        return 'mla_not_accepted_dated_membership'
    if (observation.get('relationshipBasis') != 'mla_dated_public_branch_or_host_listing_exact_canonical_host'
            or observation.get('sourceGate') != 'public_branch_specific_source_and_dated_membership_observation_reconciled_to_canonical_venue'
            or observation.get('hostIdentityStatus') != 'exact_canonical_venue_verified'):
        return 'mla_host_evidence_gate'
    ids = observation.get('venueIds')
    if not isinstance(ids, list) or len(ids) != 1 or not isinstance(ids[0], str) or not ids[0].strip():
        return 'mla_single_exact_host_required'
    if observation.get('membershipStatus') not in {'source_listed_at_observation', 'dated_directory_listed'}:
        return 'mla_membership_not_observed'
    if observation.get('status') != 'dated_listing_current_operation_unconfirmed':
        return 'mla_operation_not_promoted'
    if observation.get('eventType') or observation.get('movementType'):
        return 'mla_event_not_membership'
    observed = iso_date(observation.get('observedOn'))
    source_date = iso_date(observation.get('sourceDate')) if observation.get('sourceDate') else None
    if not observed or observed > iso_date(as_of) or (observation.get('sourceDate') and not source_date) or (source_date and source_date > iso_date(as_of)):
        return 'mla_missing_or_invalid_observation_date'
    if (observation.get('sourceAuthority') not in MLA_AUTHORITIES
            or not public_membership_source(observation.get('sourceUrl'))
            or not re.fullmatch(r'[a-fA-F0-9]{64}', str(observation.get('sourceSha256') or ''))
            or not str(observation.get('sourceArtifactKey') or '').strip()
            or not str(observation.get('sourceRowKey') or '').strip()):
        return 'mla_public_source_provenance'
    matches = observation.get('matchedSourceStoreIds')
    if matches is not None and (not isinstance(matches, list) or len(matches) != 1 or not isinstance(matches[0], str)
                                or observation.get('dedupeDisposition') != 'corroborate_existing_outlet_do_not_append'):
        return 'mla_explicit_existing_outlet_match_required'
    return None


def owner_gate(observation, as_of):
    """A scoped owner assertion may establish membership without a public website claim."""
    if observation.get('accepted') is not True or observation.get('primary') is not False:
        return 'owner_not_accepted'
    if (observation.get('dataset') != MLA_DATASET
            or observation.get('sourceAuthority') != 'owner_direct_assertion'
            or observation.get('relationshipBasis') != 'owner_confirmed_scoped_identity_membership_or_state'
            or observation.get('sourceGate') != 'direct_owner_approved_fact_no_web_verification'
            or observation.get('hostIdentityStatus') != 'exact_canonical_venue_verified'):
        return 'owner_scoped_assertion_gate'
    ids = observation.get('venueIds')
    if not isinstance(ids, list) or len(ids) != 1 or not isinstance(ids[0], str) or not ids[0].strip():
        return 'owner_single_exact_host_required'
    asserted = iso_date(observation.get('ownerAssertionDate'))
    if (not asserted or asserted > iso_date(as_of)
            or observation.get('observedOn') != observation.get('ownerAssertionDate')
            or observation.get('sourceDate') != observation.get('ownerAssertionDate')
            or not re.fullmatch(r'[a-fA-F0-9]{64}', str(observation.get('sourceSha256') or ''))
            or not str(observation.get('sourceArtifactKey') or '').strip()
            or not str(observation.get('sourceRowKey') or '').strip()):
        return 'owner_missing_dated_assertion_provenance'
    if (observation.get('membershipStatus') not in {'owner_confirmed_tenant_membership', 'owner_alias_confirmed_prior_listing'}
            or observation.get('status') not in {'owner_reported_open', 'current_operation_unconfirmed'}
            or observation.get('eventType') or observation.get('movementType')):
        return 'owner_assertion_scope_not_current_membership'
    matches = observation.get('matchedSourceStoreIds')
    if matches is not None and (not isinstance(matches, list) or len(matches) != 1 or not isinstance(matches[0], str)
                                or observation.get('dedupeDisposition') != 'corroborate_existing_outlet_do_not_append'):
        return 'owner_explicit_existing_outlet_match_required'
    return None


def linked_gate(observation, as_of):
    """A branch that another CityMETER research dataset accepted as located in one registry venue."""
    if observation.get('accepted') is not True or observation.get('primary') is not False:
        return 'linked_not_accepted'
    if (observation.get('dataset') not in LINKED_DATASETS
            or observation.get('relationshipBasis') != LINKED_BASIS
            or observation.get('hostIdentityStatus') != LINKED_HOST_STATUS):
        return 'linked_host_evidence_gate'
    ids = observation.get('venueIds')
    if not isinstance(ids, list) or len(ids) != 1 or not isinstance(ids[0], str) or not ids[0].strip():
        return 'linked_single_exact_host_required'
    if observation.get('status') not in LINKED_STATUSES or observation.get('eventType') or observation.get('movementType'):
        return 'linked_not_current_source_listing'
    checked = iso_date(observation.get('checkedOn'))
    if not checked or checked > iso_date(as_of):
        return 'linked_missing_or_future_check_date'
    if (not public_url(observation.get('sourceUrl'))
            or not re.fullmatch(r'[a-fA-F0-9]{64}', str(observation.get('sourceSha256') or ''))
            or not str(observation.get('sourceArtifactKey') or '').strip()
            or not str(observation.get('sourceRowKey') or '').strip()):
        return 'linked_public_source_provenance'
    if observation.get('farPointConflict') is True:
        return 'linked_far_point_conflict'
    return None


def named_gate(observation, as_of):
    """A listing whose official source names the host and whose research sheet matched it to one registry venue."""
    if observation.get('accepted') is not True or observation.get('primary') is not False:
        return 'named_not_accepted'
    if (observation.get('dataset') not in NAMED_DATASETS or observation.get('sourceRole') != NAMED_ROLE
            or observation.get('relationshipBasis') != NAMED_BASIS
            or observation.get('hostIdentityStatus') not in NAMED_HOST_STATUSES
            or observation.get('sourceGate') not in NAMED_JOIN_METHODS):
        return 'named_host_evidence_gate'
    ids = observation.get('venueIds')
    if not isinstance(ids, list) or len(ids) != 1 or not isinstance(ids[0], str) or not ids[0].strip():
        return 'named_single_exact_host_required'
    if observation.get('status') not in NAMED_STATUSES or observation.get('eventType') or observation.get('movementType'):
        return 'named_not_current_source_listing'
    checked = iso_date(observation.get('checkedOn'))
    if not checked or checked > iso_date(as_of):
        return 'named_missing_or_future_check_date'
    if (not public_url(observation.get('sourceUrl'))
            or not re.fullmatch(r'[a-fA-F0-9]{64}', str(observation.get('sourceSha256') or ''))
            or not str(observation.get('sourceArtifactKey') or '').strip()
            or not str(observation.get('sourceRowKey') or '').strip()):
        return 'named_public_source_provenance'
    if observation.get('farPointConflict') is True:
        return 'named_far_point_conflict'
    return None


def current_listing_exclusion(observation):
    # Visibility holds stay explicit: a forecast month never releases a held listing.
    if observation.get('visibilityHold') is True or observation.get('publicExportEligible') is False:
        return 'held_or_not_public_export_eligible'
    if observation.get('status') in {'owner_reported_closed', 'owner_reported_not_yet_open',
                                    'closed_source_evidence', 'permanently_closed', 'opening_announced'}:
        return 'not_current_tenant_listing'
    return None


def clean_item(observation):
    item = {key: observation[key] for key in ITEM_FIELDS if observation.get(key) not in (None, '')}
    if not item.get('sourceRole') and observation.get('rosterRole'):
        item['sourceRole'] = observation['rosterRole']
    for key in ('id', 'name', 'dataset'):
        if not isinstance(item.get(key), str) or not item[key].strip():
            raise ValueError(f'missing tenant {key}')
    count = item.get('sourceObservationCount', 1)
    if not isinstance(count, int) or isinstance(count, bool) or count < 1:
        raise ValueError('sourceObservationCount must be a positive integer')
    for key in ('sourceObservationIds', 'sourceObservations'):
        if key in item and (not isinstance(item[key], list) or len(item[key]) != count):
            raise ValueError(f'{key} does not match sourceObservationCount')
    source_urls = public_urls(observation.get('sourceUrls', []))
    for url in public_urls(observation.get('sourceUrl')):
        if url not in source_urls:
            source_urls.append(url)
    item.pop('sourceUrl', None)
    if source_urls:
        item['sourceUrl'] = source_urls[0]
        item['sourceUrls'] = source_urls
    for key in ('statusSourceUrl',):
        if key in item:
            item[key] = next(iter(public_urls(item[key])), None)
            if item[key] is None:
                del item[key]
    if PRIVATE.search(json.dumps(item, ensure_ascii=False)):
        raise ValueError('private document reference in tenant item')
    return item


# Pictures that show contact data (scripts/withheld-logos.json): the shop shows its name, whatever a manifest says.
WITHHELD_LOGOS = frozenset(h for f in json.loads(Path(__file__).with_name('withheld-logos.json').read_text(encoding='utf-8'))['files']
                           for h in f['sha256'])


def verified_logo(record, root):
    if not record or record.get('sha256') in WITHHELD_LOGOS:
        return None
    file = record.get('file', '')
    if not isinstance(file, str) or not file.startswith('assets/tenant-logos/') or '..' in Path(file).parts:
        raise ValueError('tenant logo must be a local asset in assets/tenant-logos/')
    path = root / file
    if not path.is_file() or digest(path) != record.get('sha256'):
        raise ValueError(f'tenant logo bytes differ from recorded hash: {file}')
    result = {k: record[k] for k in ('file', 'sha256', 'mime', 'width', 'height', 'background') if record.get(k) is not None}
    if record.get('sourceUrl'):
        result['sourceUrl'] = public_url(record['sourceUrl'])
    return result


def build(payload, venue_file, logo_manifest=None, root=ROOT):
    document = json.loads(Path(venue_file).read_text())
    fields = document['meta']['coreFields']
    rows = [r if isinstance(r, dict) else dict(zip(fields, r)) for r in document['rows']]
    venues = {r['id']: r for r in rows}
    as_of = payload.get('meta', {}).get('asOf')
    if not iso_date(as_of):
        raise ValueError('input meta.asOf must be an ISO date')
    logos = logo_manifest or {}
    rosters = defaultdict(list)
    seen = set()
    omitted, datasets, status, source_roles = Counter(), Counter(), Counter(), Counter()
    input_rows = 0
    mla_counts, owner_counts = Counter(), Counter()
    # Resolve original/official outlets before explicit MLA corroboration, independent of input order.
    observations = sorted(payload.get('observations', []), key=lambda row: 2 if row.get('sourceRole') == OWNER_ROLE else 1 if row.get('sourceRole') == MLA_ROLE or row.get('dataset') == MLA_DATASET else 0)
    for observation in observations:
        input_rows += 1
        excluded = current_listing_exclusion(observation)
        if excluded:
            omitted[excluded] += 1
            continue
        is_owner = observation.get('sourceRole') == OWNER_ROLE
        owner_error = owner_gate(observation, as_of) if is_owner else None
        if owner_error:
            omitted[owner_error] += 1
            continue
        is_mla = not is_owner and (observation.get('sourceRole') == MLA_ROLE or observation.get('dataset') == MLA_DATASET)
        mla_error = mla_gate(observation, as_of) if is_mla else None
        if is_mla and mla_error:
            omitted[mla_error] += 1
            continue
        is_linked = not is_owner and not is_mla and observation.get('sourceRole') == LINKED_ROLE
        linked_error = linked_gate(observation, as_of) if is_linked else None
        if linked_error:
            omitted[linked_error] += 1
            continue
        original_primary = observation.get('primary') is True and not is_mla and not is_owner
        additional_official = (observation.get('primary') is False
                               and observation.get('sourceRole') == 'official_chain_exact_named_host_listing'
                               and observation.get('relationshipBasis') ==
                               'official_brand_or_host_directory_explicit_branch_venue_label_unique_canonical_alias_no_far_point_conflict'
                               and bool(public_urls(observation.get('sourceUrl'))))
        registered_grocery = (observation.get('primary') is False
                              and observation.get('sourceRole') == 'official_grocery_explicit_parent_host_listing'
                              and observation.get('sourceGate') ==
                              'official_named_branch_and_unit_house_address_agree_with_existing_Main_parent_identity'
                              and observation.get('relationshipBasis') ==
                              'official_branch_name_and_unit_address_agree_with_existing_Main_parent_venue_identity'
                              and bool(observation.get('registeredChildVenueId'))
                              and bool(public_urls(observation.get('sourceUrl'))))
        if observation.get('accepted') is not True or not (original_primary or additional_official or registered_grocery or is_mla or is_owner or is_linked):
            omitted['not_accepted_primary'] += 1
            continue
        item = clean_item(observation)
        key = item['id']
        if key in seen:
            raise ValueError(f'duplicate source-qualified observation id: {key}')
        seen.add(key)
        ids = observation.get('venueIds', [])
        if not isinstance(ids, list) or len(set(ids)) != len(ids) or not ids:
            raise ValueError(f'invalid accepted venue IDs: {key}')
        logo = (None if item.get('suppressManufacturerLogo') is True else
                verified_logo(logos.get(f"{item['dataset']}|{item.get('brandId', '')}"), root))
        if logo:
            item['logo'] = logo
        for venue_id in ids:
            if venue_id not in venues:
                omitted['host_outside_public_qualified_population'] += 1
                continue
            if (is_mla or is_owner) and observation.get('matchedSourceStoreIds'):
                target_id = observation['matchedSourceStoreIds'][0]
                target = next((existing for existing in rosters[venue_id] if existing['id'] == target_id), None)
                if target is None:
                    omitted['owner_existing_outlet_match_not_in_same_host' if is_owner else 'mla_existing_outlet_match_not_in_same_host'] += 1
                    continue
                # Preserve selected identity, status, logo and original source-card count.
                target.setdefault('corroboratingMembershipEvidence', []).append(dict(item))
                (owner_counts if is_owner else mla_counts)['corroboratingExistingListings'] += 1
                continue
            rosters[venue_id].append(dict(item))
            datasets[item['dataset']] += 1
            status[item.get('status', 'unknown')] += 1
            source_roles[item.get('sourceRole', 'unspecified')] += 1
            if is_mla:
                mla_counts['newDisplayedListings'] += 1
            if is_owner:
                owner_counts['newDisplayedListings'] += 1
    shards = [dict() for _ in range(SHARDS)]
    mismatches = []
    for venue_id, items in sorted(rosters.items()):
        # Source order is deterministic. The consumer applies the documented contextual rank.
        items.sort(key=lambda row: row['id'])
        source_count = sum(item.get('sourceObservationCount', 1) for item in items)
        shards[shard_of(venue_id)][venue_id] = {'observations': len(items),
                                             'sourceObservationCount': source_count, 'items': items}
        old_count = venues[venue_id].get('storeCount') or 0
        if old_count != len(items):
            mismatches.append({'venueId': venue_id, 'summaryObservations': old_count, 'rosterObservations': len(items)})
    meta = {'schemaVersion': '1', 'asOf': as_of, 'shards': SHARDS,
            'scope': 'verified_registry_tenant_observations',
            'population': 'reviewed source observations with accepted host identity',
            'entryGrain': 'displayed retailer listings; unresolved duplicate source cards grouped',
            'rankPolicyVersion': 'contextual-tenant-role-v1'}
    outputs = [{'meta': meta, 'venues': shard} for shard in shards]
    report = {'asOf': as_of, 'inputObservations': input_rows, 'eligibleSourceObservations': len(seen),
              'publishedVenueHosts': len(rosters), 'publishedObservations': sum(map(len, rosters.values())),
              'publishedItems': sum(map(len, rosters.values())),
              'publishedSourceObservations': sum(item.get('sourceObservationCount', 1) for items in rosters.values() for item in items),
              'datasets': dict(sorted(datasets.items())), 'statuses': dict(sorted(status.items())),
              'sourceRoles': dict(sorted(source_roles.items())),
              'mlaMembership': dict(mla_counts),
              'ownerAssertions': dict(owner_counts),
              'withLogo': sum(bool(item.get('logo')) for items in rosters.values() for item in items),
              'retailerIdentity': {
                  'manufacturerLogosSuppressed': sum(item.get('suppressManufacturerLogo') is True for items in rosters.values() for item in items),
                  'monoBrandRetailerNames': sum(item.get('retailerRole') == 'source_named_mono_brand_boutique_retailer' for items in rosters.values() for item in items),
                  'publicSourceCorrections': sum(bool(item.get('sourceCorrectionBasis')) for items in rosters.values() for item in items),
                  'scope': 'retailer identity display only; source IDs and source-observation counts retained',
              },
              'omitted': dict(omitted), 'summaryDifferences': mismatches, 'shards': SHARDS,
              'scope': meta['scope'],
              'limits': ['Source observations are a partial roster, not a current tenant census.',
                         'Source-listed status and closure conflicts remain separate from host identity.',
                         'Ranking is a contextual editorial priority, not measured visits, sales or footfall.',
                         'Dated MLA membership does not establish current operation; existing-outlet corroboration is evidence, not another displayed/source-card count.',
                         'Owner assertions are dated owner-reported facts, not new website or field verification; identity or host confirmation alone does not establish current opening.',
                         'Venue core rows and aggregate store counts are not rewritten by this build.']}
    return outputs, report


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--observations', required=True)
    ap.add_argument('--venues', default=str(ROOT / 'data/venues.json'))
    ap.add_argument('--logos', help='optional verified local tenant-logo manifest')
    ap.add_argument('--out', default=str(ROOT / 'data/tenants'))
    args = ap.parse_args()
    payload = json.loads(Path(args.observations).read_text())
    logos = json.loads(Path(args.logos).read_text()) if args.logos else {}
    outputs, report = build(payload, args.venues, logos)
    report['inputSha256'] = digest(args.observations)
    report['venueCoreSha256'] = digest(args.venues)
    if args.logos:
        report['logoManifestSha256'] = digest(args.logos)
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    for n, output in enumerate(outputs):
        (out / f'{n:02d}.json').write_text(json.dumps(clean(output, f'data/tenants/{n:02d}.json'), ensure_ascii=False, separators=(',', ':')) + '\n')
    (out / 'build-report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps({**{k: report[k] for k in ('publishedVenueHosts', 'publishedObservations', 'withLogo')},
                      'summaryDifferenceHosts': len(report['summaryDifferences'])}))


if __name__ == '__main__':
    main()
