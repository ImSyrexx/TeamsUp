import sys
from pathlib import Path

import pytest
from icalendar import Calendar

sys.path.insert(0, str(Path(__file__).parent.parent))

import teams_parser as parser  # noqa: E402

JOIN_URL = "https://teams.microsoft.com/l/meetup-join/example"


def event(**fields):
    fields = {
        "DTSTART": "20260901T053000Z",
        "DTEND": "20260901T065000Z",
        "SUMMARY": "Бази даних, 1-401 (Лаб.), ПІ-111, Коваленко О. І.",
        **fields,
    }
    lines = "\r\n".join(f"{key}:{value}" for key, value in fields.items())
    text = f"BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\n{lines}\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n"
    return next(iter(Calendar.from_ical(text).walk("VEVENT")))


def test_summary_is_split_into_fields():
    lesson = parser.to_lesson(event())
    assert lesson["title"] == "Бази даних"
    assert lesson["type"] == "lab"
    assert lesson["location"] == "1-401"
    assert lesson["group"] == "ПІ-111"
    assert lesson["teacher"] == "Коваленко О. І."


def test_teams_link_makes_the_lesson_online():
    lesson = parser.to_lesson(event(SUMMARY="Фізика", DESCRIPTION=f"Join: {JOIN_URL}"))
    assert lesson["teamsJoinUrl"] == JOIN_URL
    assert lesson["location"] == "онлайн"


@pytest.mark.parametrize("fields", [{"SUMMARY": "Скасовано: Фізика"}, {"SUMMARY": "Фізика", "STATUS": "CANCELLED"}])
def test_cancelled_lessons(fields):
    lesson = parser.to_lesson(event(**fields))
    assert lesson["cancelled"] is True
    assert lesson["title"] == "Фізика"


def test_download_errors_do_not_show_the_link(monkeypatch, capsys):
    def fail(url, **_):
        raise parser.requests.ConnectionError(url)

    monkeypatch.setattr(parser.requests, "get", fail)
    with pytest.raises(SystemExit) as error:
        parser.load_ics("https://example.com/secret.ics")
    assert "secret" not in str(error.value) + capsys.readouterr().out
