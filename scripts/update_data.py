#!/usr/bin/env python3
"""Collect polling rows from Wahlrecht.de and write a normalized JSON dataset."""
from __future__ import annotations

import argparse
import json
import math
import re
import sys
import time
from datetime import date, datetime
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.parse import urljoin, urlparse
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "data" / "polls.json"
BASE = "https://www.wahlrecht.de/umfragen/"
LAND_INDEX = urljoin(BASE, "landtage/")
MIN_POLL_DATE = "1996-01-01"
PARTIES = ["CDU/CSU", "SPD", "GRÜNE", "FDP", "LINKE", "AfD", "BSW", "FW", "Sonstige", "Piraten", "NPD", "Die PARTEI", "Volt"]
ALIASES = {
    "CDU": "CDU/CSU", "CSU": "CDU/CSU", "CDU/CSU": "CDU/CSU", "SPD": "SPD",
    "GRÜNE": "GRÜNE", "GRUENE": "GRÜNE", "FDP": "FDP", "LINKE": "LINKE",
    "DIE LINKE": "LINKE", "PDS": "LINKE", "AFD": "AfD", "BSW": "BSW", "FW": "FW",
    "PIR": "Piraten", "PIRATEN": "Piraten", "PIRATENPARTEI": "Piraten",
    "NPD": "NPD", "DIE PARTEI": "Die PARTEI", "PARTEI": "Die PARTEI", "VOLT": "Volt",
    "FREIE WÄHLER": "FW", "SONSTIGE": "Sonstige"
}
HEADERS = {"User-Agent": "SonntagsfragenDashboard/1.0 (+GitHub Pages; data source attribution included)"}
STATE_NAMES = {
    "baden-wuerttemberg": "Baden-Württemberg", "bayern": "Bayern", "berlin": "Berlin",
    "brandenburg": "Brandenburg", "bremen": "Bremen", "hamburg": "Hamburg", "hessen": "Hessen",
    "mecklenburg-vorpommern": "Mecklenburg-Vorpommern", "niedersachsen": "Niedersachsen",
    "nordrhein-westfalen": "Nordrhein-Westfalen", "rheinland-pfalz": "Rheinland-Pfalz",
    "saarland": "Saarland", "sachsen": "Sachsen", "sachsen-anhalt": "Sachsen-Anhalt",
    "schleswig-holstein": "Schleswig-Holstein", "thueringen": "Thüringen"
}
REPRESENTED_EXCEPTIONS = {"Sachsen": {"LINKE"}}
REGIONS = ["Bundestag", *STATE_NAMES.values()]
ELECTION = re.compile(r"Wahlergebnis|(?:Bundestags|Landtags|Abgeordnetenhaus|Bürgerschafts)wahl", re.I)

def warn(message: str) -> None:
    print(f"Warnung: {message}", file=sys.stderr)

def fetch(url: str):
    # Offline cleanup uses only the standard library.
    import requests
    from bs4 import BeautifulSoup
    response = requests.get(url, headers=HEADERS, timeout=30)
    response.raise_for_status()
    response.encoding = response.apparent_encoding
    time.sleep(0.15)
    return BeautifulSoup(response.text, "html.parser")

def clean(text: str) -> str:
    return " ".join(text.replace("\xa0", " ").split())

def number(text: str) -> float:
    match = re.search(r"\d+(?:[,.]\d+)?", clean(text))
    return float(match.group(0).replace(",", ".")) if match else 0.0

def iso_date(text: str) -> str | None:
    match = re.search(r"(\d{1,2})\.(\d{1,2})\.(\d{2,4})", clean(text))
    if not match:
        return None
    day, month, year = map(int, match.groups())
    if year < 100:
        year += 1900 if year >= 96 else 2000
    try:
        return date(year, month, day).isoformat()
    except ValueError:
        return None

def election_label_date(text: str) -> str | None:
    numeric = iso_date(text)
    if numeric:
        return numeric
    months = {"januar": 1, "februar": 2, "märz": 3, "april": 4, "mai": 5, "juni": 6,
              "juli": 7, "august": 8, "september": 9, "oktober": 10, "november": 11, "dezember": 12}
    match = re.search(r"(\d{1,2})\.\s*([A-Za-zÄÖÜäöüß]+)\s+(\d{4})", clean(text))
    if not match or match.group(2).lower() not in months:
        return None
    try:
        return date(int(match.group(3)), months[match.group(2).lower()], int(match.group(1))).isoformat()
    except ValueError:
        return None

def valid_date(value) -> bool:
    if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        return False
    try:
        return MIN_POLL_DATE <= value and date.fromisoformat(value) <= date.today()
    except ValueError:
        return False

def valid_values(values, day: str) -> bool:
    if not isinstance(values, list) or len(values) != len(PARTIES):
        return False
    if any(type(n) not in (int, float) or not 0 <= n <= 100 for n in values):
        return False
    # Piraten, NPD, Die PARTEI and Volt are detail values within Sonstige.
    # Unlisted regional parties can leave the total below 100. Whole-percent
    # rounding can add up to half a point for each reported category.
    main = [v for v in values[:PARTIES.index("Sonstige") + 1] if v > 0]
    if len(main) < 2 or math.fsum(main) > 100 + len(main) * .5:
        return False
    # Old tables sometimes expanded a dated colspan into all party columns.
    date_number = float(f"{day[8:10]}.{day[5:7]}")
    return main.count(date_number) < 4

def normalize_party(text: str) -> str | None:
    key = re.sub(r"\s*/\s*", "/", clean(text)).upper().replace("Ü", "UE")
    for candidate, normalized in ALIASES.items():
        if key == candidate.upper().replace("Ü", "UE"):
            return normalized
    return None

def row_texts(row) -> list[str]:
    # Expand colspans on both sides. Bremen has a two-column "Befragte"
    # heading. A merged data cell has a single value, never one per column.
    texts = []
    for cell in row.find_all(["th", "td"], recursive=False):
        span = str(cell.get("colspan", 1))
        if not span.isdecimal() or len(span) > 2 or int(span) < 1:
            return []
        texts.append(clean(cell.get_text(" ", strip=True)))
        texts.extend([""] * (int(span) - 1))
    return texts

def party_headers(table) -> list[str | None]:
    for row in table.select("thead tr"):
        mapped = [normalize_party(text) for text in row_texts(row)]
        if sum(x is not None for x in mapped) >= 5:
            return mapped
    return []

def extract_row_table(url: str, soup=None) -> list[dict]:
    if soup is None:
        soup = fetch(url)
    results = []
    page_title = clean(soup.select_one("h1").get_text(" ", strip=True)) if soup.select_one("h1") else ""
    for table in soup.select("table.wilko"):
        headers = party_headers(table)
        for row in table.select("tr"):
            texts = row_texts(row)
            row_headers = headers[:len(texts)]
            if len(texts) > len(headers) or sum(party is not None for party in row_headers) < 5:
                continue
            metadata = texts[:next(i for i, party in enumerate(row_headers) if party)]
            if ELECTION.search(" ".join(metadata)):
                continue
            poll_date = next(filter(None, map(iso_date, metadata)), None)
            if not poll_date or poll_date < MIN_POLL_DATE:
                continue
            first_cell_is_date = iso_date(texts[0]) is not None
            institute = re.sub(r"^Umfragen\s+", "", page_title) if first_cell_is_date else texts[0]
            institute = re.sub(r"Forschungs-\s*gruppe", "Forschungsgruppe", institute, flags=re.I)
            if not institute or institute.lower() in {"institut", "veröffentl."}:
                continue
            values = {party: 0.0 for party in PARTIES}
            recognized_values = 0
            for idx, party in enumerate(row_headers):
                if party:
                    if iso_date(texts[idx]) or re.search(r"[-−]\s*\d", texts[idx]):
                        warn(f"{url} {poll_date}: Falsches Zahlenformat in der Spalte {party}.")
                        recognized_values = 0
                        break
                    if re.search(r"\d+(?:[,.]\d+)?", texts[idx]):
                        values[party] = number(texts[idx])
                        recognized_values += 1
            if recognized_values < 2:
                continue
            other_index = next((i for i, p in enumerate(row_headers) if p == "Sonstige"), None)
            if other_index is not None:
                other_text = texts[other_index]
                fw = re.search(r"(?:FW|Freie Wähler)\s*(\d+(?:[,.]\d+)?)", other_text, re.I)
                bsw = re.search(r"BSW\s*(\d+(?:[,.]\d+)?)", other_text, re.I)
                embedded_fw = 0.0
                embedded_bsw = 0.0
                if fw:
                    embedded_fw = float(fw.group(1).replace(",", "."))
                    values["FW"] = embedded_fw
                if bsw:
                    embedded_bsw = float(bsw.group(1).replace(",", "."))
                    values["BSW"] = embedded_bsw
                extra_patterns = {
                    "Piraten": r"(?:Piraten(?:partei)?|PIR)\s*(\d+(?:[,.]\d+)?)",
                    "NPD": r"NPD\s*(\d+(?:[,.]\d+)?)",
                    "Die PARTEI": r"(?:Die\s+PARTEI|PARTEI)\s*(\d+(?:[,.]\d+)?)",
                    "Volt": r"Volt\s*(\d+(?:[,.]\d+)?)",
                }
                for extra_party, pattern in extra_patterns.items():
                    flags = 0 if extra_party == "Die PARTEI" else re.I
                    match = re.search(pattern, other_text, flags)
                    if match:
                        values[extra_party] = float(match.group(1).replace(",", "."))
                nums = [float(x.replace(",", ".")) for x in re.findall(r"\d+(?:[,.]\d+)?", other_text)]
                values["Sonstige"] = max(0.0, sum(nums) - embedded_fw - embedded_bsw)
            if not valid_date(poll_date) or not valid_values(list(values.values()), poll_date):
                warn(f"{url} {poll_date} ({institute}): Ungültige Umfrage übersprungen.")
                continue
            client = "" if first_cell_is_date else (texts[1] if len(metadata) > 1 else "")
            results.append({"date": poll_date, "institute": institute, "client": client, "values": values, "source": url})
    return results

def extract_election_result(url: str, soup=None) -> dict | None:
    """Read the latest election-result row embedded in a Wahlrecht polling table."""
    if soup is None:
        soup = fetch(url)
    table = soup.select_one("table.wilko")
    if not table:
        return None
    headers = party_headers(table)
    if not headers:
        return None
    latest = None
    for row in table.select("tr"):
        texts = row_texts(row)
        metadata = texts[:next(i for i, party in enumerate(headers) if party)]
        if not ELECTION.search(" ".join(metadata)):
            continue
        day = election_label_date(" ".join(metadata))
        if not valid_date(day) or len(texts) > len(headers):
            warn(f"{url}: Wahlergebnis ohne gültiges Datum oder Spaltenzuordnung übersprungen.")
            continue
        values = {party: 0.0 for party in PARTIES}
        recognized_values = 0
        for index, party in enumerate(headers):
            if party and index < len(texts):
                if iso_date(texts[index]) or re.search(r"[-−]\s*\d", texts[index]):
                    recognized_values = 0
                    break
                if re.search(r"\d+(?:[,.]\d+)?\s*%", texts[index]):
                    values[party] = number(texts[index])
                    recognized_values += 1
        if recognized_values < 2 or not valid_values(list(values.values()), day):
            warn(f"{url} {day}: Ungültiges Wahlergebnis übersprungen.")
            continue
        if latest is None or day > latest["date"]:
            latest = {"date": day, "values": values}
    return latest

def discover_state_urls() -> dict[str, str]:
    soup = fetch(LAND_INDEX)
    found = {}
    for link in soup.select("table.wilko a[href]"):
        href = link.get("href", "")
        slug = Path(href).stem
        if slug in STATE_NAMES:
            found[STATE_NAMES[slug]] = urljoin(LAND_INDEX, href)
    for slug, name in STATE_NAMES.items():
        found.setdefault(name, urljoin(LAND_INDEX, f"{slug}.htm"))
    return found

def extract_next_elections() -> dict[str, str]:
    soup = fetch(LAND_INDEX)
    elections = {"Bundestag": "Termin noch offen (voraussichtlich 2029)"}
    table = soup.select_one("table.wilko")
    if not table:
        return elections
    for row in table.select("tbody tr"):
        cells = row.find_all(["th", "td"], recursive=False)
        if len(cells) < 2:
            continue
        link = cells[0].select_one("a[href]")
        slug = Path(link.get("href", "")).stem if link else ""
        region = STATE_NAMES.get(slug, clean(cells[0].get_text(" ", strip=True)))
        if region not in STATE_NAMES.values():
            continue
        label = clean(cells[1].get_text(" ", strip=True))
        election_date = election_label_date(label)
        if election_date and election_date <= date.today().isoformat():
            label = f"voraussichtlich {int(election_date[:4]) + 5}"
        elections[region] = label
    return elections

def extract_bundestag() -> tuple[list[dict], bool]:
    soup = fetch(BASE)
    links = []
    for link in soup.select("table.wilko thead a[href]"):
        href = link.get("href", "")
        if href.endswith(".htm") and href not in links:
            links.append(href)
    rows, partial = [], False
    for href in links:
        institute_url = urljoin(BASE, href)
        try:
            institute_soup = fetch(institute_url)
            archive_prefix = f"/umfragen/{Path(urlparse(institute_url).path).stem}/"
            source_urls = [institute_url]
            for archive_link in institute_soup.select("a[href]"):
                archive_url = urljoin(institute_url, archive_link.get("href", "")).split("#", 1)[0].split("?", 1)[0]
                archive_path = urlparse(archive_url).path
                if archive_path.startswith(archive_prefix) and archive_path.endswith(".htm") and "stimmung" not in archive_path:
                    source_urls.append(archive_url)
            for source_url in dict.fromkeys(source_urls):
                try:
                    section = extract_row_table(source_url, institute_soup if source_url == institute_url else None)
                    if not section:
                        partial = True
                        warn(f"{source_url}: Keine Umfragen erkannt.")
                    rows.extend(section)
                except Exception as exc:
                    partial = True
                    warn(f"{source_url}: {exc}")
        except Exception as exc:
            partial = True
            warn(f"{href}: {exc}")
    return rows, partial

def clean_polls(region: str, rows: list) -> list:
    """Keep distinct publications in source order for ties on the same day."""
    if not isinstance(rows, list):
        warn(f"{region}: Ungültige Umfrageliste übersprungen.")
        return []
    seen = set()
    result = []
    duplicates = elections = 0
    for row in rows:
        if not isinstance(row, list) or len(row) != 4:
            warn(f"{region}: Unvollständige Umfrage übersprungen.")
            continue
        day, institute, client, values = row
        if isinstance(institute, str) and ELECTION.search(institute):
            elections += 1
            continue
        if (not valid_date(day) or not valid_values(values, day)
                or not isinstance(institute, str) or not clean(institute)
                or clean(institute) == region or not isinstance(client, str)):
            warn(f"{region} {day} ({institute}): Ungültige Umfrage übersprungen.")
            continue
        key = (day, clean(institute), clean(client), tuple(values))
        if key in seen:
            duplicates += 1
            continue
        seen.add(key)
        result.append(row)
    if duplicates or elections:
        warn(f"{region}: {duplicates} Dubletten und {elections} Wahlzeilen aus Umfragen entfernt.")
    return sorted(result, key=lambda row: row[0], reverse=True)

def valid_election(row) -> bool:
    return (isinstance(row, list) and len(row) == 3 and valid_date(row[0])
            and valid_values(row[1], row[0]) and isinstance(row[2], list)
            and all(name in PARTIES for name in row[2]))

def collect_data() -> dict:
    """Fetch polls and election results independently so one can survive a failed parse."""
    polls, elections, partial = {}, {}, False
    try:
        polls["Bundestag"], partial = extract_bundestag()
    except Exception as exc:
        warn(f"Bundestag: {exc}")
    try:
        elections["Bundestag"] = extract_election_result(urljoin(BASE, "forsa.htm"))
    except Exception as exc:
        warn(f"Bundestagswahl: {exc}")
    try:
        state_urls = discover_state_urls()
    except Exception as exc:
        warn(f"Länderübersicht: {exc}")
        state_urls = {name: urljoin(LAND_INDEX, f"{slug}.htm") for slug, name in STATE_NAMES.items()}
    for state_name, url in state_urls.items():
        try:
            soup = fetch(url)
        except Exception as exc:
            warn(f"{state_name}: {exc}")
            continue
        try:
            polls[state_name] = extract_row_table(url, soup)
        except Exception as exc:
            warn(f"{state_name} Umfragen: {exc}")
        try:
            elections[state_name] = extract_election_result(url, soup)
        except Exception as exc:
            warn(f"{state_name} Wahlergebnis: {exc}")
    try:
        next_elections = extract_next_elections()
    except Exception as exc:
        warn(f"Wahltermine: {exc}")
        next_elections = {}
    compact_polls = {
        region: [
            [row["date"], row["institute"], row["client"], [row["values"][party] for party in PARTIES]]
            for row in rows
        ]
        for region, rows in polls.items()
    }
    compact_elections = {
        region: [
            row["date"],
            [row["values"][party] for party in PARTIES],
            [party for party in PARTIES if row["values"][party] >= 5 or party in REPRESENTED_EXCEPTIONS.get(region, set())]
        ]
        for region, row in elections.items() if row
    }
    retrieved_at = datetime.now(ZoneInfo("Europe/Berlin"))
    return {"updated": retrieved_at.date().isoformat(), "updatedAt": retrieved_at.isoformat(),
            "regions": REGIONS, "parties": PARTIES, "polls": compact_polls, "elections": compact_elections,
            "nextElections": next_elections, "partialBundestag": partial}

def prepare_data(source: dict, previous: dict | None = None, archive: dict | None = None) -> dict:
    """Validate an import or clean the existing snapshot without changing its timestamp."""
    for data in (source, previous, archive):
        if data and (data.get("parties") != PARTIES or data.get("regions") != REGIONS):
            raise ValueError("Unbekannte Parteien- oder Parlamentsreihenfolge. Import abgebrochen.")
    previous = previous or {}
    archive = archive or {}
    result = {**source, "polls": {}, "elections": {}, "dataStatus": {},
              "nextElections": {**previous.get("nextElections", {}), **source.get("nextElections", {})}}
    partial = result.pop("partialBundestag", False)
    fresh_polls = 0
    for region in REGIONS:
        status = dict(source.get("dataStatus", {}).get(region, {}))
        rows = clean_polls(region, source["polls"].get(region, []))
        fresh_polls += len(rows)
        election = source["elections"].get(region)
        if election is not None and not valid_election(election):
            warn(f"{region}: Ungültiges Wahlergebnis übersprungen.")
            election = None
        for dataset, reason in ((previous, "retained"), (archive, "archive")):
            stored_status = dataset.get("dataStatus", {}).get(region, {})
            as_of = dataset.get("updatedAt") or dataset.get("updated")
            incomplete = partial and region == "Bundestag" and reason == "retained"
            if not rows or incomplete:
                old = clean_polls(region, dataset.get("polls", {}).get(region, []))
                if rows:
                    # Preserve missing institutes and archives, preferring new corrections.
                    published = {tuple(row[:3]) for row in rows}
                    old = [row for row in old if tuple(row[:3]) not in published]
                if old:
                    rows = sorted(rows + old, key=lambda row: row[0], reverse=True)
                    status["polls"] = "archive" if stored_status.get("polls") == "archive" else reason
                    status["pollsAsOf"] = stored_status.get("pollsAsOf") or as_of
                    warn(f"{region}: {len(old)} Umfragen aus früherem Stand {status['pollsAsOf']} übernommen.")
            old_election = dataset.get("elections", {}).get(region)
            if valid_election(old_election) and (not election or (dataset is previous and election[0] < old_election[0])):
                election = old_election
                status["elections"] = "archive" if stored_status.get("elections") == "archive" else reason
                status["electionsAsOf"] = stored_status.get("electionsAsOf") or as_of
                warn(f"{region}: Bisheriges Wahlergebnis vom {election[0]} beibehalten.")
        if not rows:
            status["polls"] = "missing"
            warn(f"{region}: Keine gültigen Umfragen verfügbar.")
        result["polls"][region] = rows
        if election:
            result["elections"][region] = election
        else:
            status["elections"] = "missing"
            warn(f"{region}: Kein gültiges Wahlergebnis verfügbar.")
        if status:
            result["dataStatus"][region] = status
    if previous and not fresh_polls:
        raise RuntimeError("Keine neuen Umfragedaten abrufbar. Die vorhandene Datei bleibt unverändert.")
    return result

def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--clean-only", action="store_true", help="Lokale Daten ohne Netzabruf bereinigen.")
    parser.add_argument("--fallback-file", type=Path, help="Älteres JSON nur für fehlende Umfragen oder Wahlwerte.")
    parser.add_argument("--dry-run", action="store_true", help="Prüfen, ohne die Datendatei zu ändern.")
    args = parser.parse_args()
    previous = json.loads(OUTPUT.read_text(encoding="utf-8")) if OUTPUT.exists() else {}
    archive = json.loads(args.fallback_file.read_text(encoding="utf-8")) if args.fallback_file else None
    if args.clean_only and not previous:
        parser.error("Keine lokale Datendatei vorhanden.")
    payload = prepare_data(previous, archive=archive) if args.clean_only else prepare_data(collect_data(), previous, archive)
    total = sum(len(rows) for rows in payload["polls"].values())
    if total < len(REGIONS):
        raise RuntimeError(f"Zu wenige Datensätze erkannt: {total}")
    if not args.dry_run:
        content = json.dumps(payload, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n"
        OUTPUT.parent.mkdir(parents=True, exist_ok=True)
        temporary = None
        try:
            with NamedTemporaryFile(dir=OUTPUT.parent, delete=False, mode="w", encoding="utf-8") as file:
                temporary = Path(file.name)
                file.write(content)
            temporary.chmod(0o644)
            temporary.replace(OUTPUT)
        finally:
            if temporary is not None:
                temporary.unlink(missing_ok=True)
    populated = sum(bool(rows) for rows in payload["polls"].values())
    print(f"{total} Umfragen in {populated} von {len(REGIONS)} Gebieten {'geprüft' if args.dry_run else 'gespeichert'}.")

if __name__ == "__main__":
    main()
