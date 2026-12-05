# Fetch Kraków sights from OpenStreetMap (Overpass) into data/poi.json.
# Run: python tools/fetch_poi.py
import json, pathlib, urllib.parse, urllib.request

BBOX = "49.97,19.79,50.12,20.10"  # Kraków
QUERY = f"""[out:json][timeout:60];
(
  nwr["tourism"~"^(attraction|museum|gallery|viewpoint)$"]["name"]({BBOX});
  nwr["historic"~"^(castle|monument|memorial|city_gate|ruins|fort|archaeological_site|tower)$"]["name"]({BBOX});
  nwr["amenity"="place_of_worship"]["name"]["wikipedia"]({BBOX});
);
out center tags;"""
KINDS = {"museum": "Μουσείο", "gallery": "Γκαλερί", "viewpoint": "Θέα", "castle": "Κάστρο", "monument": "Μνημείο",
         "memorial": "Μνημείο", "city_gate": "Πύλη", "ruins": "Ερείπια", "fort": "Οχυρό", "tower": "Πύργος",
         "archaeological_site": "Αρχαιολογικός χώρος", "place_of_worship": "Ναός", "attraction": "Αξιοθέατο"}

for url in ("https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"):
    try:
        req = urllib.request.Request(url, data=urllib.parse.urlencode({"data": QUERY}).encode(),
                                     headers={"User-Agent": "krakvis"})
        elements = json.load(urllib.request.urlopen(req, timeout=90))["elements"]
        break
    except OSError as err:  # public servers are often busy; try the mirror
        print(url, err)
else:
    raise SystemExit("all Overpass servers failed")

out, seen = [], set()
for e in elements:
    t = e.get("tags", {})
    lat, lng = (e["lat"], e["lon"]) if "lat" in e else (e["center"]["lat"], e["center"]["lon"])
    key = (t["name"], round(lat, 3), round(lng, 3))
    s, w, n, e_ = map(float, BBOX.split(","))
    if key in seen or not (s <= lat <= n and w <= lng <= e_):  # big routes/areas can have a centre outside the city
        continue
    seen.add(key)
    kind = next((KINDS[t[k]] for k in ("tourism", "historic", "amenity") if t.get(k) in KINDS), "Αξιοθέατο")
    out.append({k: v for k, v in {"name": t["name"], "kind": kind, "lat": round(lat, 6), "lng": round(lng, 6),
                                  "wikipedia": t.get("wikipedia"), "wikidata": t.get("wikidata")}.items() if v})

path = pathlib.Path(__file__).resolve().parent.parent / "data" / "poi.json"
path.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(len(out), "places,", sum("wikipedia" in p or "wikidata" in p for p in out), "with Wikipedia/Wikidata")
