"""Offline regression tests; synthetic images only. Run: python -m unittest discover -s biblioteca-dev -p 'test_verify_rendered.py'."""
import hashlib
import json
import tempfile
import unittest
from pathlib import Path
from PIL import Image
from verify_rendered import verify, compare_approved

BOOK = "12345678-1234-4234-8234-123456789abc"

class VerifyRenderedTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.folder = self.root / BOOK
        self.folder.mkdir()
        self.rows = []
        for i in (1, 2):
            Image.new("RGB", (20, 30), "white").save(self.folder / f"{i}.webp", "WEBP")
            self.rows.append(dict(book_id=BOOK, ordinal=i, object_name=f"{BOOK}/{i}.webp", width_px=20, height_px=30))
        self.manifest()

    def manifest(self):
        (self.root / "manifest.json").write_text(json.dumps(self.rows), encoding="utf-8")

    def test_valid_and_hash(self):
        result = verify(self.root, BOOK, 2)
        self.assertEqual(result["pages"], 2)
        self.assertEqual(result["bytes"], sum(p.stat().st_size for p in self.folder.iterdir()))
        self.assertEqual(result["evidence"][0]["sha256"], hashlib.sha256((self.folder / "1.webp").read_bytes()).hexdigest())

    def test_missing_page(self):
        (self.folder / "2.webp").unlink()
        with self.assertRaises(ValueError):
            verify(self.root, BOOK, 2)

    def test_extra_page(self):
        (self.folder / "3.webp").touch()
        with self.assertRaises(ValueError):
            verify(self.root, BOOK, 2)

    def test_wrong_dimensions(self):
        self.rows[0]["width_px"] = 21
        self.manifest()
        with self.assertRaises(ValueError):
            verify(self.root, BOOK, 2)

    def test_wrong_order(self):
        self.rows.reverse()
        self.manifest()
        with self.assertRaises(ValueError):
            verify(self.root, BOOK, 2)

    def test_corrupt_image(self):
        (self.folder / "1.webp").write_bytes(b"not an image")
        with self.assertRaises(OSError):
            verify(self.root, BOOK, 2)

    def test_wrong_count(self):
        with self.assertRaises(ValueError):
            verify(self.root, BOOK, 3)

    def test_symlink_page(self):
        page = self.folder / "1.webp"
        target = self.root / "external.webp"
        page.rename(target)
        page.symlink_to(target)
        with self.assertRaises(ValueError):
            verify(self.root, BOOK, 2)

    def test_symlink_manifest(self):
        manifest = self.root / "manifest.json"
        target = self.root / "external.json"
        manifest.rename(target)
        manifest.symlink_to(target)
        with self.assertRaisesRegex(ValueError, "Invalid manifest file"):
            verify(self.root, BOOK, 2)

    def test_directory_manifest(self):
        manifest = self.root / "manifest.json"
        manifest.unlink()
        manifest.mkdir()
        with self.assertRaisesRegex(ValueError, "Invalid manifest file"):
            verify(self.root, BOOK, 2)

    def test_approved_unchanged(self):
        approved = verify(self.root, BOOK, 2)
        self.assertEqual(compare_approved(verify(self.root, BOOK, 2), approved), approved)

    def test_approved_changed_page(self):
        approved = verify(self.root, BOOK, 2)
        Image.new("RGB", (20, 30), "black").save(self.folder / "1.webp", "WEBP")
        with self.assertRaisesRegex(ValueError, "differs from approved evidence"):
            compare_approved(verify(self.root, BOOK, 2), approved)

    def test_approved_changed_manifest(self):
        approved = verify(self.root, BOOK, 2)
        (self.root / "manifest.json").write_text(json.dumps(self.rows, indent=2), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "differs from approved evidence"):
            compare_approved(verify(self.root, BOOK, 2), approved)

if __name__ == "__main__":
    unittest.main()
