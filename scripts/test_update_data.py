"""Offline tests for polling data imports. Run with python3 -B scripts/test_update_data.py."""
from __future__ import annotations

import io
import json
import unittest
from contextlib import redirect_stderr
from unittest.mock import Mock, patch

if __package__:
    from . import update_data as data
else:
    import update_data as data


VALUES = [21, 20, 15, 4, 14, 17, 3, 0, 3, 0, 0, 0, 0]
POLL = ["2025-08-19", "INSA", "Abo", VALUES]
ELECTION = ["2023-05-14", VALUES, ["CDU/CSU", "SPD", "GRÜNE", "LINKE", "AfD"]]


def snapshot():
    return {
        "updated": "2025-08-19",
        "updatedAt": "2025-08-19T13:00:00+02:00",
        "regions": data.REGIONS,
        "parties": data.PARTIES,
        "polls": {region: [POLL] for region in data.REGIONS},
        "elections": {region: ELECTION for region in data.REGIONS},
        "nextElections": {},
    }


def table_row(*columns):
    """Only the cell operations used by the importer, with no network or optional packages."""
    cells = []
    for column in columns:
        text, colspan = column if isinstance(column, tuple) else (column, 1)
        cell = Mock()
        cell.get.return_value = str(colspan)
        cell.get_text.return_value = text
        cells.append(cell)
    row = Mock()
    row.find_all.return_value = cells
    return row


def table_page(*rows):
    # Bremen: the header has one fewer HTML cell than most data rows.
    header = table_row("Institut", "Auftraggeber", ("Befragte", 2), "Datum", "",
                       "CDU", "SPD", "GRÜNE", "FDP", "LINKE", "AfD", "BIW/BD", "Sonstige")
    table = Mock()
    table.select.side_effect = {"thead tr": [header], "tr": [header, *rows]}.__getitem__
    page = Mock()
    page.select.return_value = [table]
    page.select_one.side_effect = {"h1": None, "table.wilko": table}.__getitem__
    return page


class ImportTests(unittest.TestCase):
    def setUp(self):
        self.warnings = io.StringIO()
        stderr = redirect_stderr(self.warnings)
        stderr.__enter__()
        self.addCleanup(stderr.__exit__, None, None, None)
        network = patch.object(data, "fetch", side_effect=AssertionError("Unexpected network access"))
        network.start()
        self.addCleanup(network.stop)

    def test_bremen_colspan_and_separate_election(self):
        poll = table_row("INSA", "Abo", "1.000", "T", "19.08.2025", "",
                         "21", "20", "15", "4", "14", "17", "3", "BSW 3 Sonst. 3")
        election = table_row(("Bürgerschaftswahl 14.05.2023", 6), "26,2 %", "29,8 %",
                             "11,9 %", "5,1 %", "10,9 %", "–", "9,4 %", "6,7 %")
        page = table_page(poll, election, table_row(("Hinweis 17.07.2005", 14)))
        polls = data.extract_row_table("bremen.htm", page)
        self.assertEqual(len(polls), 1)
        self.assertEqual(list(polls[0]["values"].values()), VALUES)
        self.assertEqual(polls[0]["date"], POLL[0])
        result = data.extract_election_result("bremen.htm", page)
        self.assertEqual(result["date"], "2023-05-14")
        self.assertEqual(result["values"]["CDU/CSU"], 26.2)
        self.assertEqual(result["values"]["Sonstige"], 6.7)

    def test_election_must_have_a_valid_date_and_percentage(self):
        def result(label, first="26 %"):
            return table_row((label, 6), first, "30 %", "12 %", "5 %", "11 %", "–", "9 %", "7 %")
        invalid = [result("Wahlergebnis"), result("Bürgerschaftswahl 31.02.2022"),
                   result("Wahlergebnis 01.01.2999"), result("Wahlergebnis 11.10.2020", "126 %"),
                   result("Wahlergebnis 11.10.2020", "−3 %")]
        self.assertIsNone(data.extract_election_result("bremen.htm", table_page(*invalid)))
        page = table_page(*invalid, result("Bürgerschaftswahl 26.05.2019"),
                          result("Bürgerschaftswahl am 14. Mai 2023"))
        self.assertEqual(data.extract_election_result("bremen.htm", page)["date"], "2023-05-14")
        self.assertEqual(data.extract_row_table("bremen.htm", page), [])

    def test_import_continues_after_an_unavailable_region(self):
        wrong = table_row("INSA", "Abo", "1.000", "T", "19.08.2025", "",
                          "21", "20", "15", "4", "14", "17", "3", "4045,13")
        right = table_row("INSA", "Abo", "1.000", "T", "20.08.2025", "",
                          "21", "20", "15", "4", "14", "17", "3", "BSW 3 Sonst. 3")
        with patch.object(data, "discover_state_urls", return_value={"Berlin": "be", "Bremen": "hb"}), \
                patch.object(data, "extract_bundestag", side_effect=TimeoutError), \
                patch.object(data, "extract_next_elections", side_effect=TimeoutError), \
                patch.object(data, "fetch", side_effect=[TimeoutError(), TimeoutError(), table_page(wrong, right)]):
            payload = data.prepare_data(data.collect_data(), snapshot())
        self.assertEqual(payload["polls"]["Bremen"], [["2025-08-20", *POLL[1:]]])
        self.assertEqual(payload["elections"]["Bremen"], ELECTION)
        self.assertEqual(payload["polls"]["Berlin"], [POLL])
        self.assertEqual(payload["polls"]["Bundestag"], [POLL])
        self.assertIn("hb 2025-08-19", self.warnings.getvalue())

    def test_poll_validation_order_and_deduplication(self):
        older = ["2001-01-15", *POLL[1:]]
        different_client = [POLL[0], POLL[1], "BILD", VALUES]
        changed_numbers = [*POLL[:3], [20, 21, *VALUES[2:]]]
        invalid = [[*POLL[:3], [v, *VALUES[1:]]] for v in (4045.13, -2, float("nan"), True, "17", 89)]
        invalid.extend([
            ["2005-07-17", "Berlin", "", [17.07] * 5 + [0] * 8],
            ["2005-06-14", "Emnid", "", [14.06] * 4 + [0] * 9],
            ["2005-06-13", "Wahlergebnis", "", VALUES],
            ["2025-02-29", *POLL[1:]], ["1995-01-15", *POLL[1:]],
            [*POLL[:3], VALUES[:-1]], [*POLL[:3], [0] * 13], [],
        ])
        rows = [older, POLL, *invalid, different_client, changed_numbers, POLL]
        self.assertEqual(data.clean_polls("Berlin", rows), [POLL, different_client, changed_numbers, older])
        self.assertIn("Berlin 2005-06-14", self.warnings.getvalue())

    def test_separate_poll_and_election_fallbacks(self):
        previous, current = snapshot(), snapshot()
        previous["polls"]["Bremen"].append(["2023-05-14", "Bremen", "", VALUES])
        current["polls"]["Bremen"] = []
        current["elections"]["Bremen"] = ["2024-01-01", *ELECTION[1:]]
        del current["polls"]["Bayern"]
        current["elections"]["Berlin"] = [None, *ELECTION[1:]]
        current["elections"]["Hessen"] = ["2003-01-01", *ELECTION[1:]]
        previous["nextElections"]["Berlin"] = "2026"
        result = data.prepare_data(current, previous)
        self.assertEqual(result["polls"]["Bremen"], [POLL])
        self.assertEqual(result["polls"]["Bayern"], [POLL])
        self.assertEqual(result["elections"]["Bremen"][0], "2024-01-01")
        self.assertEqual(result["elections"]["Berlin"], ELECTION)
        self.assertEqual(result["elections"]["Hessen"], ELECTION)
        self.assertEqual(result["dataStatus"]["Bremen"], {"polls": "retained", "pollsAsOf": previous["updatedAt"]})
        self.assertEqual(result["dataStatus"]["Berlin"]["elections"], "retained")
        self.assertEqual(result["nextElections"]["Berlin"], "2026")

    def test_empty_region_and_explicit_archive(self):
        current, archive = snapshot(), snapshot()
        current["polls"]["Bremen"] = []
        archive["elections"]["Berlin"] = current["elections"]["Berlin"] = [None, *ELECTION[1:]]
        archive["updatedAt"] = "2025-08-18T16:00:00+02:00"
        archive["polls"]["Hessen"] = [["2019-01-01", *POLL[1:]]]
        cleaned = data.prepare_data(current)
        self.assertEqual(cleaned["dataStatus"]["Bremen"]["polls"], "missing")
        self.assertIn("Bremen", self.warnings.getvalue())
        result = data.prepare_data(cleaned, archive=archive)
        self.assertEqual(result["updatedAt"], current["updatedAt"])
        self.assertEqual(result["polls"]["Bremen"], [POLL])
        self.assertEqual(result["polls"]["Hessen"], [POLL])
        self.assertNotIn("Berlin", result["elections"])
        self.assertEqual(result["dataStatus"]["Bremen"], {"polls": "archive", "pollsAsOf": archive["updatedAt"]})
        self.assertEqual(data.prepare_data(result), result)
        self.assertEqual(data.prepare_data(current, result)["dataStatus"]["Bremen"], result["dataStatus"]["Bremen"])

    def test_partial_archive_keeps_missing_institutes_and_prefers_corrections(self):
        current, previous = snapshot(), snapshot()
        extra = ["2000-01-01", "Forsa", "", VALUES]
        previous["polls"]["Bundestag"] = [extra, [*POLL[:3], [20, 21, *VALUES[2:]]]]
        current["partialBundestag"] = True
        result = data.prepare_data(current, previous)
        self.assertEqual(result["polls"]["Bundestag"], [POLL, extra])
        self.assertNotIn("partialBundestag", result)

    def test_do_not_publish_on_failure_or_unknown_schema(self):
        broken = snapshot()
        broken["polls"] = {}
        with self.assertRaises(RuntimeError):
            data.prepare_data(broken, snapshot())
        with self.assertRaises(ValueError):
            data.prepare_data(snapshot(), archive={**snapshot(), "parties": list(reversed(data.PARTIES))})
        with patch.object(data, "OUTPUT") as output, patch.object(data, "NamedTemporaryFile") as temporary:
            output.read_text.return_value = json.dumps(broken)
            with patch("sys.argv", ["update_data.py", "--clean-only"]), self.assertRaises(RuntimeError):
                data.main()
            temporary.assert_not_called()
            output.write_text.assert_not_called()


if __name__ == "__main__":
    unittest.main()
