"""Turn a myFlightradar24 CSV export into flights.json.
Usage (from angular-portfolio/): python tools/csv_to_json.py flightdiary.csv src/assets/flights/data/airports.json src/assets/flights/data/flights.json
A new airline also needs an entry in LIV (src/app/components/human/flights/lib/liveries.ts) and src/assets/flights/tails/tail-<art>.webp;
a new aircraft type needs SHAPE (lib/aircraft-shapes.ts); a new country needs countries.json, NAMES (lib/format.ts) and ZONES below.
Seats, seat types and notes are left out on purpose. Only flights that have already departed are written."""
import csv, json, re, sys
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

# Add a country here when airports.json gains one.
ZONES = dict(IN="Asia/Kolkata", AE="Asia/Dubai", DE="Europe/Berlin", MY="Asia/Kuala_Lumpur", HR="Europe/Zagreb", TH="Asia/Bangkok")
AIRLINES = {"Starlight Airlines": "Akasa Air", "Malindo Air": "Batik Air Malaysia", "Air Asia": "AirAsia", "Etihad Airways": "Etihad"}
# Corrections to the export, keyed by date + route.
FIXES = {
    "2007-09-16DELMAA": dict(dep="", arr=""),                                # placeholder times
    "2021-10-18DELMAA": dict(reg="VT-TQB", ac="Airbus A320neo"),             # confirmed by Jaghan
    "2026-11-01AUHMAA": dict(no=""),                                         # registration was typed as the flight number
    "2026-11-05MAABKK": dict(ac="Airbus A320neo"),                           # VT-IXN is a neo
}

def main(src, airports, dst):
    country = {a["code"]: a["cc"] for a in json.load(open(airports, encoding="utf-8"))}
    out = []
    for r in csv.DictReader(open(src, encoding="utf-8-sig")):
        a, b = (re.search(r"\((\w{3})/", r[k])[1] for k in ("From", "To"))
        for c in (a, b):
            if c not in country:
                sys.exit(f"{c} is missing from airports.json. Add its code, lat, lon, city and country, then run again.")
        at = lambda k, c: datetime.fromisoformat(f"{r['Date']}T{r[k]}").replace(tzinfo=ZoneInfo(ZONES[country[c]])).astimezone(timezone.utc)
        dep = at("Dep time", a)
        if dep > datetime.now(timezone.utc):
            continue
        # Durations in the export are often wrong across time zones, so work them out.
        mins = round((at("Arr time", b) - dep).total_seconds() / 60) % 1440
        al, ac = r["Airline"].split(" (")[0], r["Aircraft"].split(" (")[0]
        if "A320-" in ac or "A321-" in ac:
            ac = ac.removesuffix("-200")
        f = dict(d=r["Date"], u=dep.strftime("%Y-%m-%dT%H:%MZ"), a=a, b=b, dep=r["Dep time"][:5], arr=r["Arr time"][:5], min=mins,
                 no=r["Flight number"], al=AIRLINES.get(al, al), ac=ac, reg=r["Registration"])
        if r["Seat number"] and r["Seat number"][-1] not in "ABC":
            f["side"] = "R"   # which side the cabin-window wing is drawn on; the seat itself is never stored
        f.update(FIXES.get(f["d"] + a + b, {}))
        out.append(f)
    out.sort(key=lambda f: f["u"])
    with open(dst, "w", encoding="utf-8") as fh:
        fh.write("[\n" + ",\n".join(json.dumps(f, ensure_ascii=False) for f in out) + "\n]\n")
    print(len(out), "flights written")

if __name__ == "__main__":
    main(*sys.argv[1:4])
