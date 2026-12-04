"""Single offline editorial gate: render, verify and report. No upload."""
import argparse
import json
import tempfile
from pathlib import Path
from render_pdf import render
from verify_rendered import verify

def prepare(pdf, output, book_id, expected_pages, dpi=144, quality=82):
    if expected_pages < 1:
        raise ValueError("Expected page count must be positive")
    output = Path(output).resolve()
    repo = Path(__file__).resolve().parents[1]
    if output == repo or repo in output.parents:
        raise ValueError("Output must remain outside repository")
    if output.exists():
        raise FileExistsError("Use a new private output directory")
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as tmp:
        stage = Path(tmp) / "verified"
        rendered = render(pdf, stage, book_id, dpi, quality)
        if rendered["pages"] != expected_pages:
            raise ValueError("PDF differs from approved editorial page count")
        evidence = verify(stage, book_id, expected_pages)
        if evidence["bytes"] != rendered["bytes"]:
            raise ValueError("Rendered byte count differs from verified count")
        if output.exists():
            raise FileExistsError("Output already exists")
        stage.rename(output)
    return evidence

if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("pdf")
    p.add_argument("output")
    p.add_argument("book_id")
    p.add_argument("expected_pages", type=int)
    p.add_argument("--dpi", type=int, default=144)
    p.add_argument("--quality", type=int, default=82)
    a = p.parse_args()
    print(json.dumps(prepare(a.pdf, a.output, a.book_id, a.expected_pages, a.dpi, a.quality), indent=2))
