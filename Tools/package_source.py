"""Create a portable source handoff. Never includes saves, binaries, keys or caches."""
from pathlib import Path
import hashlib
import zipfile

ROOT = Path(__file__).resolve().parents[1]
TOP = {"Config", "Source", "Content", "Tools", "Services", "Docs", "Tests", "Art"}
FILES = {"AIAgencyTycoon.uproject", "README.md", ".gitignore", ".gitattributes"}
SKIP = {"__pycache__", ".venv", ".git", "Saved", "Intermediate", "Binaries"}
BAD_SUFFIXES = {".pyc", ".key", ".db", ".tmp", ".blend1"}
def package():
    destination = ROOT / "Dist"
    destination.mkdir(exist_ok=True)
    archive = destination / "AI_Agency_Tycoon_Source.zip"
    paths = [p for p in ROOT.rglob("*") if p.is_file()
             and (p.relative_to(ROOT).parts[0] in TOP or p.relative_to(ROOT).as_posix() in FILES)
             and not set(p.relative_to(ROOT).parts).intersection(SKIP)
             and p.suffix.lower() not in BAD_SUFFIXES and p.name != ".env"]
    with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as output:
        for path in sorted(paths):
            output.write(path, "AI_Agency_Tycoon/" + path.relative_to(ROOT).as_posix())
    with zipfile.ZipFile(archive) as check:
        if check.testzip():
            raise RuntimeError("Archive integrity failed")
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    (destination / "AI_Agency_Tycoon_Source.sha256").write_text(digest + "  " + archive.name + "\n")
    print(f"{archive}\n{len(paths)} files, {archive.stat().st_size:,} bytes\nSHA256 {digest}")
if __name__ == "__main__":
    package()

