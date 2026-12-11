"""Builds campuslost_matcher_kaggle.ipynb from train_matcher.py (percent format).

The notebook is self-contained: its first cells write shared_spec.json,
eval_pairs.json, matcher_features.py and synth.py into the Kaggle working folder.
Re-run after changing any of those files:  python ml/build_notebook.py
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))


def lines(text):
    out = text.splitlines(keepends=True)
    if out and not out[-1].endswith("\n"):
        out[-1] += "\n"
    return out


def code(src):
    return {"cell_type": "code", "execution_count": None, "metadata": {}, "outputs": [], "source": lines(src)}


def md(src):
    return {"cell_type": "markdown", "metadata": {}, "source": lines(src)}


def read(name):
    with open(os.path.join(HERE, name), encoding="utf-8") as fh:
        return fh.read()


cells = []
script = read("train_matcher.py").replace(
    'QUICK = os.environ.get("QUICK") == "1" or "--quick" in sys.argv',
    "QUICK = False  # set True for a fast smoke run (a few minutes)",
)
chunks = script.split("# %%")
for chunk in chunks:
    if not chunk.strip():
        continue
    if chunk.startswith(" [markdown]"):
        body = chunk[len(" [markdown]"):].strip("\n")
        cells.append(md("\n".join(l[2:] if l.startswith("# ") else l.lstrip("#") for l in body.splitlines())))
        if len(cells) == 1:
            cells.append(md("### Support files\nThese cells write the shared campus/tokenizer spec, the hand-written "
                            "evaluation set and the helper modules used below."))
            for name in ("shared_spec.json", "eval_pairs.json", "matcher_features.py", "synth.py"):
                cells.append(code(f"%%writefile {name}\n{read(name)}"))
    else:
        cells.append(code(chunk.strip("\n")))

nb = {
    "cells": cells,
    "metadata": {
        "kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"},
        "language_info": {"name": "python"},
        "kaggle": {"accelerator": "nvidiaTeslaT4", "isInternetEnabled": True, "isGpuEnabled": True},
    },
    "nbformat": 4,
    "nbformat_minor": 5,
}
out = os.path.join(HERE, "campuslost_matcher_kaggle.ipynb")
with open(out, "w", encoding="utf-8") as fh:
    json.dump(nb, fh, indent=1)
print(f"wrote {out} ({len(cells)} cells)")
