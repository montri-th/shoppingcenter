#!/usr/bin/env python3
"""Refresh the listings of CityMETER research datasets whose own sheet links the branch to one registry venue.

  python3 -I scripts/link-research-tenants.py --exports <dir> --exported-on YYYY-MM-DD \
      [--crosswalk <R04_VENUE_CROSSWALK.csv>] [--review-log <csv>]

<dir>/<folder>/02_STORES.csv is the 02_STORES tab of each research master below (Bank: 02_VENUES.csv), exported as UTF-8 CSV
with its header row, plus 01_BRANDS.csv for the datasets whose sources are read by site, beauty/14_DATASET_MEMBERSHIP.csv and
apparel/17_CROSS_DATASET_LINKS.csv. A master that keeps a count level exports that column as `count_level`. The exports stay
outside this repository (internal working files); only their SHA-256, the export date and the derived public facts are
published.

A refresh, never a rebuild. The roster holds what several steps wrote; this one touches only its own items
(role dataset_source_named_host_listing) and its own evidence. Items and evidence of the other steps — accepted primary
records, the official venue network of 7 Nov 2026 (link-venue-network-tenants.py), dated memberships — stay as they are; a
remark that a sheet wrote behind a brand's name is only not shown (displayBrand), and a village number of the centre's
address leaves a unit text (“… / ห้อง 212 หมู่ที่ 9”).
  1. Every item already published is read again from its row. It leaves only for a reason, and the build report names it
     with that reason: the row is now closed, historical, held or a duplicate in its own sheet (`left_sheet`), or its link
     is contradicted (below). It moves when the sheet corrected its venue. It is keyed to its live row when the first row
     became an alias. Every other item stays, also one that the rules below would not take in today. A published row that is
     missing from an export stops the build.
  2. Rows not published yet enter through the gate.
  Running it again on the same exports changes nothing.

Link: always the id the sheet confirmed (`links`: the id column, its status column and the confirmed words), never a name.
candidate_confirmed_by_citymeter_review is this repository's own review written back to the sheet, not a second opinion: a new
row that rests on it must pass scripts/review-candidate-hosts.py again with the registry as it is today. And every link,
published or new, is read against its own label: when the label names another place — also by a longer name the registry
learned later — the row is not shown there (reason link_contradicted) and is listed in the review log for the sheet.

Gate for a new row (adapter vocabularies in ADAPTERS, build-tenant-data.py#named_gate): a current listing of its own sheet that
the dataset's own demo counts, in approved scope; an official source — the brand's, the operator's or the host's own; the
brand's own shop or counter, never a stockist, a pick-up point, a campaign counter, a dealer list, a payment or booking
partner's list, a business directory, a social page, a held, historical or announced row; one registry venue in data/venues.json;
a public link; its own point, when it has one, within FAR_M of the venue point or inside the venue's host footprint.

Unit (D23): one BRANCH — a shop or counter the official source lists as its own entry. A brand with two entries at one venue
(adidas Store and adidas Originals, a Men and a Women counter, a shop and a counter) is two branches; two sources describing the
same branch (same entry text, or the same floor from another publisher) are one branch with every outlet id kept
(sourceObservationIds). Across datasets and steps the same shop is one item too: matched by its outlet id, by the sheets' own
cross-dataset links, then by its brand on the same floor (or with no floor to tell). The later row's id, source and date stay on
the listed item as corroboratingMembershipEvidence.

Components: a shop in One Bangkok's Parade or The Storeys is shown at the counted retail parent, with the component's id kept
(registeredChildVenueId), as in link-venue-network-tenants.py.

Centre facilities (D22): the Pet rows that name a centre's own pet park are written to data/venue-amenities.json
(AMENITY_RULES), never to the roster.

Run after scripts/build-tenant-data.py and scripts/link-dataset-tenants.py on a full rebuild, or alone on the published roster;
then scripts/build-tenant-index.py. Venue cores never change.
"""
import argparse
import collections
import csv
import hashlib
import importlib.util
import json
import re
import sys
import unicodedata
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from contact_rule import link_contact  # noqa: E402
from publication_filter import clean  # noqa: E402  (the last step: no contact data, no service address)

ROOT = Path(__file__).resolve().parent.parent
MODEL = ROOT / 'js' / 'model.js'
spec = importlib.util.spec_from_file_location('tenant_builder', Path(__file__).with_name('build-tenant-data.py'))
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)
rspec = importlib.util.spec_from_file_location('host_review', Path(__file__).with_name('review-candidate-hosts.py'))
hosts = importlib.util.module_from_spec(rspec)
rspec.loader.exec_module(hosts)

FAR_M = hosts.FAR_M
PHONE = re.compile(r'(?:\+66|0)\s?\d[\d\s-]{6,}')
GOOGLE_PLACE = re.compile(r'google\.[a-z.]+/maps|maps\.app\.goo\.gl|goo\.gl/maps', re.I)
REVIEWED = builder.REVIEWED_HOST_STATUS
# Shops of these registered components are shown at the counted retail parent (as link-venue-network-tenants.py does).
COMPONENT_PUBLICATION_HOSTS = {
    'VN-88dbfd6362e923': 'SC-C0015',  # Parade
    'VN-4d6c8a6f3db541': 'SC-C0015',  # The Storeys
}


def any_of(*values):
    return frozenset(values)


def link(ids, status, *confirmed):
    """One link of a sheet: its id column, its status column and the words that say the sheet confirmed the id."""
    return {'ids': ids, 'status': status, 'confirmed': any_of(REVIEWED, *confirmed)}


def common(*confirmed):
    return link('common_retail_venue_ids', 'common_retail_venue_link_status', *confirmed)


COUNTED = any_of('R2', 'R3', 'R4', 'R5')    # count levels a master counts; R1 is held for review, R0 left out or closed

# One entry per dataset, in processing order: the narrower, more specific dataset first (Sport before Apparel keeps sports
# brands in Sport). `count` is the column in which the sheet says whether a row counts; `require` holds the words a new row
# must carry; `sites` lists the source types that count only on the brand's or a host's own site (`brands`: the brands tab
# names the brand's sites); `candidates` is where a sheet keeps an id it has not confirmed (read for the review log only).
ADAPTERS = {
    'research.TH.sport': {
        'folder': 'sport', 'title': 'CityMETER Sport Stores Thailand — Research Master 2026-11-03',
        'links': (common('named_host_evidence_not_field_verified'),),
        'count': 'count_level',
        'require': {
            'count_level': COUNTED,
            'scope_group': any_of('core_extended'),
            'record_count_status': any_of('active_source_candidate'),
            'record_role': any_of('retail_banner', 'retail_listing', 'host_counter_banner', 'brand_store_or_counter',
                                  'named_brand_department_counter', 'named_own_brand_store', 'counter_listing',
                                  'retail_stockist', 'corner_stockist'),
            'operating_status': any_of('source_listed_current_operation_not_field_verified',
                                       'source_listed_current_operation_unconfirmed', 'source_listed_not_field_verified'),
            'evidence_status': any_of('primary_listed'),
            'source_type': any_of('official_publisher_locator', 'official_locator_web_readback'),
        },
        'reject_nonblank': ('closure_source_conflict',),
        'reject': {'map_audit_status': any_of('primary_named_host_point_conflict', 'needs_primary_host_position_reconciliation',
                                              'publisher_card_target_mismatch')},
        'counter': lambda r: bool(re.search(r'counter|corner|concession', f"{r.get('record_role', '')} {r.get('store_format', '')}")),
    },
    'research.TH.apparel': {
        'folder': 'apparel', 'title': 'CityMETER Apparel Stores Thailand — Research Master 2026-11-03',
        # named_host_evidence_not_field_verified: the outlets the sheet shares with Sport, under their Sport ids
        'links': (common('source_named_host_not_field_verified', 'source_qualified_named_host_identity',
                         'source_qualified_primary_host_identity', 'source_qualified_dated_host_identity',
                         'named_host_evidence_not_field_verified'),),
        'count': 'count_level',
        'require': {
            'count_level': COUNTED,
            'scope_group': any_of('core_extended'),
            'record_role': any_of('retail_banner', 'host_counter_banner', 'brand_shop_or_counter_unresolved'),
            'operating_status': any_of('source_listed', 'source_listed_current_operation_unconfirmed', 'source_listed_not_field_verified',
                                       'source_listed_current_operation_unverified', 'source_listed_current_operation_not_field_verified',
                                       'publisher_OPEN_current_operation_unverified'),
            'evidence_status': any_of('official_publisher_listed', 'official_brand_locator', 'official_published_locator_observation',
                                      'primary_listed', 'official_publisher_listing_observation', 'official_brand_store_roster',
                                      'official_brand_location_detail', 'official_mall_directory_and_embedded_map_observation',
                                      'official_mall_directory', 'official_mall_directory_observation', 'official_venue_directory'),
        },
        'reject_nonblank': ('closure_source_conflict',),
        'reject': {'store_format': any_of('publisher_pomelo_store_pickup_listing')},
        'counter': lambda r: r.get('record_role') == 'host_counter_banner' or 'counter' in r.get('store_format', ''),
    },
    'research.TH.furniture': {
        'folder': 'furniture', 'title': 'CityMETER Furniture, DIY & Kitchenware Thailand — Research Master 2026-11-03',
        'links': (common('named_host_exact_or_curated_alias'),),
        'count': 'counting_status',
        'require': {
            'counting_status': any_of('source_listed_outlet'),
            'operating_status': any_of('source_listed', 'source_listed_operation_unverified'),
            'evidence_status': any_of('primary_listed'),
            'source_type': any_of('official_retailer_locator', 'official_mall_directory', 'official_host_directory',
                                  'official_retailer_publication'),
        },
        'sites': any_of('official_retailer_publication'),
        'reject_nonblank': ('closure_source_conflict',),
        'reject': {'store_format': any_of('pop_up')},
        'counter': lambda r: r.get('counting_status') == 'brand_counter' or 'counter' in r.get('store_format', ''),
    },
    'research.TH.pet': {
        'folder': 'pet', 'title': 'CityMETER Pet Thailand — Research Master 2026-11-04',
        'links': (common('source_explicit_named_host', 'exact_host_primary_branch_evidence'),),
        'count': 'count_role',
        'require': {
            'count_role': any_of('source_listed_outlet_candidate', 'source_listed_facility'),
            'operating_status': any_of('source_listed_not_field_verified', 'publisher_listed_not_field_verified',
                                       'source_listed_operation_not_field_verified'),
            'source_type': any_of('official_brand', 'official_host', 'official_web', 'official_venue', 'official_brand_account'),
            'scope_status': any_of('owner_approved_original', 'owner_approved_addition', 'authorized_research_followup',
                                   'authorized_portfolio_extension'),
        },
        'reject_nonblank': ('closure_source_conflict',),
        # A centre's own pet park is an amenity of the venue, not a shop inside it.
        'reject': {'store_format': any_of('shopping_centre_pet_amenity', 'host_dog_park')},
        'counter': lambda r: 'counter' in r.get('store_format', ''),
    },
    'research.TH.massage_spa': {
        'folder': 'massage_spa', 'title': 'CityMETER Massage, Spa & Onsen Thailand — Research Master 2026-11-03',
        'links': (common('source_qualified_named_host_identity', 'host_venue_linked', 'linked_primary_located_in_evidence',
                         'host_identity_verified_no_selected_point'),),
        'count': 'count_level',
        'require': {
            'count_level': COUNTED,
            'listing_status': any_of('source_listed'),
            'operating_status': any_of('source_listed'),
            'evidence_status': any_of('primary_listed'),
            'scope_group': any_of('core_extended', 'extension'),
        },
        'reject_nonblank': ('closure_source_conflict',),
        'reject': {},
        'counter': lambda r: False,
    },
    'research.TH.salon_barber': {
        'folder': 'salon_barber', 'title': 'CityMETER Salon & Barber Thailand — Research Master 2026-11-03',
        'links': (link('host_venue_id', 'host_join_status', 'unique_registry_name_with_source_host_context',
                       'matched_exact_host_context', 'exact_primary_consumer_host_unit'),),
        'count': 'operating_status',
        'require': {
            'operating_status': any_of('source_listed'),
            'evidence_status': any_of('source_listed_not_field_verified'),
            'scope_status': any_of('approved'),
            'location_context': any_of('inside_shopping_center'),
            'source_type': any_of('brand_locator', 'brand_website', 'official_brand_public_branch_content',
                                  'official_brand_or_linked_provider', 'official_brand', 'official_brand_contact',
                                  'official_brand_contact_page', 'official_brand_visible_locator_with_secondary_registered_address',
                                  'official_brand_line', 'official_brand_link_hub', 'official_mall_article', 'official_mall',
                                  'official_mall_directory', 'official_mall_listing', 'mall_directory', 'source_published_location'),
        },
        'sites': any_of('source_published_location'),
        'reject_nonblank': ('duplicate_review',),
        'reject': {},
        'counter': lambda r: False,
    },
    'research.TH.nail': {
        'folder': 'nail', 'title': 'CityMETER Nail, Manicure & Pedicure Thailand — Research Master 2026-11-03',
        'links': (link('host_venue_id', 'host_join_status', 'source_named_host_unique_canonical_alias',
                       'exact_primary_consumer_host_unit', 'exact_named_host_via_07_and_RETAIL_VENUE_LINKS'),),
        'count': 'source_observation_role',
        'require': {
            'source_observation_role': any_of('eligible_source_listing'),
            'operating_status': any_of('source_listed'),
            'scope_status': any_of('approved'),
            'evidence_status': any_of('official_mall_directory', 'official_mall_programme', 'official_brand_locator',
                                      'official_brand_contact', 'official_brand', 'official_brand_branch'),
        },
        'reject_nonblank': (),
        'reject': {},
        'counter': lambda r: False,
    },
    'research.TH.beauty': {
        'folder': 'beauty', 'title': 'CityMETER Beauty Stores Thailand — Research Master 2026-11-03',
        'links': (common('linked_primary_located_in_evidence', 'source_qualified_named_host_identity', 'accepted_identity_and_located_in'),),
        'candidates': ('common_retail_venue_candidate_ids', any_of('candidate_requires_confirmation')),
        'count': 'count_role',
        'require': {
            'count_role': any_of('count_source_pos_candidate'),
            'evidence_status': any_of('source_pos_candidate'),
            'operating_status': any_of('source_listed', 'source_listed_not_field_verified'),
            'scope_group': any_of('approved_core', 'approved_channel', 'research_extension'),
            'source_type': any_of('official_brand_locator', 'brand_locator', 'official_branch_contact_roster', 'brand_native_POS_detail',
                                  'official_brand_locator_consumer_api', 'official_brand_locator_webcache', 'official_brand_store_locator',
                                  'official_brand_locator_store_card', 'official_brand_locator_native_point_and_detail',
                                  'official_brand_explicit_counter_roster', 'brand_beauty_boutique_directory',
                                  'official_Thai_brand_operator_location_list', 'official_operator_brand_locator',
                                  'official_retail_group_locator', 'official_host_directory', 'official_mall_directory',
                                  'official_venue_directory', 'official_mall_store_detail_and_roster', 'official_mall_retail_tenant_detail',
                                  'official_venue_store_detail', 'mall_visible_tenant_roster_joined_poi'),
        },
        'reject_nonblank': ('closure_source_conflict',),
        # pharmacy-registry premises and pop-ups are the Pharmacy dataset's or temporary: never a beauty branch here
        'reject': {'store_format': any_of('registry_pharmacy_premises', 'pharmacy_source_listing', 'pop_up', 'pop_up_store', 'service_only',
                                          'appointment'),
                   'dedup_review_status': any_of('explicit_source_unit_conflict', 'current_publisher_closure_or_conflict_retained',
                                                 'primary_unit_conflict_retained', 'retail_gate_resolved_legacy_map_still_held')},
        'counter': lambda r: 'counter' in r.get('store_format', '').lower() or r.get('store_format') == 'Concession',
    },
    'research.TH.beauty_clinic': {
        'folder': 'beauty_clinic', 'title': 'CityMETER Beauty Clinic Thailand — Research Master 2026-11-04',
        'links': (common('source_supported_match', 'source_qualified_named_host_identity'),
                  link('citymeter_shopping_center_id', 'common_retail_venue_link_status', 'source_supported_match',
                       'source_qualified_named_host_identity')),
        'candidates': ('citymeter_shopping_center_id', any_of('source_supported_candidate')),
        'count': 'clinic_count_role',
        'require': {
            'clinic_count_role': any_of('include_source_listed_clinic_candidate'),
            'entity_class': any_of('medical_skin_clinic_candidate'),
            'operating_status': any_of('source_listed'),
        },
        'sites': 'all', 'brands': '01_BRANDS.csv',
        'reject_nonblank': ('closure_source_conflict',),
        'reject': {},
        'counter': lambda r: False,
    },
    'research.TH.playground': {
        'folder': 'playground', 'title': 'CityMETER Playground & Family Entertainment Thailand — Research Master 2026-11-04',
        'links': (common('host_venue_linked', 'source_qualified_named_host_identity', 'host_identity_verified_no_selected_point'),),
        'candidates': ('common_retail_venue_candidate_ids', any_of('exact_name_candidate')),
        'count': 'count_role',
        'require': {
            'count_role': any_of('source_qualified_outlet_candidate'),
            'operating_status': any_of('source_listed'),
            'evidence_status': any_of('source_listed_not_field_verified'),
            'scope_group': any_of('owner_approved', 'authorized_portfolio_extension', 'authorized_market_extension'),
        },
        'sites': 'all', 'brands': '01_BRANDS.csv',
        'reject_nonblank': ('closure_source_conflict',),
        'reject': {},
        'counter': lambda r: False,
    },
    'research.TH.car_service': {
        'folder': 'car_service', 'title': 'CityMETER Car Service Thailand — Research Master 2026-11-04',
        'links': (common('source_qualified_named_host_identity'),),
        'candidates': ('common_retail_venue_candidate_ids', any_of('candidate_not_selected')),
        'count': 'evidence_status',
        'require': {
            'evidence_status': any_of('source_listed'),
            'operating_status': any_of('source_listed_not_field_verified'),
            'scope_group': any_of('owner_approved', 'research_extension'),
            'source_listing_role': any_of('service_branch'),
        },
        'sites': 'all', 'brands': '01_BRANDS.csv',
        'reject_nonblank': ('closure_source_conflict',),
        'reject': {},
        'counter': lambda r: False,
    },
    'research.TH.cinema_theatre': {
        'folder': 'cinema_theatre', 'title': 'CityMETER Cinema and Theatre Thailand — Research Master 2026-11-13',
        'links': (common('host_venue_linked', 'host_identity_verified_no_selected_point'),),
        'count': 'count_role',
        'require': {
            'count_role': any_of('source_distinct_site_candidate'),
            'scope_group': any_of('owner_scope_approved'),
            'evidence_status': any_of('source_evidenced_research_record'),
            # current listings of the operator or the venue; a single past event, a held programme, a closure notice or an
            # inventory of another year is not one
            'operating_status': any_of('current_screening_observed', 'official_current_listing', 'official_current_facility',
                                       'official_current_venue_listing', 'current_official_active_branch_listed',
                                       'official_current_venue_roster_and_2026_programme', 'official_live_programme_2026_11_13',
                                       'official_current_show_booking', 'official_current_show_and_booking_site',
                                       'official_current_contact_and_booking_site', 'official_current_programme',
                                       'official_current_november_2026_programme', 'official_current_screenings_2026_11_13',
                                       'listed_no_current_screening_operation_unconfirmed'),
            'source_type': any_of('official_cinema_detail', 'official_operator_locator_browser_rendered', 'official_operator_and_host_site',
                                  'official_operator_site', 'official', 'self_published_brand_locator', 'primary_venue_or_institution',
                                  'venue_research_reference'),
        },
        'sites': any_of('self_published_brand_locator', 'venue_research_reference'),
        'reject_nonblank': ('closure_source_conflict',),
        'reject': {},
        'counter': lambda r: False,
    },
    'research.TH.hobby': {
        'folder': 'hobby', 'title': 'CityMETER Hobby Stores Thailand — Research Master 2026-11-05',
        'links': (common('source_qualified_named_host_identity', 'accepted_identity_and_located_in',
                         'source_qualified_exact_named_hotel_retail_component'),),
        'count': 'count_role',
        'require': {
            'count_role': any_of('source_pos_candidate'),
            'operating_status': any_of('source_listed'),
            'evidence_status': any_of('primary_listed', 'primary_listed_not_field_verified', 'primary_source_corroborated',
                                      'primary_host_corroborated', 'official_locator_identity_resolved',
                                      'current_primary_host_corroborated'),
            'source_type': any_of('official_retailer_locator', 'official_brand_locator', 'official_brand_CMS_locator',
                                  'official_brand_service_roster', 'official_brand_country_list_web_read',
                                  'official_brand_mobile_branch_locator', 'official_brand_locator_cached_web',
                                  'official_global_store_locator', 'official_brand_country_locator_api', 'official_operator_store_roster',
                                  'official_brand_store_detail', 'official_mall_directory', 'official_mall_native_tenant_directory',
                                  'official_host_directory', 'official_host_tenant_directory', 'official_host_public_directory_delivery',
                                  # read by site: the type names several kinds of publisher
                                  'official_brand_or_host', 'official_brand_or_host_directory', 'official_brand_or_host_search_excerpt',
                                  'official_mall_directory_or_editorial', 'official_franchisee_host_or_partner',
                                  'official_brand_network_mention', 'current_named_network_source',
                                  'named_retail_operator_or_partner_confirmation', 'reused_verified_research_master'),
        },
        'sites': any_of('official_brand_or_host', 'official_brand_or_host_directory', 'official_brand_or_host_search_excerpt',
                        'official_mall_directory_or_editorial', 'official_franchisee_host_or_partner', 'official_brand_network_mention',
                        'current_named_network_source', 'named_retail_operator_or_partner_confirmation', 'reused_verified_research_master'),
        'reject_nonblank': ('closure_source_conflict',),
        'reject': {'store_format': any_of('retail_shop_or_stockist_format_unresolved', 'registered_branch_requires_retail_verification',
                                          'pop_up'),
                   'scope_group': any_of('รอตรวจหลักฐาน')},
        'counter': lambda r: r.get('store_format') in ('department_counter', 'department_concept'),
    },
    'research.TH.gold': {
        'folder': 'gold', 'title': 'CityMETER Gold Shops Thailand — Research Master 2026-12-19',
        'links': (common('linked_primary_located_in_evidence', 'host_reference_checked'),),
        'count': 'counting_status',
        'require': {
            'counting_status': any_of('source_branch_observation', 'contact_location_only'),
            'operating_status': any_of('source_listed_not_field_verified'),
            'scope_group': any_of('core_gold_retail'),
            'evidence_status': any_of('official_locator_listed'),
            'source_type': any_of('official_brand_locator'),
        },
        'reject_nonblank': ('closure_source_conflict',),
        'reject': {},
        'counter': lambda r: False,
    },
    'research.TH.bank': {
        'folder': 'bank', 'title': 'CityMETER Bank Thailand — BOT Registry & Venue Research Master 2026-10-26', 'tab': '02_VENUES',
        'columns': {'outlet_id': 'venue_id', 'store_name': 'venue_name', 'store_format': 'venue_type', 'segment': 'category_th',
                    'venue': 'host_venue'},
        'links': (common('linked_primary_located_in_evidence', 'source_qualified_named_host_identity'),),
        'count': 'operating_status',
        'require': {
            'venue_type': any_of('branch', 'retail_loan_branch', 'business_service_center', 'international_trade_service_center',
                                 'head_office', 'regional_office', 'registered_or_head_office', 'head_office_and_branch', 'loan_office',
                                 'micro_sme_loan_center', 'wealth_service_center', 'service_center', 'office_service_unit'),
            'operating_status': any_of('listed_on_official_locator_not_field_verified',
                                       'listed_on_official_booking_directory_not_field_verified',
                                       'listed_on_official_directory_not_field_verified', 'listed_on_official_website_not_field_verified',
                                       'official_locator_and_bot_registry_listed_not_field_verified', 'registry_listed_not_field_verified',
                                       'official_locator_only_not_in_current_bot_registry_review', 'relocated_on_official_locator'),
            'registry_status': any_of('active'),
            'evidence_status': any_of('official_locator', 'official_branch_booking_directory', 'bot_current_branch_register',
                                      'official_locator_cached_web_reader', 'official_service_center_directory',
                                      'official_contact_page'),
        },
        'reject_nonblank': ('closure_source_conflict',),
        'reject': {},
        'counter': lambda r: False,
    },
}
ORDER = list(ADAPTERS)


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def brand_key(value):
    """Same as js/model.js#normalizeText (search key): NFKC, lower case, no spaces or the punctuation it drops.
    For display, search and the one-brand-once rule only — never a join for counting."""
    text = unicodedata.normalize('NFKC', str(value or '')).lower()
    return re.sub(r"[\s​'’\"`.,·\-–—/()]+", '', text)


def brand_names(value):
    """Every key a brand answers to: its whole name and, where a sheet writes two (“นายอินทร์ / Naiin”), each of them."""
    keys = {brand_key(value)}
    keys.update(k for k in map(brand_key, re.split(r'\s+/\s+', str(value or ''))) if len(k) > 2)
    return keys - {''}


def number(value):
    return hosts.number(value)


def iso(value):
    m = re.match(r'(\d{4}-\d{2}-\d{2})', str(value or ''))
    return m.group(1) if m else ''


def split_ids(value):
    return hosts.split_ids(value)


def branch_label(brand, name):
    """The branch without a leading brand name, '' when nothing is left (as link-dataset-tenants.py)."""
    brand, name = ' '.join(str(brand or '').split()), ' '.join(str(name or '').split())
    if not name or name.lower() == brand.lower():
        return ''
    out = name
    if brand and name.lower().startswith(brand.lower()):
        out = re.sub(r'^[\s\-–—:·|@,./]+', '', name[len(brand):])
    return ' '.join(out.split())


ROAD = re.compile(r'\b(?:road|rd\.?|street|st\.|soi|moo)\b|ถนน|ซอย|หมู่', re.I)
FLOOR = re.compile(r'\d|ชั้น|ห้อง|โซน|floor|level|ground|room|unit|zone|basement|^(?:G|M|LG|UG|B)F?$', re.I)


HOUSE_NUMBER = re.compile(r'\s*(?:ที่อยู่|สำนักงาน)?\s*(?<!ห้อง)(?<!ห้อง )เลขที่(?!ห้อง).*$')   # “… ที่อยู่เลขที่ 99 ถนน…”: the address and what follows
VILLAGE_NUMBER = re.compile(r'\s*หมู่(?:ที่)?\s?\d+(?!\d)')   # the centre's own address, not the shop's unit
NOT_A_FLOOR = re.compile(r'\s*[|;]\s*floor\s*(?:9[1-9]|\d{3,})(?!\d)', re.I)   # “G Floor; Floor 979”: the house number behind the floor
UNIT_NOTE = re.compile(r'rawtenantlabel|selector|leaflet|not stated|unknown', re.I)            # words of the sheet, not of the source


def clean_unit(value):
    """A short floor or unit label from the official source; never a phone number, an address or a note."""
    text = NOT_A_FLOOR.sub('', VILLAGE_NUMBER.sub('', ' '.join(re.sub(r'\([^)]*\)', ' ', str(value or '')).split()))).strip(' ,;')
    if HOUSE_NUMBER.search(text) or UNIT_NOTE.search(text):
        parts = [HOUSE_NUMBER.sub('', p).strip() for p in re.split(r'[|;]', text) if not UNIT_NOTE.search(p)]
        text = ' | '.join(p for p in parts if p)
    text = re.sub(r'\s*[|;,]?\s*ห้องเลขที่\s*$', '', text)   # “ห้องเลขที่” with no number behind it says nothing
    if (not text or len(text) > 32 or PHONE.search(text) or re.search(r'https?://', text)
            or ROAD.search(text) or not FLOOR.search(text)):
        return ''
    return text


def clean_label(value):
    """A branch name as the source writes it, without a telephone number or a street address behind a dash."""
    text = ' '.join(str(value or '').replace('\u200b', '').split())
    head, dash, tail = text.partition(' — ')
    if dash and ROAD.search(tail) and re.search(r'\d', tail):
        text = head
    return ' '.join(PHONE.sub(' ', text).split()).strip(' ,;|·—–-') if PHONE.search(text) else text


def clean_brand(value):
    """A brand's name without a remark on its network that a sheet wrote behind it (“เยาวราชสินทวี — เครือที่มีรายชื่อสาขา…”)."""
    text = ' '.join(str(value or '').split())
    return re.sub(r'\s+—\s+เครือที่.*$', '', text)


PASSING_WORD = re.compile(r'(?:utm_\w+|y_source|gclid|fbclid|gbraid|wbraid|gad_source|mc_[ce]id|nonce)=')


def plain_link(url):
    """The same address without the words that only track a visit and without a one-time token (they say nothing of the
    source, and one looks like the id of a private file)."""
    address, mark, fragment = url.partition('#')
    page, sign, query = address.partition('?')
    words = query.split('&')
    kept = [word for word in words if not PASSING_WORD.match(word)]
    if len(kept) == len(words):
        return url
    return page + (sign + '&'.join(kept) if kept else '') + mark + fragment


def official_url(value):
    url = builder.public_url(value)
    return plain_link(url) if url and not GOOGLE_PLACE.search(url) else None


def read_rows(path):
    raw = path.read_bytes()
    csv.field_size_limit(10 ** 9)
    return list(csv.DictReader(raw.decode('utf-8-sig').splitlines())), sha256(raw)


class Sheet:
    """One dataset's export: its rows (with the adapter's own column names), the rows by outlet id, its receipts."""

    def __init__(self, dataset, exports, exported_on):
        self.dataset, self.adapter, self.exported_on = dataset, ADAPTERS[dataset], exported_on
        folder = exports / self.adapter['folder']
        self.tab = self.adapter.get('tab', '02_STORES')
        path = folder / f'{self.tab}.csv'
        if not path.is_file():
            raise SystemExit(f'{path}: missing export')
        self.rows, self.sha = read_rows(path)
        self.files = {path.name: self.sha}
        for row in self.rows:
            for ours, theirs in self.adapter.get('columns', {}).items():
                row[ours] = row.get(theirs, '')
            row['outlet_id'] = (row.get('outlet_id') or row.get('source_observation_id') or '').strip()
        self.by_id = {row['outlet_id']: row for row in self.rows if row['outlet_id']}
        self.sites = {}
        brands = folder / self.adapter.get('brands', '-')
        if brands.is_file():
            self.sites = hosts.brand_domains(hosts.read_csv(brands))
            self.files[brands.name] = sha256(brands.read_bytes())


def confirmed(row, adapter, venues):
    """(ids the sheet confirmed, status word); ([], word) when it holds an id it has not confirmed, ([], '') without one."""
    held, found = '', None
    for l in adapter['links']:
        status, ids = (row.get(l['status']) or '').strip(), [v.replace('BCLHOST-', '') for v in split_ids(row.get(l['ids']))]
        if ids and status in l['confirmed']:
            if all(v in venues for v in ids):
                return ids, status
            found = found or (ids, status)
        elif ids:
            held = held or status or 'no_status'
    return found or ([], held)


def words(value):
    return set(re.split(r'[^a-z0-9]+', str(value or '').lower())) - {''}


def left_sheet(row, adapter):
    """Why a published row no longer stands in its own sheet: closed · duplicate · historical · held; '' when it stands.
    A temporary or scheduled closure and a conflict between sources are not a closure."""
    status, count = words(row.get('operating_status')), words(row.get(adapter['count']))
    if (status | words(row.get('registry_status'))) & {'closed', 'closure'} \
            and not status & {'temporary', 'temporarily', 'conflict', 'conflicts', 'scheduled'}:
        return 'closed'
    if count & {'duplicate', 'alias', 'nonadditive', 'nested'}:
        return 'duplicate'
    if 'historical' in status | count:
        return 'historical'
    return 'held' if (status | count) & {'held', 'hold', 'r1'} else ''


def eligibility(row, adapter):
    """The dataset's own vocabulary: '' when the row is a current, official listing that counts, else the reason."""
    for field, allowed in adapter['require'].items():
        if (row.get(field) or '').strip() not in allowed:
            return f'not_{field}'
    for field in adapter['reject_nonblank']:
        if (row.get(field) or '').strip():
            return f'{field}_recorded'
    for field, blocked in adapter['reject'].items():
        if (row.get(field) or '').strip() in blocked:
            return f'{field}_out_of_scope'
    return ''


def own_site(row, sheet, index):
    """False when a source type that several kinds of publisher share is not on the brand's or a host's own site."""
    by_site = sheet.adapter.get('sites')
    if not by_site or (by_site != 'all' and (row.get('source_type') or '').strip() not in by_site):
        return True
    sites = sheet.sites.get((row.get('brand_id') or '').strip(), set())
    return bool(hosts.official_source(row.get('source_url'), sites, index.host_domains, row.get('brand_name')))


def observation(row, sheet, vid, status):
    """One row as the roster shows it, linked to the registry venue its sheet confirmed."""
    adapter, dataset, outlet = sheet.adapter, sheet.dataset, row['outlet_id']
    url, status_url = official_url(row.get('source_url')), official_url(row.get('status_source_url'))
    brand, store = clean_brand(row.get('brand_name')), clean_label(row.get('store_name'))
    branch = branch_label(brand, store)
    method = (row.get('host_join_method') or row.get('host_join_status') or '').strip()
    gate = builder.REVIEWED_JOIN_METHOD if status == REVIEWED else method if method in builder.NAMED_JOIN_METHODS else builder.CONFIRMED_ID_METHOD
    return {
        'id': f'{dataset}:{sheet.tab}:{outlet}', 'name': f'{brand} · {branch}' if branch else brand,
        'brand': brand, 'brandId': (row.get('brand_id') or '').strip(), 'dataset': dataset, 'branch': branch,
        'sourceStoreName': store, 'checkedOn': iso(row.get('checked_on')), 'status': (row.get('operating_status') or '').strip(),
        'category': ' '.join((row.get('segment') or '').split()), 'storeFormat': (row.get('store_format') or '').strip(),
        'unitFloor': clean_unit(row.get('unit_floor')), 'evidenceStatus': (row.get('evidence_status') or '').strip(),
        'sourceUrl': url, 'sourceUrls': [url] if url else [],
        **({'statusSourceUrl': status_url, 'statusCheckedOn': iso(row.get('status_checked_on')) or iso(row.get('checked_on'))}
           if status_url and status_url != url else {}),
        'sourceRole': builder.NAMED_ROLE, 'relationshipBasis': builder.NAMED_BASIS,
        'hostIdentityStatus': status, 'sourceGate': gate,
        'sourceArtifactKey': f'{adapter["title"]} · {sheet.tab} export {sheet.exported_on}', 'sourceSha256': sheet.sha,
        'sourceRowKey': outlet, 'accepted': True, 'primary': False, 'venueIds': [vid],
        **({'displayQualifier': 'เคาน์เตอร์'} if adapter['counter'](row) else {}),
        '_canonical': (row.get('canonical_outlet_id') or '').strip(),
    }


def settled_by_point(row, vid, index):
    """What the item says when its label names another place and only the shop's own point at the venue speaks for the link."""
    other = index.contradiction({**row, 'latitude': '', 'longitude': ''}, vid, MODEL)
    if not other or other.startswith('province'):
        return ''
    _, metres = index.point_check((number(row.get('latitude')), number(row.get('longitude'))), vid)
    return f'own point {metres} m from the venue · label also names {other}'


# The review's reasons that only say the label does not name the venue: the shop's own point at the venue answers them.
UNNAMED = any_of('no_registry_host_name_in_label', 'part_of_a_longer_name', 'chain_name_only')


def new_observation(row, sheet, venues, index, log):
    """(observation, '') for a row that passes the gate, else (None, reason); (None, '') for a row without a registry id."""
    adapter = sheet.adapter
    ids, status = confirmed(row, adapter, venues)
    if not ids:
        return None, 'host_link_not_confirmed' if status else ''
    reason = left_sheet(row, adapter) or eligibility(row, adapter)
    if reason:
        return None, reason
    if not own_site(row, sheet, index):
        return None, 'source_not_official'
    if not row['outlet_id']:
        return None, 'no_outlet_id'
    if len(ids) != 1:
        return None, 'not_single_registry_venue'
    vid = ids[0]
    url = official_url(row.get('source_url'))
    if not url:
        return None, 'no_official_public_source_url'
    if link_contact(re.sub('^http:', 'https:', url)) in ('line_id', 'account_handle'):
        return None, 'source_is_an_account_page'            # a LINE page or an account is not published, so nothing would show
    if vid not in venues:
        return None, 'host_outside_public_qualified_population'
    against = index.contradiction(row, vid, MODEL)
    if against:
        log.append((sheet.dataset, row, vid, 'not_added', 'link_contradicted', against))
        return None, 'link_contradicted'
    found = observation(row, sheet, vid, status)
    note = settled_by_point(row, vid, index)
    if note:
        found['identityNote'] = note
    near, metres = index.point_check((number(row.get('latitude')), number(row.get('longitude'))), vid)
    if status == REVIEWED:
        decision, why, evidence = hosts.review(row, vid, index, sheet.sites, MODEL, official_by_type=True)
        if decision != 'accepted' and metres is not None and near and why in UNNAMED:
            decision, evidence = 'accepted', f'own point {metres} m from the venue · label not a registry name'
        if decision != 'accepted':
            log.append((sheet.dataset, row, vid, 'not_added', why, evidence))
            return None, 'review_not_reproduced'
        found['identityNote'] = evidence
    found['farPointConflict'] = not near
    return found, builder.named_gate(found, sheet.exported_on) or ''


FLOOR_RE = (re.compile(r'(?:ชั้น|floor|fl\.?|level)\s*([0-9]{1,2}|g|m|lg|ug|b[0-9]?)\b', re.I),
            re.compile(r'\b([0-9]{1,2})(?:st|nd|rd|th)?\s*(?:/f|floor|fl\b)', re.I),
            re.compile(r'\b(?:l)([0-9]{1,2})\b', re.I),
            re.compile(r'^\s*([0-9]{1,2}|g|m|lg|ug|b[0-9]?)\s*(?:$|[^0-9a-z])', re.I))
QUALIFIERS = ('men', 'women', 'woman', 'kids', 'originals', 'counter', 'shop', 'outlet', 'atrium', 'multilabel', 'boutique',
              'ผู้ชาย', 'ผู้หญิง', 'เด็ก', 'เคาน์เตอร์')


def floor_key(observation):
    """The floor the source gives for a branch ('2', 'g', 'm', 'b1' …), '' when it gives none."""
    for text in (observation.get('unitFloor'), observation.get('sourceStoreName')):
        for pattern in FLOOR_RE:
            m = pattern.search(str(text or ''))
            if m:
                return m.group(1).lower()
    return ''


def entry_text(observation):
    """The entry as the publisher writes it, without the brand's own name (“GENTLEWOMAN Emsphere” and “EMSPHERE” are one)."""
    return branch_label(observation.get('brand'), observation.get('sourceStoreName'))


def qualifiers(observation):
    text = entry_text(observation).lower()
    return frozenset(q for q in QUALIFIERS if re.search(rf'(?<![a-z]){re.escape(q)}(?![a-z])', text))


def same_branch(a, b):
    """True when two observations of one brand at one venue describe the same shop (D23)."""
    if a['sourceRowKey'] == b['sourceRowKey']:
        return True
    fa, fb = floor_key(a), floor_key(b)
    floors_agree = not fa or not fb or fa == fb
    if hosts.domain(a['sourceUrl']) == hosts.domain(b['sourceUrl']):
        # one publisher lists distinct entries for distinct branches; the same entry twice is one branch
        return hosts.norm(entry_text(a)) == hosts.norm(entry_text(b)) and floors_agree
    return floors_agree and qualifiers(a) == qualifiers(b)


def branches(group):
    """Cluster one dataset's observations of one brand at one venue into branches."""
    clusters = []
    for o in sorted(group, key=lambda o: o['id']):
        for c in clusters:
            if any(same_branch(o, p) for p in c):
                c.append(o)
                break
        else:
            clusters.append([o])
    return clusters


def merged(cluster):
    first = {k: v for k, v in cluster[0].items() if not k.startswith('_')}
    if len(cluster) > 1:
        first['sourceObservationCount'] = len(cluster)
        first['sourceObservationIds'] = [o['sourceRowKey'] for o in cluster]
        urls = []
        for o in cluster:
            for url in o['sourceUrls']:
                if url not in urls:
                    urls.append(url)
        first['sourceUrls'] = urls
        units = [o['unitFloor'] for o in cluster if o.get('unitFloor')]
        first['unitFloor'] = ' · '.join(dict.fromkeys(units)) if units else ''
    return first


def corroboration(cluster, basis):
    """A shop another dataset or step already lists: the row's own ids, source and date, kept on the listed item."""
    first = cluster[0]
    note = {key: first.get(key) for key in ('id', 'dataset', 'brand', 'brandId', 'sourceRowKey', 'checkedOn', 'sourceUrl', 'sourceRole',
                                            'hostIdentityStatus', 'registeredChildVenueId')}
    if len(cluster) > 1:
        note.update(sourceObservationIds=[o['sourceRowKey'] for o in cluster], sourceObservationCount=len(cluster))
    note.update(dedupeDisposition='corroborate_existing_outlet_do_not_append', brandCrosswalkBasis=basis)
    return {k: v for k, v in note.items() if v not in (None, '')}


def is_own(item):
    return item.get('sourceRole') == builder.NAMED_ROLE and item.get('dataset') in ADAPTERS


def own_rows(item):
    """The outlet ids of one of this script's items, the row it is keyed to first."""
    return list(dict.fromkeys([item['sourceRowKey'], *(item.get('sourceObservationIds') or [])]))


def outlets(item):
    """(dataset, outlet id) of every row an item stands for, the evidence of other steps included."""
    ids = {item['id'].rsplit(':', 1)[-1], *(item.get('sourceObservationIds') or []), *(item.get('matchedSourceStoreIds') or [])}
    found = {(item.get('dataset'), x) for x in ids}
    for nested in item.get('corroboratingMembershipEvidence') or []:
        found |= outlets(nested)
    return found


# Centre facilities (D22: a pet-friendly filter from the Pet dataset). A centre's own pet park is not a shop inside it, so the
# Pet adapter rejects those rows from the roster; they become a fact of the venue instead, with the dataset's own confirmed
# link, the official host source (or the owner's report, labelled as such) and its date.
AMENITY_RULES = {
    'research.TH.pet': {
        'kind': 'pet-area',
        'store_format': any_of('shopping_centre_pet_amenity', 'host_dog_park'),
        'basis': {'publisher_listed_not_field_verified': 'official_host', 'owner_reported_service': 'owner_reported'},
    },
}


def amenities(sheets, venues, exported_on):
    """venue id → facilities, from the rows each AMENITY_RULES dataset names as a centre facility of one venue."""
    out, counts = collections.defaultdict(list), collections.Counter()
    for dataset, rule in AMENITY_RULES.items():
        sheet = sheets[dataset]
        for row in sheet.rows:
            if (row.get('store_format') or '').strip() not in rule['store_format']:
                continue
            ids, _ = confirmed(row, sheet.adapter, venues)
            basis = rule['basis'].get((row.get('operating_status') or '').strip())
            url, checked = official_url(row.get('source_url')), iso(row.get('checked_on'))
            if len(ids) != 1 or ids[0] not in venues or not basis or not url or not checked or checked > exported_on:
                counts['held'] += 1
                continue
            name = ' '.join((row.get('brand_name') or '').split()).split(' — ')[0]
            out[ids[0]].append({'kind': rule['kind'], 'name': name, 'sourceUrl': url, 'checkedOn': checked, 'basis': basis,
                                'dataset': dataset, 'sourceRowKey': row['outlet_id'], 'sourceSha256': sheet.sha})
            counts['published'] += 1
    return {vid: sorted(xs, key=lambda x: (x['kind'], x['name'])) for vid, xs in sorted(out.items())}, dict(counts)


def cross_dataset_links(exports, sheets):
    """(dataset, outlet) → the outlets of other datasets its own sheet says are the same shop, and the receipts of both tabs:
    Apparel's 17_CROSS_DATASET_LINKS (Sport and Luxury outlets) and Beauty's 14_DATASET_MEMBERSHIP (Luxury and Pharmacy outlets,
    shared canonical ids, never additive)."""
    links = collections.defaultdict(set)
    path = exports / 'apparel' / '17_CROSS_DATASET_LINKS.csv'
    if not path.is_file():
        raise SystemExit(f'{path}: missing (Apparel cross-dataset links are required to avoid double listings)')
    rows, sheets['research.TH.apparel'].files[path.name] = read_rows(path)
    for r in rows:
        if r.get('entity_type') == 'outlet_candidate' and r.get('source_dataset_id') in ('research.TH.sport', 'research.TH.luxury') \
                and r.get('apparel_entity_id', '').strip():
            links[('research.TH.apparel', r['apparel_entity_id'].strip())].add((r['source_dataset_id'], (r.get('source_entity_id') or '').strip()))
    path = exports / 'beauty' / '14_DATASET_MEMBERSHIP.csv'
    if path.is_file():
        rows, sheets['research.TH.beauty'].files[path.name] = read_rows(path)
        for r in rows:
            if r.get('dataset_id') in ('research.TH.luxury', 'research.TH.pharmacy'):
                key = ('research.TH.beauty', (r.get('canonical_outlet_id') or '').strip())
                links[key].update((r['dataset_id'], x) for x in split_ids(r.get('external_outlet_ids')) or [key[1]])
    return links


def load_details(details_dir):
    """Venue websites from the detail shards (the host's own domain counts as an official source)."""
    sites = {}
    for path in sorted(Path(details_dir).glob('*.json')):
        for vid, rec in json.loads(path.read_text()).get('venues', {}).items():
            if rec.get('website'):
                sites[vid] = rec['website']
    return sites


def publication_host(vid, venues):
    """The venue a shop is shown at: the counted parent for a shop of a component, else the venue itself."""
    home = COMPONENT_PUBLICATION_HOSTS.get(vid, vid)
    return home if home in venues else vid


def in_component(found, child, venues):
    """A shop shown at the parent keeps its component: the id, and the name before the floor."""
    label = venues[child].get('nameEn') or venues[child].get('name') or child
    found.update(registeredChildVenueId=child, unitFloor=' | '.join(x for x in (label, found['unitFloor']) if x))


def standing_items(rosters, sheets, venues, index, log):
    """Read every item this script published again from its rows. → (venue → {item id: observations}, published items by id,
    [(venue, observations, receipt)] of the items whose venue the sheet corrected, receipts per dataset)."""
    own, published, movers = collections.defaultdict(dict), {}, []
    receipts = {d: {'before': 0, 'kept': 0, 'removed': [], 'moved': [], 'rekeyed': [], 'outsideCountRule': [], 'linkNotConfirmed': []} for d in ORDER}
    for vid, items in sorted(rosters.items()):
        for item in items:
            if not is_own(item):
                continue
            sheet, note = sheets[item['dataset']], receipts[item['dataset']]
            note['before'] += 1
            ids = own_rows(item)
            missing = [x for x in ids if x not in sheet.by_id]
            if missing:
                raise SystemExit(f'{item["dataset"]}: published row {missing[0]} is not in the export of {sheet.exported_on}; check the '
                                 'export (or the sheet) before anything is taken off the page')
            rows = [sheet.by_id[x] for x in ids]
            why = [left_sheet(r, sheet.adapter) for r in rows]
            live = [r for r, reason in zip(rows, why) if not reason]
            shown = {'id': item['id'], 'name': item['name'], 'venueId': vid}
            if not live:
                note['removed'].append({**shown, 'reason': why[0]})
                continue
            row = live[0]
            linked, status = confirmed(row, sheet.adapter, venues)
            settled = len(linked) == 1 and linked[0] in venues
            if not settled:
                note['linkNotConfirmed'].append(shown)
            place = linked[0] if settled else vid
            against = index.contradiction(row, place, MODEL)
            if against:
                note['removed'].append({**shown, 'reason': 'link_contradicted', 'labelNames': against})
                log.append((sheet.dataset, row, place, 'taken_off', 'link_contradicted', against))
                continue
            home = publication_host(place, venues)
            aliases = [r for r, reason in zip(rows, why) if reason]
            observations = [observation(r, sheet, place, status if settled else item['hostIdentityStatus']) for r in [*live, *aliases]]
            for o in observations[len(live):]:              # an alias keeps its id on the item, nothing else
                o.update(sourceUrls=[], unitFloor='')
            first = observations[0]
            if not first['sourceUrl']:
                first.update(sourceUrl=item.get('sourceUrl'), sourceUrls=item.get('sourceUrls') or [])
            if not builder.iso_date(first['checkedOn']):
                first['checkedOn'] = item['checkedOn']
            reading = settled_by_point(row, place, index) or (first['hostIdentityStatus'] == REVIEWED and item.get('identityNote'))
            if reading:
                first['identityNote'] = reading
            if place != home:
                in_component(first, place, venues)
            error = builder.named_gate({**first, 'farPointConflict': False}, sheet.exported_on)
            if error:
                raise SystemExit(f'{item["id"]} at {vid}: the published item no longer reads as a listing ({error}); extend the vocabulary '
                                 'or decide on the row')
            if first['id'] != item['id']:
                note['rekeyed'].append({'from': item['id'], 'to': first['id'], 'venueId': home})
            counts = (row.get(sheet.adapter['count']) or '').strip()
            if counts not in sheet.adapter['require'][sheet.adapter['count']]:
                note['outsideCountRule'].append({**shown, 'venueId': home, 'count': counts})
            note['kept'] += 1
            published[(home, first['id'])] = item
            if home == vid:
                own[home][first['id']] = observations
            else:
                note['moved'].append({'id': first['id'], 'name': item['name'], 'from': vid, 'to': home,
                                      'why': 'venue_corrected_in_the_sheet'})
                movers.append((home, observations, note['moved'][-1]))
    return own, published, movers, receipts


def as_observation(item):
    """A listed item of another step, as far as same_branch() reads one."""
    return {'brand': item.get('brand'), 'sourceRowKey': item['id'].rsplit(':', 1)[-1], 'sourceUrl': item.get('sourceUrl') or item.get('sourceSite') or '',
            'sourceStoreName': item.get('sourceStoreName') or item.get('branch') or item.get('name'), 'unitFloor': item.get('unitFloor')}


class Roster:
    """The items of every venue while a refresh runs: the other steps' items as they are, this script's as observations."""

    def __init__(self, rosters, own):
        self.others = {}
        for vid, items in rosters.items():
            kept = []
            for item in items:
                if is_own(item):
                    continue
                evidence = [x for x in item.get('corroboratingMembershipEvidence') or [] if not is_own(x)]
                item = {k: v for k, v in item.items() if k != 'corroboratingMembershipEvidence' or evidence}
                if clean_brand(item.get('brand')) != (item.get('brand') or ''):
                    # another step's item: the remark is not shown, the record keeps its brand
                    item = {**item, 'displayName': clean_brand(item['brand']), 'displayBrand': clean_brand(item['brand'])}
                if VILLAGE_NUMBER.search(item.get('unitFloor') or ''):
                    item = {**item, 'unitFloor': VILLAGE_NUMBER.sub('', item['unitFloor']).strip()}
                kept.append({**item, 'corroboratingMembershipEvidence': evidence} if evidence else item)
            self.others[vid] = kept
        self.own, self.evidence = own, collections.defaultdict(list)

    def shown(self, dataset):
        """Outlet ids of a dataset that an item, or another step's evidence, already stands for."""
        ids = {x for items in self.others.values() for item in items for d, x in outlets(item) if d == dataset}
        return ids | {o['sourceRowKey'] for items in self.own.values() for group in items.values() for o in group if o['dataset'] == dataset}

    def items(self, vid):
        """(item id, dataset, brand, observations, outlets) of everything listed at a venue."""
        for item in self.others.get(vid, []):
            yield item['id'], item['dataset'], item.get('displayBrand') or item.get('brand') or item.get('name'), [as_observation(item)], outlets(item)
        for key, group in self.own.get(vid, {}).items():
            yield key, group[0]['dataset'], group[0]['brand'], group, {(o['dataset'], o['sourceRowKey']) for o in group}

    def place(self, vid, clusters, dataset, links):
        """Put one brand's branches at one venue: each on the item that already lists the shop, or as an item of its own.
        → [(how, item id)]: `joined` an item of the same dataset, kept as `evidence` on another item, or `added`."""
        listed, taken, left, done = list(self.items(vid)), set(), [], []
        names = brand_names(clusters[0][0]['brand'])

        def corroborate(cluster, item, basis):
            taken.add(item)
            self.evidence[(vid, item)].append(corroboration(cluster, basis))
            done.append(('evidence', item))

        for cluster in clusters:
            ids = {o['sourceRowKey'] for o in cluster}
            related = set().union(*(links.get((dataset, x), set()) for x in ids | {o['_canonical'] for o in cluster if o['_canonical']}))
            same = next((x for x in listed if x[1] == dataset and names & brand_names(x[2])
                         and any(same_branch(o, p) for o in cluster for p in x[3])), None)
            by_id = next((x for x in listed if x[1] != dataset and {i for _, i in x[4]} & ids), None)
            by_link = next((x for x in listed if x[4] & related), None)
            if same and same[0] in self.own.get(vid, {}):
                self.own[vid][same[0]].extend(cluster)
                done.append(('joined', same[0]))
            elif same and {(dataset, x) for x in ids} <= same[4]:
                done.append(('joined', same[0]))            # another step's item already stands for these rows
            elif same or by_id or by_link:
                corroborate(cluster, (same or by_id or by_link)[0],
                            'same_branch_of_the_dataset' if same else 'same_outlet_id' if by_id else 'cross_dataset_link')
            else:
                left.append(cluster)
        # By brand and floor: each listed item stands for one branch of the brand, so a second branch needs another floor.
        others = [x for x in listed if x[1] != dataset and names & brand_names(x[2])]
        for exact in (True, False):
            for cluster in list(left):
                floor = next((floor_key(o) for o in cluster if floor_key(o)), '')
                for item, _, _, group, _ in others:
                    known = next((floor_key(o) for o in group if floor_key(o)), '')
                    if item not in taken and ((floor and floor == known) if exact else (not floor or not known)):
                        corroborate(cluster, item, 'same_brand_same_floor' if exact else 'same_brand_no_floor_to_tell')
                        left.remove(cluster)
                        break
        for cluster in left:
            self.own[vid][cluster[0]['id']] = cluster
            done.append(('added', cluster[0]['id']))
        return done

    def build(self, published, logos):
        """venue → items as they are written: every item with its evidence, sorted by id."""
        out, self.withheld = {}, collections.defaultdict(list)
        for vid in sorted({*self.others, *self.own}):
            items = [dict(x) for x in self.others.get(vid, [])]
            for key, group in self.own.get(vid, {}).items():
                item, before = builder.clean_item(merged(group)), published.get((vid, key), {})
                # The brand's own logo when its bytes match the sheet (scripts/collect-research-logos.py, verified again here).
                logo = builder.verified_logo(logos.get(f"{item['dataset']}|{item.get('brandId', '')}"), ROOT) or before.get('logo')
                if (logo or {}).get('sha256') in builder.WITHHELD_LOGOS:
                    self.withheld[item['dataset']].append({'id': key, 'venueId': vid, 'reason': 'logo_picture_shows_contact_data'})
                elif logo:
                    item['logo'] = logo
                kept = [x for x in before.get('corroboratingMembershipEvidence') or [] if not is_own(x)]
                items.append({**item, **({'corroboratingMembershipEvidence': kept} if kept else {})})
            for item in items:
                mine = sorted(self.evidence.get((vid, item['id']), []), key=lambda x: x['id'])
                if mine:
                    item['corroboratingMembershipEvidence'] = [*(item.get('corroboratingMembershipEvidence') or []), *mine]
            if items:
                out[vid] = sorted(items, key=lambda x: x['id'])
        return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--exports', required=True, help='directory with <folder>/02_STORES.csv per dataset')
    ap.add_argument('--exported-on', required=True, help='ISO date of the exports')
    ap.add_argument('--crosswalk', help='R04_VENUE_CROSSWALK.csv of the CityMETER Dataset Registry (identity-resolved host names)')
    ap.add_argument('--review-log', help='write the links to look at in the sheets: contradicted, not reproduced, and candidates '
                                         'the review would confirm (internal CSV)')
    ap.add_argument('--tenants', default=str(ROOT / 'data/tenants'))
    ap.add_argument('--venues', default=str(ROOT / 'data/venues.json'))
    ap.add_argument('--details', default=str(ROOT / 'data/details'))
    ap.add_argument('--buildings', default=str(ROOT / 'data/venue-buildings.geojson'))
    ap.add_argument('--manifest', default=str(ROOT / 'assets/tenant-logos-manifest.json'),
                    help='verified logos (scripts/collect-research-logos.py writes the research datasets\' entries)')
    a = ap.parse_args()
    if not builder.iso_date(a.exported_on):
        raise SystemExit('--exported-on must be an ISO date')
    logos = json.loads(Path(a.manifest).read_text()) if Path(a.manifest).is_file() else {}
    exports = Path(a.exports)
    sheets = {dataset: Sheet(dataset, exports, a.exported_on) for dataset in ORDER}
    links = cross_dataset_links(exports, sheets)

    venue_doc = json.loads(Path(a.venues).read_text())
    fields = venue_doc['meta']['coreFields']
    venues = {r['id'] if isinstance(r, dict) else r[0]: (dict(r) if isinstance(r, dict) else dict(zip(fields, r))) for r in venue_doc['rows']}
    if Path(a.details).is_dir():
        for vid, site in load_details(a.details).items():
            if vid in venues:
                venues[vid]['website'] = site
    index = hosts.HostIndex(venues, json.loads(Path(a.buildings).read_text()) if Path(a.buildings).is_file() else None)
    inputs = {}
    if a.crosswalk:
        index.add_crosswalk(hosts.read_csv(a.crosswalk))
        inputs['R04_VENUE_CROSSWALK.csv'] = sha256(Path(a.crosswalk).read_bytes())

    tenants = Path(a.tenants)
    report = json.loads((tenants / 'build-report.json').read_text())
    shards = [json.loads((tenants / f'{n:02d}.json').read_text()) for n in range(builder.SHARDS)]
    rosters = {vid: roster['items'] for shard in shards for vid, roster in shard['venues'].items()}

    log = []
    own, published, movers, standing = standing_items(rosters, sheets, venues, index, log)
    roster = Roster(rosters, own)
    for home, group, receipt in movers:         # a shop that moves may already be listed at its right venue
        (how, item), = roster.place(home, [group], group[0]['dataset'], links)
        if how != 'added':
            receipt['joinedItem'] = item
            standing[group[0]['dataset']]['kept'] -= 1
    omitted, placed = {d: collections.Counter() for d in ORDER}, {d: collections.Counter() for d in ORDER}
    for dataset in ORDER:
        sheet, shown, grouped = sheets[dataset], roster.shown(dataset), collections.OrderedDict()
        for row in sorted(sheet.rows, key=lambda r: r['outlet_id']):
            if row['outlet_id'] in shown:                   # an item already stands for this row
                continue
            found, reason = new_observation(row, sheet, venues, index, log)
            if reason:
                omitted[dataset][reason] += 1
            elif found:
                child = found['venueIds'][0]
                home = publication_host(child, venues)
                if home != child:
                    in_component(found, child, venues)
                grouped.setdefault((home, brand_key(found['brand'])), []).append(found)
        for (vid, _), group in grouped.items():
            if dataset == 'research.TH.apparel':            # another sheet's outlet that is not listed here stays with that sheet
                here = set().union(*(x[4] for x in roster.items(vid)))
                cited = [o for o in group if links.get((dataset, o['sourceRowKey'])) and not links[(dataset, o['sourceRowKey'])] & here]
                omitted[dataset]['cross_dataset_outlet_reference'] += len(cited)
                group = [o for o in group if o not in cited]
            if group:
                placed[dataset].update(how for how, _ in roster.place(vid, branches(group), dataset, links))

    result = roster.build(published, logos)
    receipts = report.setdefault('linkedDatasets', {})
    listed = [(vid, item) for vid, items in result.items() for item in items]
    for dataset in ORDER:
        sheet, note, before = sheets[dataset], standing[dataset], receipts.get(dataset, {})
        items = [(vid, x) for vid, x in listed if x['dataset'] == dataset and is_own(x)]
        change = {'previousExportedOn': before.get('exportedOn', ''), 'before': note['before'], 'kept': note['kept'],
                  'added': placed[dataset]['added'], 'removed': note['removed'], 'moved': note['moved'], 'rekeyed': note['rekeyed'],
                  **({'logosWithheld': roster.withheld[dataset]} if roster.withheld.get(dataset) else {})}
        nothing = not (placed[dataset]['added'] or note['removed'] or note['moved'] or note['rekeyed'])
        if nothing and before.get('files') == sheet.files and before.get('exportedOn') == a.exported_on and before.get('refresh'):
            change = before['refresh']                      # the same exports again: the receipt of the refresh stands
        receipts[dataset] = {
            'kind': 'named_host_listing',
            'source': f'{sheet.adapter["title"]} · {sheet.tab} (internal research master; exported CSV)',
            'tab': sheet.tab, 'exportedOn': a.exported_on, 'files': sheet.files,
            'unit': 'one branch: a shop or counter the official source lists as its own entry (D23); several outlet rows of the '
                    'same branch are one item with every outlet id',
            'gate': (f'{builder.NAMED_ROLE}: the registry id the sheet confirmed, never a name · a current listing the sheet counts, in '
                     "approved scope · an official public source · the brand's own shop or counter · one registry venue in "
                     f'data/venues.json · own point within {FAR_M} m or inside the host footprint · no label that names another place '
                     '(scripts/review-candidate-hosts.py)'),
            'linkedRows': sum(1 for r in sheet.rows if any(confirmed(r, sheet.adapter, venues))),
            'confirmedRows': sum(1 for r in sheet.rows if confirmed(r, sheet.adapter, venues)[0]),
            'publishedItems': len(items), 'publishedVenueHosts': len({vid for vid, _ in items}),
            'publishedSourceObservations': sum(x.get('sourceObservationCount', 1) for _, x in items),
            'corroboratingBranches': sum(1 for _, x in listed for e in x.get('corroboratingMembershipEvidence') or []
                                         if is_own(e) and e['dataset'] == dataset),
            'withLogo': sum(bool(x.get('logo')) for _, x in items),
            'hostIdentityStatuses': dict(sorted(collections.Counter(x['hostIdentityStatus'] for _, x in items).items())),
            'omitted': dict(sorted((k, n) for k, n in omitted[dataset].items() if n)),
            'refresh': change,
            **({'keptOutsideCountRule': note['outsideCountRule']} if note['outsideCountRule'] else {}),
            **({'keptLinkNotConfirmed': note['linkNotConfirmed']} if note['linkNotConfirmed'] else {}),
        }
    report['excludedDatasets'] = {}
    if inputs:
        report.setdefault('reviewInputs', {}).update(inputs)

    # The other steps' records keep the date of the roster (asOf); the sheets of this step were read later.
    read = {'sheetsReadOn': a.exported_on, 'sheetDatasets': len(ORDER)}
    meta = {**shards[0]['meta'], **read}
    out = [{'meta': meta, 'venues': {}} for _ in range(builder.SHARDS)]
    for vid, items in sorted(result.items()):
        out[builder.shard_of(vid)]['venues'][vid] = {'observations': len(items),
                                                     'sourceObservationCount': sum(x.get('sourceObservationCount', 1) for x in items),
                                                     'items': items}
    for n, shard in enumerate(out):
        (tenants / f'{n:02d}.json').write_text(json.dumps(clean(shard, f'data/tenants/{n:02d}.json'), ensure_ascii=False, separators=(',', ':')) + '\n')

    items = [x for _, x in listed]
    report.update({
        **read,
        'publishedVenueHosts': len(result), 'publishedObservations': len(items), 'publishedItems': len(items),
        'publishedSourceObservations': sum(x.get('sourceObservationCount', 1) for x in items),
        'datasets': dict(sorted(collections.Counter(x['dataset'] for x in items).items())),
        'statuses': dict(sorted(collections.Counter(x.get('status', 'unknown') for x in items).items())),
        'sourceRoles': dict(sorted(collections.Counter(x.get('sourceRole', 'unspecified') for x in items).items())),
        'withLogo': sum(bool(x.get('logo')) for x in items),
        'summaryDifferences': [{'venueId': vid, 'summaryObservations': venues[vid].get('storeCount') or 0, 'rosterObservations': len(xs)}
                               for vid, xs in sorted(result.items()) if (venues[vid].get('storeCount') or 0) != len(xs)],
    })
    limit = ('Research datasets whose own sheet confirmed the registry venue (linkedDatasets kind named_host_listing) add branches their '
             'official source lists; they are source listings, not field checks, one item per branch (D23), and never change venue cores.')
    report['limits'] = [x for x in report['limits'] if x != limit and not x.startswith('Named-host research datasets (linkedDatasets kind')]
    report['limits'].insert(max(len(report['limits']) - 1, 0), limit)
    (tenants / 'build-report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')

    facility, facility_counts = amenities(sheets, venues, a.exported_on)
    facility_doc = {
        'meta': {'schemaVersion': '1', 'exportedOn': a.exported_on, 'kinds': {'pet-area': 'พื้นที่สำหรับสัตว์เลี้ยง'},
                 'datasets': {d: {'source': f'{ADAPTERS[d]["title"]} · 02_STORES (internal research master; exported CSV)',
                                  'sha256': sheets[d].sha} for d in AMENITY_RULES},
                 'gate': 'the dataset names the facility as the centre\'s own (store_format), confirms one registry venue for it '
                         'and gives a public source; basis official_host = the centre\'s own page, owner_reported = the owner\'s '
                         'report (shown as such)',
                 'counts': facility_counts,
                 'limits': 'A facility the source names; not a policy that pets are allowed everywhere in the centre, not a field check.'},
        'venues': facility,
    }
    (Path(a.venues).parent / 'venue-amenities.json').write_text(json.dumps(facility_doc, ensure_ascii=False, indent=1) + '\n')

    if a.review_log:
        for dataset, sheet in sheets.items():
            column, statuses = sheet.adapter.get('candidates', ('', any_of()))
            for row in sheet.rows:
                ids = split_ids(row.get(column)) if column else []
                if len(ids) != 1 or (row.get('common_retail_venue_link_status') or '').strip() not in statuses \
                        or left_sheet(row, sheet.adapter) or eligibility(row, sheet.adapter) or not own_site(row, sheet, index):
                    continue
                vid = ids[0].replace('BCLHOST-', '')
                decision, why, detail = hosts.review(row, vid, index, sheet.sites, MODEL, official_by_type=True)
                log.append((dataset, row, vid, 'candidate_passes_review' if decision == 'accepted' else 'kept_candidate', why, detail))
        with open(a.review_log, 'w', encoding='utf-8', newline='') as f:
            w = csv.writer(f)
            w.writerow(['dataset_id', 'outlet_id', 'brand_name', 'store_name', 'venue_label', 'province', 'venue_id', 'venue_name',
                        'decision', 'reason', 'evidence_or_detail', 'source_url', 'checked_on'])
            for dataset, row, vid, decision, reason, detail in log:
                w.writerow([dataset, row['outlet_id'], row.get('brand_name', ''), row.get('store_name', ''), row.get('venue', ''),
                            row.get('province', ''), vid, (venues.get(vid) or {}).get('name', ''), decision, reason, detail,
                            row.get('source_url', ''), iso(row.get('checked_on'))])
    for dataset in ORDER:
        r = receipts[dataset]
        print(dataset, json.dumps({'before': standing[dataset]['before'], 'removed': len(standing[dataset]['removed']),
                                   'moved': len(standing[dataset]['moved']), **placed[dataset], 'now': r['publishedItems'],
                                   'omitted': r['omitted']}, ensure_ascii=False))
    print(json.dumps({k: report[k] for k in ('publishedVenueHosts', 'publishedItems', 'datasets')}, ensure_ascii=False))


if __name__ == '__main__':
    main()
