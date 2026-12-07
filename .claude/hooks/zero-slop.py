#!/usr/bin/env python3
"""Zero Slop gate for agent-written prose.

PostToolUse on Write/Edit (Claude Code) or apply_patch (Codex): scores changed
Markdown files and, once per file per
session, asks the agent to revise flagged prose.
PreToolUse on Bash: scores the body of `gh issue|pr create|edit|comment` and
denies the first attempt of a body at or above the gate; resending the same
body goes through, so deliberate wording is never stuck.

Never raises: any failure exits 0 without output.
"""
import hashlib
import json
import os
import shlex
import subprocess
import sys
import tempfile
from pathlib import Path

GATE = float(os.environ.get("ZS_GATE", "30"))
PROSE_SUFFIXES = {".md", ".mdx", ".markdown"}
SKIP_PARTS = {".claude", ".agents", ".rulesync", ".codex", ".git", "node_modules"}
GH_WRITES = {"create", "edit", "comment", "review"}
BODY_FLAGS = {"--body", "-b"}
BODY_FILE_FLAGS = {"--body-file", "-F"}
STATE = Path(tempfile.gettempdir()) / "zero-slop-hook.json"


ROOT = Path(__file__).resolve().parents[2]


def scorer():
    for base in (ROOT, Path.home()):
        for skills in (".claude/skills", ".agents/skills"):
            path = base / skills / "zero-slop/scripts/slopscore.py"
            if path.is_file():
                return path
    return None


def score(text):
    script = scorer()
    if script is None or not text.strip():
        return None
    proc = subprocess.run(
        [sys.executable, "-I", "-B", str(script), "--json"],
        input=text,
        capture_output=True,
        text=True,
        timeout=20,
        env={**os.environ, "ZS_NO_UPDATE_CHECK": "1"},
    )
    data = json.loads(proc.stdout)
    quotes = []
    for hit in sorted(data.get("hits", []), key=lambda h: -h.get("w", 0)):
        quote = hit.get("quote", "").strip()
        if quote and quote not in quotes:
            quotes.append(quote)
    return float(data["ai_likelihood"]), quotes[:6]


def seen(key):
    try:
        state = json.loads(STATE.read_text())
    except (OSError, ValueError):
        state = []
    if key in state:
        return True
    STATE.write_text(json.dumps((state + [key])[-500:]))
    return False


def flagged(quotes):
    return ", ".join(f'"{q}"' for q in quotes) or "sentence shape and rhythm"


def edited_paths(event):
    tool_input = event.get("tool_input", {})
    paths = [tool_input.get("file_path")]
    patch = tool_input.get("command")
    if event.get("tool_name") == "apply_patch" and isinstance(patch, str):
        for line in patch.splitlines():
            for header in ("*** Add File: ", "*** Update File: ", "*** Move to: "):
                if line.startswith(header):
                    paths.append(line[len(header):].strip())
    cwd = Path(event.get("cwd") or ROOT)
    return [cwd / p for p in dict.fromkeys(paths) if p]


def after_edit(event):
    notes = []
    for path in edited_paths(event):
        if path.suffix.lower() not in PROSE_SUFFIXES or SKIP_PARTS & set(path.parts):
            continue
        result = score(path.read_text(encoding="utf-8"))
        if result is None or result[0] < GATE:
            continue
        if seen(f"{event.get('session_id')}:{path}"):
            continue
        value, quotes = result
        notes.append(f"{path.name} scores {value:.0f}/100 (flagged: {flagged(quotes)})")
    if not notes:
        return None
    return {
        "hookSpecificOutput": {
            "hookEventName": "PostToolUse",
            "additionalContext": (
                f"zero-slop (gate {GATE:.0f}): {'; '.join(notes)}. Revise the prose you "
                "wrote in these files following the zero-slop skill: keep facts, code, "
                "links, frontmatter and voice; leave unrelated passages and deliberate "
                "wording alone."
            ),
        }
    }


def gh_body(command):
    try:
        args = shlex.split(command)
    except ValueError:
        return None
    for i, arg in enumerate(args[:-2]):
        if arg == "gh" and args[i + 1] in {"issue", "pr"} and args[i + 2] in GH_WRITES:
            break
    else:
        return None
    for i, arg in enumerate(args[:-1]):
        if arg in BODY_FLAGS:
            return args[i + 1]
        if arg in BODY_FILE_FLAGS and args[i + 1] != "-":
            return Path(args[i + 1]).read_text(encoding="utf-8")
    for arg in args:
        flag, _, value = arg.partition("=")
        if value and flag in BODY_FLAGS:
            return value
        if value and flag in BODY_FILE_FLAGS:
            return Path(value).read_text(encoding="utf-8")
    return None


def before_bash(event):
    body = gh_body(event.get("tool_input", {}).get("command", ""))
    if not body:
        return None
    result = score(body)
    if result is None or result[0] < GATE:
        return None
    if seen(hashlib.sha256(body.encode()).hexdigest()):
        return None
    value, quotes = result
    return {
        "hookSpecificOutput": {
            "hookEventName": "PreToolUse",
            "permissionDecision": "deny",
            "permissionDecisionReason": (
                f"zero-slop: this issue/PR text scores {value:.0f}/100 (gate {GATE:.0f}). "
                f"Flagged: {flagged(quotes)}. Rewrite it following the zero-slop skill, "
                "keeping every fact, link and code span, then rerun. Sending the same "
                "text again goes through."
            ),
        }
    }


def main():
    event = json.load(sys.stdin)
    handler = {"PostToolUse": after_edit, "PreToolUse": before_bash}.get(event.get("hook_event_name"))
    out = handler(event) if handler else None
    if out:
        print(json.dumps(out))


try:
    main()
except Exception:
    pass
sys.exit(0)
