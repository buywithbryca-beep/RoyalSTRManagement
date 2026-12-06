#!/usr/bin/env python3
"""Build the independent portfolio page from its complete HTML source and local media."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "source" / "index.template.html"
OUTPUT = ROOT / "site" / "index.html"
PREFIX = "https://xmyipuurzelvuzymimlq.supabase.co/storage/v1/object/public/investor-portfolios/"
FILES = ("Currie-Investor-Portfolio.pdf", "Radium-Investor-Portfolio.pdf", "Currie-cover.webp", "Radium-cover.webp")


def build():
    for filename in FILES:
        path = ROOT / "site" / "media" / filename
        if not path.is_file() or path.stat().st_size == 0:
            raise SystemExit(f"Missing portable media file: {path}")
    html = SOURCE.read_text(encoding="utf-8").replace(PREFIX, "media/")
    html = html.replace("media/Radium-Investor-Portfolio-Seven-Pages-Redacted.pdf", "media/Radium-Investor-Portfolio.pdf")
    html = re.sub(r"\?download=(?:Currie|Radium)-Investor-Portfolio\.pdf", "", html)
    if PREFIX in html or "/manus-storage/" in html:
        raise SystemExit("Unexpected platform media dependency in portable output")
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(html, encoding="utf-8")
    print(f"Built {OUTPUT}; all four local media files present.")


if __name__ == "__main__":
    build()
