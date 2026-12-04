"""Offline tests for the editorial gate; no credentials or upload."""
import tempfile
import unittest
import uuid
from pathlib import Path
from PIL import Image
from prepare_publication import prepare
from verify_rendered import verify

class PrepareTest(unittest.TestCase):
    def test_gate_and_cleanup(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = root / "synthetic.pdf"
            pages = [Image.new("RGB", (300, 420), c) for c in ("red", "blue")]
            pages[0].save(source, save_all=True, append_images=pages[1:])
            book = str(uuid.uuid4())
            output = root / "verified"
            with self.assertRaises(ValueError):
                prepare(source, output, book, 3)
            self.assertFalse(output.exists())
            self.assertEqual(set(root.iterdir()), {source})
            evidence = prepare(source, output, book, 2)
            self.assertEqual(evidence, verify(output, book, 2))
            self.assertEqual(evidence["pages"], 2)
            self.assertEqual([p["ordinal"] for p in evidence["evidence"]], [1, 2])
            self.assertTrue(all(len(p["sha256"]) == 64 for p in evidence["evidence"]))
            with self.assertRaises(FileExistsError):
                prepare(source, output, book, 2)
            self.assertEqual(evidence, verify(output, book, 2))

if __name__ == "__main__":
    unittest.main()
