"""Source/package checks, not a replacement for Unreal Header Tool or Blender QA."""
from pathlib import Path
import ast
import json
import sys

ROOT = Path(__file__).resolve().parents[1]

def main():
    problems = []
    checked = 0
    for path in ROOT.rglob("*"):
        if not path.is_file() or any(part in {".git", "Saved", "Intermediate", "__pycache__", ".venv"} for part in path.parts):
            continue
        if path.suffix == ".py":
            try:
                ast.parse(path.read_text(encoding="utf-8-sig"), filename=str(path))
                checked += 1
            except SyntaxError as error:
                problems.append(f"{path.relative_to(ROOT)}: {error}")
        elif path.suffix in {".json", ".uproject"}:
            try:
                json.loads(path.read_text(encoding="utf-8-sig"))
                checked += 1
            except ValueError as error:
                problems.append(f"{path.relative_to(ROOT)}: {error}")
        elif path.suffix == ".h":
            lines = path.read_text(encoding="utf-8-sig").splitlines()
            includes = [line for line in lines if line.startswith("#include")]
            generated = [line for line in includes if ".generated.h" in line]
            if generated and includes[-1] != generated[-1]:
                problems.append(f"{path.relative_to(ROOT)}: generated include must be last")
            checked += 1
    for required in ["AIAgencyTycoon.uproject", "Source/AIAgencyTycoon/AIAgencyTycoon.Build.cs",
                     "Source/AIAgencyTycoon.Target.cs", "Source/AIAgencyTycoonEditor.Target.cs",
                     "Config/DefaultEngine.ini"]:
        if not (ROOT / required).is_file():
            problems.append("Missing: " + required)
    if problems:
        print("\n".join(problems))
        return 1
    print(f"PASS: {checked} Python/JSON/header files checked. Engine/runtime verification still required.")
    return 0

if __name__ == "__main__":
    sys.exit(main())

