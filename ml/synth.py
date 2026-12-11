"""Synthetic lost/found report generator for the Atria campus.

There is no labelled history of real CampusLost matches yet, so the model learns
from simulated reports: one hidden "true object" is described once by its owner
(lost report) and once by a finder (found report), each with the kind of noise
real people add (different words, missing brand, colour variants, typos, details
only one side noticed, the finder handing it in somewhere else, a few days' gap).
Negatives are other objects of the same category, including hard ones that share
colour, brand and place but differ in the details that matter.
"""
import random
from datetime import datetime, timedelta, timezone

from matcher_features import CATEGORIES, ZONES, FLOORS

COLORS = {
    "black": ["black", "jet black"],
    "white": ["white", "off white", "cream"],
    "gray": ["grey", "gray", "silver", "ash"],
    "blue": ["blue", "navy blue", "dark blue", "sky blue", "navy", "teal"],
    "red": ["red", "maroon", "wine red"],
    "pink": ["pink", "rose", "peach"],
    "green": ["green", "olive green", "mint green"],
    "yellow": ["yellow", "mustard"],
    "orange": ["orange"],
    "purple": ["purple", "lavender", "violet"],
    "brown": ["brown", "tan", "beige"],
    "gold": ["gold", "golden"],
    "transparent": ["transparent", "clear"],
}

FIRST = ["Rahul", "Priya", "Ananya", "Rohan", "Kavya", "Arjun", "Sneha", "Vikram", "Meera", "Karthik",
         "Divya", "Aditya", "Pooja", "Nikhil", "Shreya", "Varun", "Lakshmi", "Harsha", "Nandini", "Suresh"]
LAST = ["Sharma", "Rao", "Reddy", "Iyer", "Kumar", "Nair", "Gowda", "Patil", "Shetty", "Menon", "Joshi", "Hegde"]
DEPTS = ["CS", "IS", "EC", "ME", "CV", "AI", "EE"]


def _usn(r):
    return f"1AT{r.randint(20, 25)}{r.choice(DEPTS)}{r.randint(1, 180):03d}"


def _name(r):
    return f"{r.choice(FIRST)} {r.choice(LAST)}"


# category -> nouns, brands (with optional models), colour families, distinguishing marks,
# identifier kinds, and how often the object has an identifier at all.
CATS = {
    "id-card": dict(nouns=["ID card", "college ID card", "student ID", "identity card", "ID card with tag"],
                    brands=[], colors=["blue", "red", "black", "white"],
                    marks=["with a {c} lanyard", "inside a transparent holder", "with a bus pass behind it",
                           "photo is a bit faded", "tag is torn at the clip"],
                    idents=["usn", "name"], id_rate=0.95),
    "wallet": dict(nouns=["wallet", "purse", "leather wallet", "card holder", "bifold wallet"],
                   brands=["Wildcraft", "Tommy Hilfiger", "Woodland", "Levis", "Puma", "Allen Solly"],
                   colors=["black", "brown", "red", "blue"],
                   marks=["has a small photo inside", "corner is torn", "has a coin zip pocket",
                          "contains a bus pass", "stitching coming off on one side", "has some cash and cards"],
                   idents=["name", "card4"], id_rate=0.7),
    "phone": dict(nouns=["phone", "mobile", "smartphone", "mobile phone", "cellphone"],
                  brands=["Samsung Galaxy M14", "iPhone 13", "Redmi Note 12", "OnePlus Nord CE 3", "Realme Narzo 60",
                          "Vivo Y21", "Poco X5", "iPhone 11", "Samsung Galaxy A34", "Motorola G54"],
                  colors=["black", "blue", "white", "green", "purple", "gray"],
                  marks=["screen is cracked at the top", "has a {c} back cover", "transparent back cover",
                         "sticker on the back", "pop socket on the back", "lock screen is a photo of a dog",
                         "lock screen shows a mountain wallpaper"],
                  idents=["imei4"], id_rate=0.35),
    "keys": dict(nouns=["keys", "key bunch", "bike keys", "set of keys", "scooter key", "room keys"],
                 brands=["Honda", "TVS", "Bajaj", "Hero", "Royal Enfield", "Godrej", "Suzuki"],
                 colors=["red", "black", "blue", "yellow", "green", "gray"],
                 marks=["with a {c} keychain", "3 keys on a ring", "Doraemon keychain", "bottle opener keychain",
                        "has a small torch keychain", "one key has a blue rubber cap"],
                 idents=["plate"], id_rate=0.5),
    "laptop": dict(nouns=["laptop", "notebook laptop", "laptop computer"],
                   brands=["Dell Inspiron 15", "HP Pavilion", "Lenovo IdeaPad Slim 3", "Asus Vivobook 15",
                           "Apple MacBook Air", "Acer Aspire 7", "HP Victus"],
                   colors=["gray", "black", "blue"],
                   marks=["stickers all over the lid", "in a {c} sleeve", "keyboard has a missing key",
                          "a dent on the corner", "anime sticker near the touchpad"],
                   idents=["serial4", "name"], id_rate=0.5),
    "earphones": dict(nouns=["earphones", "earbuds", "airpods", "headphones", "neckband", "wireless earbuds"],
                      brands=["boAt Airdopes 141", "Noise Buds VS104", "JBL Tune 230", "Sony WH-1000XM4",
                              "Realme Buds Air 3", "OnePlus Buds Z2", "boAt Rockerz 255", "Apple AirPods"],
                      colors=["black", "white", "blue", "gray"],
                      marks=["case has scratches", "one bud is missing", "case has a name sticker",
                             "silicone cover on the case", "left side has a tape mark"],
                      idents=[], id_rate=0.0),
    "charger": dict(nouns=["charger", "adapter", "laptop charger", "type C cable", "phone charger", "charging brick"],
                    brands=["Dell", "HP", "Apple", "Samsung", "OnePlus", "Mi", "Lenovo"],
                    colors=["black", "white"],
                    marks=["65W", "with a long cable", "tape wrapped near the plug", "braided cable",
                           "has a name written with marker"],
                    idents=[], id_rate=0.0),
    "calculator": dict(nouns=["calculator", "scientific calculator"],
                       brands=["Casio fx-991ES Plus", "Casio fx-82MS", "Casio fx-991CW", "Citizen"],
                       colors=["black", "gray", "blue", "white"],
                       marks=["name scratched on the back", "sticker on the cover", "cover is missing",
                              "solar panel is scratched"],
                       idents=["name", "usn"], id_rate=0.45),
    "water-bottle": dict(nouns=["water bottle", "bottle", "flask", "sipper", "steel bottle"],
                         brands=["Milton", "Cello", "Borosil", "Tupperware", "Decathlon", "Signoraware"],
                         colors=["blue", "black", "gray", "green", "pink", "red", "purple"],
                         marks=["dent at the bottom", "stickers on it", "steel body", "with a carry strap",
                                "cap is a different colour", "name written on the cap"],
                         idents=[], id_rate=0.0),
    "bag": dict(nouns=["bag", "backpack", "laptop bag", "college bag", "sling bag", "tote bag"],
                brands=["Wildcraft", "American Tourister", "Skybags", "Puma", "Nike", "F Gear", "Safari"],
                colors=["black", "blue", "gray", "red", "green", "brown"],
                marks=["has notebooks inside", "lunch box inside", "keychain on the zip",
                       "torn strap on the left", "rain cover in the front pocket", "badge pinned on the front"],
                idents=["name", "usn"], id_rate=0.3),
    "books-notes": dict(nouns=["notebook", "record book", "textbook", "notes", "lab record"],
                        brands=["Classmate", "Navneet", "Pearson"],
                        colors=["blue", "brown", "red", "black", "green"],
                        marks=["subject is DBMS", "subject is Operating Systems", "spiral bound",
                               "brown paper cover", "Maths 3 notes", "physics lab record"],
                        idents=["name", "usn"], id_rate=0.75),
    "umbrella": dict(nouns=["umbrella", "foldable umbrella", "long umbrella"],
                     brands=["Popy", "Johns", "Citizen"],
                     colors=["black", "blue", "red", "pink", "purple", "green"],
                     marks=["wooden handle", "one spoke is broken", "checked pattern", "comes with a cover",
                            "floral print"],
                     idents=[], id_rate=0.0),
    "watch-jewellery": dict(nouns=["watch", "smartwatch", "bracelet", "ring", "chain", "earring"],
                            brands=["Titan", "Fastrack", "Casio", "Noise ColorFit", "Fire-Boltt", "Apple Watch"],
                            colors=["black", "gold", "gray", "brown", "pink"],
                            marks=["leather strap", "metal strap", "engraved initials", "scratched dial",
                                   "silicone band"],
                            idents=["engraving"], id_rate=0.25),
    "clothing": dict(nouns=["jacket", "hoodie", "sweatshirt", "scarf", "cap", "sweater"],
                     brands=["Nike", "Adidas", "H&M", "Puma", "Roadster", "Decathlon"],
                     colors=["black", "blue", "gray", "red", "green", "white", "brown"],
                     marks=["size M", "size L", "stain on the hood", "zipper is broken", "college logo on the back"],
                     idents=[], id_rate=0.0),
    "spectacles": dict(nouns=["spectacles", "specs", "glasses", "sunglasses", "reading glasses"],
                       brands=["Lenskart", "Ray-Ban", "Titan Eye Plus", "Vincent Chase"],
                       colors=["black", "brown", "gold", "transparent", "blue"],
                       marks=["in a {c} case", "round frame", "left lens is scratched", "blue cut lenses",
                              "thin metal frame"],
                       idents=[], id_rate=0.0),
    "other": dict(nouns=["lunch box", "tiffin box", "pencil pouch", "power bank", "pen drive", "helmet",
                         "geometry box"],
                  brands=["Milton", "Mi", "SanDisk", "Steelbird", "Classmate", "Ambrane"],
                  colors=["black", "blue", "red", "gray", "green"],
                  marks=["name sticker on it", "scratched surface", "has a strap", "missing lid"],
                  idents=["name"], id_rate=0.3),
}

ZONE_IDS = [z for z in ZONES if z != "other"]
OTHER_PLACES = ["near the stationery shop", "bus stop outside campus", "auditorium lobby", "basketball court",
                "temple near hostel", "ATM near front gate"]
WHERE = {
    "lost": ["somewhere in {z}", "at {z}", "near {z}", "around {z}", "in the {z}"],
    "found": ["at {z}", "near {z}", "on a bench in {z}", "on the floor of {z}", "lying in {z}"],
}


def _typo(r, word):
    if len(word) < 5:
        return word
    i = r.randint(1, len(word) - 2)
    return word[:i] + word[i + 1] + word[i] + word[i + 2:]


def _maybe_typo(r, text, p=0.05):
    return " ".join(_typo(r, w) if r.random() < p else w for w in text.split(" "))


def make_object(r, category=None, like=None):
    """A hidden 'true object'. `like` makes a hard negative sharing surface traits."""
    category = category or r.choice(list(CATS))
    spec = CATS[category]
    obj = {"category": category}
    if like is not None:
        obj["family"] = like["family"] if r.random() < 0.8 else r.choice(spec["colors"])
        obj["brand"] = like["brand"] if r.random() < 0.6 else (r.choice(spec["brands"]) if spec["brands"] else "")
        obj["noun"] = like["noun"] if r.random() < 0.5 else r.choice(spec["nouns"])
        obj["zone"] = like["zone"] if r.random() < 0.6 else r.choice(ZONE_IDS)
        base_time = like["time"] + timedelta(hours=r.uniform(-30, 48))
    else:
        obj["family"] = r.choice(spec["colors"])
        obj["brand"] = r.choice(spec["brands"]) if spec["brands"] and r.random() < 0.8 else ""
        obj["noun"] = r.choice(spec["nouns"])
        obj["zone"] = r.choice(ZONE_IDS)
        base_time = datetime(2026, 1, 5, tzinfo=timezone.utc) + timedelta(days=r.uniform(0, 300))
    obj["time"] = base_time.replace(minute=0, second=0, microsecond=0)
    obj["floor"] = r.choice(FLOORS) if ZONES[obj["zone"]]["indoor"] and r.random() < 0.7 else None
    marks = r.sample(spec["marks"], k=min(len(spec["marks"]), r.choice([1, 2, 2, 3])))
    mc = r.choice(sum(COLORS.values(), []))
    obj["marks"] = [m.replace("{c}", mc) for m in marks]
    obj["ident"] = None
    if spec["idents"] and r.random() < spec["id_rate"]:
        kind = r.choice(spec["idents"])
        if kind == "usn":
            obj["ident"] = ("USN", _usn(r))
        elif kind == "name":
            obj["ident"] = ("name", _name(r))
        elif kind == "card4":
            obj["ident"] = ("card ending", f"{r.randint(1000, 9999)}")
        elif kind == "imei4":
            obj["ident"] = ("IMEI ending", f"{r.randint(1000, 9999)}")
        elif kind == "plate":
            obj["ident"] = ("number plate", f"KA {r.randint(1, 60):02d} {r.choice('ABCDEHJKMN')}{r.choice('ABCDEHJKMN')} {r.randint(1000, 9999)}")
        elif kind == "serial4":
            obj["ident"] = ("serial ending", f"{r.choice('ABCDXYZ')}{r.randint(100, 999)}{r.choice('KLMNPQ')}{r.randint(1, 9)}")
        elif kind == "engraving":
            obj["ident"] = ("engraved", f"{r.choice(FIRST)[0]}{r.choice(LAST)[0]} {r.randint(2015, 2025)}")
    return obj


def _ident_phrase(r, ident, side):
    kind, value = ident
    if kind == "USN":
        return r.choice([f"USN {value}", f"my USN is {value}", f"USN: {value}"]) if side == "lost" else r.choice([f"USN {value}", f"USN on it: {value}"])
    if kind == "name":
        return r.choice([f"my name {value} is on it", f"name: {value}", f"has my name {value}"]) if side == "lost" else r.choice([f"name on it: {value}", f"name written {value}"])
    return f"{kind} {value}"


def _date_iso(t):
    return t.strftime("%Y-%m-%dT%H:%M:%S.000Z")


def describe(r, obj, side, at_zone, at_floor, at_time):
    """Write one report about `obj` as either the owner (lost) or a finder (found)."""
    cat = obj["category"]
    spec = CATS[cat]
    knows = 0.9 if side == "lost" else 0.65
    color_word = r.choice(COLORS[obj["family"]]) if r.random() < (0.92 if side == "lost" else 0.85) else ""
    brand = obj["brand"] if obj["brand"] and r.random() < (0.85 if side == "lost" else 0.6) else ""
    brand_short = brand.split(" ")[0] if brand and r.random() < 0.5 else brand
    if brand_short and r.random() < 0.08:
        brand_short = _typo(r, brand_short)
    noun = obj["noun"] if r.random() < 0.6 else r.choice(spec["nouns"])
    marks = [m for m in obj["marks"] if r.random() < (0.75 if side == "lost" else 0.5)]

    title_bits = [b for b in [color_word.title() if color_word and r.random() < 0.8 else "",
                              brand_short if brand_short and r.random() < 0.7 else "", noun] if b]
    title = " ".join(title_bits)
    if side == "found" and r.random() < 0.3:
        title = f"Found {title[0].lower()}{title[1:]}" if title else "Found item"
    title = title[:80]

    zone_label = ZONES[at_zone]["label"] if at_zone != "other" else "campus"
    where = r.choice(WHERE[side]).format(z=zone_label)
    desc_noun = " ".join(b for b in [color_word, brand_short, noun] if b)
    if side == "lost":
        opener = r.choice([f"Lost my {desc_noun} {where}.", f"I lost my {desc_noun} {where}.",
                           f"Misplaced my {desc_noun} {where}.", f"Can't find my {desc_noun}, last had it {where}.",
                           f"{desc_noun} lost {where}."])
    else:
        opener = r.choice([f"Found a {desc_noun} {where}.", f"Someone left a {desc_noun} {where}.",
                           f"Picked up a {desc_noun} {where}.", f"{desc_noun} found {where}.",
                           f"Found this {where}."])
    sentences = [opener] + [m[0].upper() + m[1:] + "." for m in marks]

    hidden = ""
    if obj["ident"]:
        if side == "lost" and r.random() < 0.65:
            sentences.append(_ident_phrase(r, obj["ident"], side).capitalize() + ".")
        elif side == "found" and r.random() < 0.7:
            phrase = _ident_phrase(r, obj["ident"], side)
            # Finders of sensitive items usually keep identifiers private.
            if CATEGORIES[cat]["sensitive"] or r.random() < 0.5:
                hidden = phrase
            else:
                sentences.append(phrase.capitalize() + ".")
    if side == "found" and not hidden and r.random() < 0.25 and obj["marks"]:
        hidden = r.choice(obj["marks"])
    if r.random() < 0.15:
        sentences.append(r.choice(["Please contact me.", "Please help.", "It's urgent.", "Thanks.", ""]))
    description = _maybe_typo(r, " ".join(s for s in sentences if s))
    if r.random() < 0.1:
        description = opener  # terse reports are common

    item = {
        "type": side,
        "category": cat,
        "title": title or noun,
        "description": description[:1000],
        "color": color_word if color_word and r.random() < 0.7 else "",
        "brand": brand if brand and r.random() < 0.6 else "",
        "zone": at_zone,
        "floor": at_floor,
        "locationDetail": r.choice(OTHER_PLACES) if at_zone == "other" else (r.choice(["", "", "near the entrance", "second row", "near the water cooler", "by the window"])),
        "date": _date_iso(at_time),
        "hiddenDetail": hidden if side == "found" else "",
        "status": "open",
    }
    return item


def _neighbour(r, zone, hops):
    current = zone
    for _ in range(hops):
        adj = ZONES[current]["adjacent"]
        if not adj:
            break
        current = r.choice(adj)
    return current


def lost_report(r, obj):
    t = obj["time"] + timedelta(hours=r.choice([0, 0, 1, 2, 5, 20]))
    zone = obj["zone"] if r.random() < 0.9 else _neighbour(r, obj["zone"], 1)
    floor = obj["floor"] if zone == obj["zone"] and r.random() < 0.85 else (
        r.choice(FLOORS) if ZONES[zone]["indoor"] and r.random() < 0.4 else None)
    if r.random() < 0.03:
        zone, floor = "other", None
    return describe(r, obj, "lost", zone, floor, obj["time"]), t


def found_report(r, obj, lost_time):
    u = r.random()
    if u < 0.55:
        zone = obj["zone"]
    elif u < 0.8:
        zone = _neighbour(r, obj["zone"], 1)
    elif u < 0.9:
        zone = _neighbour(r, obj["zone"], 2)
    elif u < 0.97:
        zone = r.choice(ZONE_IDS)
    else:
        zone = "other"
    floor = None
    if zone != "other" and ZONES[zone]["indoor"]:
        if zone == obj["zone"] and obj["floor"] and r.random() < 0.75:
            floor = obj["floor"]
        elif r.random() < 0.5:
            floor = r.choice(FLOORS)
    delay = r.expovariate(1 / 1.2) * 24 - r.choice([0, 0, 0, 6, 12])
    t = obj["time"] + timedelta(hours=max(-20, min(24 * 20, delay)))
    return describe(r, obj, "found", zone, floor, t)


def valid_pair(lost, found):
    from matcher_features import to_ms, MS_PER_DAY
    return lost["category"] == found["category"] and to_ms(found["date"]) >= to_ms(lost["date"]) - MS_PER_DAY


def generate(n_objects, seed=7, found_rate=0.75, n_random_neg=3, n_hard_neg=2):
    """Returns (pairs, triplets).
    pairs: dicts {lost, found, label, group} for the classifier.
    triplets: (object_id, lost_text, found_text, hard_negative_text) for embedding fine-tuning."""
    from matcher_features import embed_text
    r = random.Random(seed)
    pairs, triplets = [], []
    for g in range(n_objects):
        obj = make_object(r)
        lost, _ = lost_report(r, obj)
        pos = found_report(r, obj, lost["date"]) if r.random() < found_rate else None
        negs = []
        for _ in range(n_random_neg):
            other = make_object(r, category=obj["category"])
            other["time"] = obj["time"] + timedelta(hours=r.uniform(-20, 24 * 18))
            negs.append(found_report(r, other, lost["date"]))
        for _ in range(n_hard_neg):
            other = make_object(r, category=obj["category"], like=obj)
            negs.append(found_report(r, other, lost["date"]))
        if pos is not None and valid_pair(lost, pos):
            pairs.append({"lost": lost, "found": pos, "label": 1, "group": g})
        for neg in negs:
            if valid_pair(lost, neg):
                pairs.append({"lost": lost, "found": neg, "label": 0, "group": g})
        if pos is not None:
            triplets.append((g, embed_text(lost), embed_text(pos), embed_text(negs[-1])))
    return pairs, triplets
