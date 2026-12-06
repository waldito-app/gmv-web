"""Validate private rendered pages before upload; no network or credentials."""
import argparse
import hashlib
import json
import uuid
from pathlib import Path
from PIL import Image

def verify(directory, book_id, expected_pages):
    root = Path(directory).resolve(strict=True)
    repo = Path(__file__).resolve().parents[1]
    if root == repo or repo in root.parents:
        raise ValueError("Private files must remain outside repository")
    book = str(uuid.UUID(book_id))
    if expected_pages < 1:
        raise ValueError("Expected page count must be positive")
    manifest = root / "manifest.json"
    if manifest.is_symlink() or not manifest.is_file():
        raise ValueError("Invalid manifest file")
    manifest_bytes = manifest.read_bytes()
    rows = json.loads(manifest_bytes.decode("utf-8"))
    if not isinstance(rows, list) or len(rows) != expected_pages:
        raise ValueError("Unexpected manifest length")
    expected = {f"{i}.webp" for i in range(1, expected_pages + 1)}
    folder = root / book
    if folder.is_symlink() or {p.name for p in folder.iterdir()} != expected:
        raise ValueError("Unexpected page files")
    evidence = []
    for i, row in enumerate(rows, 1):
        name = f"{book}/{i}.webp"
        if (row["book_id"], row["ordinal"], row["object_name"]) != (book, i, name):
            raise ValueError(f"Invalid manifest row {i}")
        path = root / name
        if path.is_symlink() or not path.is_file():
            raise ValueError(f"Invalid page file {i}")
        with Image.open(path) as img:
            if img.format != "WEBP" or img.size != (row["width_px"], row["height_px"]) or max(img.size) > 3000:
                raise ValueError(f"Invalid image metadata {i}")
            img.load()
        data = path.read_bytes()
        evidence.append({"ordinal": i, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()})
    return {"book_id": book, "pages": expected_pages, "manifest_sha256": hashlib.sha256(manifest_bytes).hexdigest(), "bytes": sum(x["bytes"] for x in evidence), "evidence": evidence}

def compare_approved(actual, approved):
    """Fail closed if any page or publication metadata differs from trusted evidence."""
    if actual != approved:
        raise ValueError("Rendered publication differs from approved evidence")
    return actual

if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("directory")
    p.add_argument("book_id")
    p.add_argument("expected_pages", type=int)
    mode = p.add_mutually_exclusive_group(required=True)
    mode.add_argument("--approved-evidence", type=Path, help="Trusted reference JSON stored separately from rendered pages")
    mode.add_argument("--generate-evidence", action="store_true", help="Generate candidate evidence for editorial review only; does not approve publication")
    a = p.parse_args()
    actual = verify(a.directory, a.book_id, a.expected_pages)
    if a.approved_evidence is not None:
        reference = a.approved_evidence.resolve(strict=True)
        root = Path(a.directory).resolve(strict=True)
        if root == reference or root in reference.parents:
            raise ValueError("Approved evidence must be stored separately from rendered pages")
        compare_approved(actual, json.loads(reference.read_text(encoding="utf-8")))
    print(json.dumps(actual, indent=2))
