"""CLI script to run reproducible training and write artifacts + evaluation metadata."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.models.job_risk_pipeline import (
    DEFAULT_ARTIFACT_PATH,
    DEFAULT_FIXTURE_PATH,
    DEFAULT_METADATA_PATH,
    train_and_evaluate,
)


def main() -> None:
    parser = argparse.ArgumentParser(description="Train SkillBridge AI Job Risk Classifier")
    parser.add_argument(
        "--dataset",
        type=Path,
        default=DEFAULT_FIXTURE_PATH,
        help="Path to CSV dataset containing title, description, fraudulent columns.",
    )
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    metadata = train_and_evaluate(
        dataset_path=args.dataset,
        artifact_path=DEFAULT_ARTIFACT_PATH,
        metadata_path=DEFAULT_METADATA_PATH,
        seed=args.seed,
    )
    print(json.dumps(metadata, indent=2))


if __name__ == "__main__":
    main()
