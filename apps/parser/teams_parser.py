#!/usr/bin/env python3
"""
Import lessons from a Teams / Outlook calendar (iCal) into MongoDB.

Usage:
    python teams_parser.py --dry-run calendar.ics     # print lessons, do not save them
    python teams_parser.py --prune https://.../calendar.ics

Without a path or URL the script reads TEAMS_ICS_URL from .env.

To get the link in Outlook on the web: Settings -> Calendar -> Shared calendars ->
Publish a calendar -> "Can view all details" -> copy the ICS link.
"""

import argparse
import os
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Optional

try:
    from icalendar import Calendar
    import recurring_ical_events
    import requests
    from pymongo import MongoClient
    from pymongo.errors import ConnectionFailure
    from dotenv import load_dotenv
except ImportError as e:
    print(f"❌ Missing dependency: {e}")
    print("   Run: pip install -r requirements.txt")
    sys.exit(1)


load_dotenv(Path(__file__).parent.parent.parent / '.env')

MONGODB_URI = os.getenv(
    'MONGODB_URI',
    'mongodb://root:rootpassword@localhost:27017/teams-rozklad?authSource=admin',
)

TEAMS_URL_RE = re.compile(r'https://teams\.microsoft\.com/[^\s"<>\']+')

# Room like: IV-51, 1-401, 3-308, 1-спортзал
ROOM_RE = re.compile(r'\b([IVXLCDM0-9]{1,4}-[а-яА-Яa-zA-Z0-9]+)\b')

# Group like: ПІ-111, КН-31, ПМ-22
GROUP_RE = re.compile(r'\b([А-ЯҐЄІЇ]{1,3}-\d{2,4})\b')

# Teacher: Surname + initials, e.g. "Коваленко О. І."
TEACHER_RE = re.compile(
    r'\b([А-ЯҐЄІЇ][а-яґєії\'ʼ]+\s+[А-ЯҐЄІЇ]\.\s*[А-ЯҐЄІЇ]\.)'
)

# Lesson type from parenthetical: "(Лаб. для 1 підгр.)", "(Пр.)", "(Лек.)"
TYPE_PAREN_RE = re.compile(
    r'\s*\(\s*(лаб|пр|лек|практ|лекц|лабораторн)[^)]*\)',
    re.IGNORECASE,
)

# Titles that are not lessons — skip entirely
SKIP_TITLE_PATTERNS = [
    re.compile(r'щотижнев.+зустріч', re.IGNORECASE),
    re.compile(r'старостат', re.IGNORECASE),
]

CANCELLED_PREFIX_RE = re.compile(r'^\s*скасовано\s*[:—-]\s*', re.IGNORECASE)

LESSON_TYPE_KEYWORDS = {
    'lab': ['лаборатор', 'лаб.', 'лаб ', '(лаб', 'lab '],
    'practice': ['практич', 'практика', 'семінар', '(пр.', '(пр)', 'practice'],
}


def detect_lesson_type(text: str) -> str:
    lowered = (text or '').lower()
    for lesson_type, keywords in LESSON_TYPE_KEYWORDS.items():
        if any(k in lowered for k in keywords):
            return lesson_type
    return 'lecture'


def parse_summary(summary: str):
    """
    Split a summary like
        "<title>, <room> (<type>), ..., <group>, <teacher>, ... Розклад групи <group>"
    into its parts.
    """
    if not summary:
        return {'title': '', 'room': None, 'group': None, 'teacher': None, 'type': 'lecture'}

    text = summary
    # Drop the "Розклад групи ..." tail
    text = re.sub(r'\s*Розклад(\s+запоточен(ий)?)?(\s+групи?)?\s+[А-ЯҐЄІЇ0-9\-]+\s*$', '', text, flags=re.UNICODE)

    lesson_type = detect_lesson_type(text)

    room_match = ROOM_RE.search(text)
    room = room_match.group(1) if room_match else None

    group_match = GROUP_RE.search(text)
    group = group_match.group(1) if group_match else None

    teacher_match = TEACHER_RE.search(text)
    teacher = teacher_match.group(1) if teacher_match else None

    # The title is everything before the first comma
    if ',' in text:
        title = text.split(',', 1)[0].strip()
    else:
        title = text.strip()

    # Drop "(Лек.)", "(Пр.)" and "(Лаб.)" from the title
    title = TYPE_PAREN_RE.sub('', title).strip()

    return {
        'title': title[:120],
        'room': room,
        'group': group,
        'teacher': teacher,
        'type': lesson_type,
    }


def extract_teams_url(event) -> Optional[str]:
    location = str(event.get('LOCATION') or '')
    description = str(event.get('DESCRIPTION') or '')
    url_prop = str(event.get('URL') or '')
    for haystack in (url_prop, location, description):
        m = TEAMS_URL_RE.search(haystack)
        if m:
            return m.group(0).rstrip('.,;:>')
    return None


GENERIC_TEAMS_LOCATION_RE = re.compile(
    r'^(microsoft\s+)?teams(\s+meeting)?$|^нарада\s+microsoft\s+teams$|^нарада\s+teams$',
    re.IGNORECASE,
)


def clean_location(raw: str, has_teams_url: bool) -> str:
    if not raw:
        return 'онлайн' if has_teams_url else '—'
    cleaned = TEAMS_URL_RE.sub('', raw)
    cleaned = re.sub(r'<[^>]+>', '', cleaned)
    cleaned = re.sub(r'\s+', ' ', cleaned).strip(' \t\n,;')
    if GENERIC_TEAMS_LOCATION_RE.match(cleaned):
        cleaned = ''
    if not cleaned and has_teams_url:
        return 'онлайн'
    return cleaned or '—'


def extract_teacher(description: str) -> str:
    if not description:
        return '—'
    # Look for common patterns: "викл.", "проф.", "доц.", "ст. викл.", or capitalized name
    m = re.search(
        r'((?:ст\.\s*)?(?:викл|проф|доц|ас)\.?\s*[А-ЯҐЄІЇ][а-яґєії\'ʼ]+(?:\s+[А-ЯҐЄІЇ]\.\s*[А-ЯҐЄІЇ]\.)?)',
        description,
        re.UNICODE,
    )
    if m:
        return m.group(1).strip()
    # Fallback: two capitalized words in a row
    m = re.search(r'([А-ЯҐЄІЇ][а-яґєії\'ʼ]+\s+[А-ЯҐЄІЇ]\.\s*[А-ЯҐЄІЇ]\.)', description)
    if m:
        return m.group(1).strip()
    return '—'


def to_lesson(event) -> Optional[dict]:
    dtstart = event.get('DTSTART')
    dtend = event.get('DTEND')
    summary = str(event.get('SUMMARY') or '').strip()

    if not dtstart or not dtend or not summary:
        return None

    # Skip non-lesson events (meetings of group leaders, etc.)
    for pattern in SKIP_TITLE_PATTERNS:
        if pattern.search(summary):
            return None

    # Detect cancelled: either STATUS:CANCELLED or "Скасовано:" prefix
    ical_status = str(event.get('STATUS') or '').upper()
    is_cancelled = ical_status == 'CANCELLED' or bool(CANCELLED_PREFIX_RE.match(summary))
    # Strip "Скасовано:" prefix from title for cleaner display
    summary = CANCELLED_PREFIX_RE.sub('', summary)

    start = dtstart.dt
    end = dtend.dt

    # Convert date-only to datetime midnight
    if not isinstance(start, datetime):
        return None
    if not isinstance(end, datetime):
        return None

    # Normalize to UTC-naive → keep as UTC-aware for Mongo
    if start.tzinfo is None:
        start = start.replace(tzinfo=timezone.utc)
    if end.tzinfo is None:
        end = end.replace(tzinfo=timezone.utc)

    description = str(event.get('DESCRIPTION') or '')
    location_raw = str(event.get('LOCATION') or '')
    teams_url = extract_teams_url(event)

    parsed = parse_summary(summary)
    teacher = parsed['teacher'] or extract_teacher(description)

    # Location priority: iCal LOCATION → room from summary → "онлайн" if Teams URL
    location_from_cal = clean_location(location_raw, bool(teams_url))
    if location_from_cal == '—' and parsed['room']:
        location = parsed['room']
    else:
        location = location_from_cal

    return {
        'title': parsed['title'] or summary[:120],
        'type': parsed['type'],
        'start': start,
        'end': end,
        'teacher': teacher or '—',
        'location': location,
        'teamsJoinUrl': teams_url,
        'group': parsed['group'],
        'description': description[:500] if description else None,
        'cancelled': is_cancelled,
        'syncedAt': datetime.now(timezone.utc),
    }


def load_ics(source: str) -> bytes:
    if source.startswith('http://') or source.startswith('https://'):
        # The link gives access to the calendar, so it is never printed
        print('📥 Fetching the calendar ...')
        try:
            resp = requests.get(source, timeout=30)
        except requests.RequestException as error:
            sys.exit(f'❌ Cannot fetch the calendar: {type(error).__name__}')
        if not resp.ok:
            sys.exit(f'❌ Cannot fetch the calendar: HTTP {resp.status_code}')
        return resp.content
    path = Path(source)
    if not path.exists():
        print(f'❌ File not found: {source}')
        sys.exit(1)
    return path.read_bytes()


def connect_db():
    try:
        client = MongoClient(MONGODB_URI, serverSelectionTimeoutMS=5000)
        client.admin.command('ping')
        print('✓ Connected to MongoDB')
        return client.get_default_database('teams-rozklad')
    except ConnectionFailure:
        print('❌ Cannot connect to MongoDB')
        sys.exit(1)


def main():
    parser = argparse.ArgumentParser(description='Teams/Outlook iCal → MongoDB')
    parser.add_argument('source', nargs='?', default=os.getenv('TEAMS_ICS_URL'), help='path to an .ics file or HTTPS URL')
    parser.add_argument('--wipe', action='store_true', help='Delete all lessons before insert')
    parser.add_argument('--prune', action='store_true', help='After insert, delete lessons not seen in this run (handles removed events)')
    parser.add_argument('--dry-run', action='store_true', help='Parse only, do not touch DB')
    parser.add_argument('--weeks-back', type=int, default=2, help='How many weeks in the past to include (default: 2)')
    parser.add_argument('--weeks-forward', type=int, default=8, help='How many weeks in the future to include (default: 8)')
    args = parser.parse_args()
    if not args.source:
        parser.error('pass a path or URL, or set TEAMS_ICS_URL')

    run_started = datetime.now(timezone.utc)

    raw = load_ics(args.source)
    cal = Calendar.from_ical(raw)

    now = datetime.now(timezone.utc)
    range_start = now - timedelta(weeks=args.weeks_back)
    range_end = now + timedelta(weeks=args.weeks_forward)
    print(f'📅 Expanding events in range {range_start:%Y-%m-%d} → {range_end:%Y-%m-%d}')

    expanded_events = recurring_ical_events.of(cal).between(range_start, range_end)
    print(f'   Expanded to {len(expanded_events)} event instances')

    lessons = []
    for component in expanded_events:
        lesson = to_lesson(component)
        if lesson:
            lessons.append(lesson)

    print(f'\n📋 Parsed {len(lessons)} events')
    if not lessons:
        print('⚠️  No events parsed — check the source')
        sys.exit(1)

    lessons.sort(key=lambda l: l['start'])
    for l in lessons[:10]:
        t = l['start'].strftime('%Y-%m-%d %H:%M')
        print(f"  {t} [{l['type']:8}] {l['title'][:40]:<40} @ {l['location'][:20]}")
    if len(lessons) > 10:
        print(f'  ... and {len(lessons) - 10} more')

    if args.dry_run:
        print('\n🚫 Dry-run — skipping DB write')
        return

    db = connect_db()
    coll = db['lessons']

    if args.wipe:
        deleted = coll.delete_many({'source': None}).deleted_count
        print(f'🗑️  Deleted {deleted} existing lessons')

    inserted = updated = 0
    for l in lessons:
        result = coll.update_one(
            {'title': l['title'], 'start': l['start']},
            {'$set': l},
            upsert=True,
        )
        if result.upserted_id:
            inserted += 1
        elif result.modified_count:
            updated += 1
    print(f'\n✅ Inserted {inserted} new, updated {updated}')

    if args.prune:
        pruned = coll.delete_many({'syncedAt': {'$lt': run_started}, 'source': None}).deleted_count
        print(f'🧹 Pruned {pruned} lessons not present in this sync')


if __name__ == '__main__':
    main()
