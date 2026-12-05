"""Build a compact street-address lookup for Dallas County from Census TIGER/Line ADDRFEAT.

Usage: python3 build_streets.py tl_YYYY_48113_addrfeat.zip OUT_DIR

Writes OUT_DIR/streets.json:
  {"v": <tiger year>, "b": [base_lon, base_lat], "k": 100000,
   "s": {"PARK LN": [[lo, hi, x0, y0, x1, y1, ...], ...], ...}}
Coordinates are integers: round((lon - base_lon) * k), round((lat - base_lat) * k).
The page uses this to place a pin at "8300 block of Park Ln" or at "Shady Brook Ln / Park Ln"
without calling any outside geocoder.
"""
import json, os, re, sys, zipfile, io
import shapefile  # pyshp

BASE_LON, BASE_LAT, K = -97.10, 32.50, 100000
BBOX = (-97.08, 32.52, -96.45, 33.03)  # Dallas County with a margin


def norm(s):
    s = (s or "").upper().replace(".", " ").replace("-", " ").replace("'", "")
    return re.sub(r"\s+", " ", s).strip()


def num(v):
    m = re.match(r"\d+", str(v or "").strip())
    return int(m.group()) if m else None


def simplify(pts, tol=0.00003):
    """Douglas-Peucker in degrees (~3 m)."""
    if len(pts) < 3:
        return pts
    (x0, y0), (x1, y1) = pts[0], pts[-1]
    dx, dy = x1 - x0, y1 - y0
    L = (dx * dx + dy * dy) ** 0.5 or 1e-12
    best, idx = -1, 0
    for i in range(1, len(pts) - 1):
        x, y = pts[i]
        d = abs(dy * x - dx * y + x1 * y0 - y1 * x0) / L
        if d > best:
            best, idx = d, i
    if best <= tol:
        return [pts[0], pts[-1]]
    return simplify(pts[: idx + 1], tol)[:-1] + simplify(pts[idx:], tol)


def main(src, out_dir):
    year = (re.search(r"tl_(\d{4})_", os.path.basename(src)) or [None, "?"])[1]
    with zipfile.ZipFile(src) as z:
        names = z.namelist()
        get = lambda ext: io.BytesIO(z.read(next(n for n in names if n.lower().endswith(ext))))
        r = shapefile.Reader(shp=get(".shp"), shx=get(".shx"), dbf=get(".dbf"))
        fields = [f[0] for f in r.fields[1:]]
        streets, kept = {}, 0
        for sr in r.iterShapeRecords():
            rec = dict(zip(fields, sr.record))
            name = norm(rec.get("FULLNAME"))
            if not name:
                continue
            pts = [(x, y) for x, y in sr.shape.points]
            if not pts:
                continue
            xs, ys = [p[0] for p in pts], [p[1] for p in pts]
            if max(xs) < BBOX[0] or min(xs) > BBOX[2] or max(ys) < BBOX[1] or min(ys) > BBOX[3]:
                continue
            ns = [num(rec.get(f)) for f in ("LFROMHN", "LTOHN", "RFROMHN", "RTOHN")]
            ns = [n for n in ns if n is not None]
            if not ns:
                continue
            # Direction matters: the "from" number sits at the first vertex.
            frm = [n for n in (num(rec.get("LFROMHN")), num(rec.get("RFROMHN"))) if n is not None]
            to = [n for n in (num(rec.get("LTOHN")), num(rec.get("RTOHN"))) if n is not None]
            a = min(frm) if frm else min(ns)
            b = max(to) if to else max(ns)
            if a > b:  # numbers decrease along the line: store reversed so lo is at the first vertex
                pts = pts[::-1]
                a, b = b, a
                # after reversing, the smaller number is now at the start
            pts = simplify(pts)
            flat = [a, b]
            for x, y in pts:
                flat += [round((x - BASE_LON) * K), round((y - BASE_LAT) * K)]
            streets.setdefault(name, []).append(flat)
            kept += 1
    # merge duplicate records (same edge, several ranges) by exact geometry
    for name, segs in streets.items():
        seen = {}
        for s in segs:
            key = tuple(s[2:])
            if key in seen:
                t = seen[key]
                t[0], t[1] = min(t[0], s[0]), max(t[1], s[1])
            else:
                seen[key] = s
        streets[name] = list(seen.values())
    os.makedirs(out_dir, exist_ok=True)
    out = {"v": year, "b": [BASE_LON, BASE_LAT], "k": K, "s": streets}
    path = os.path.join(out_dir, "streets.json")
    with open(path, "w") as f:
        json.dump(out, f, separators=(",", ":"))
    print(f"{kept} segments, {len(streets)} street names, {os.path.getsize(path)/1e6:.1f} MB -> {path}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
