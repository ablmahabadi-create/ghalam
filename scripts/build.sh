#!/usr/bin/env bash
set -euo pipefail
repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$repo_root"
dotnet restore backend/QalamAkhar.slnx
dotnet build backend/QalamAkhar.slnx --no-restore
pnpm --dir frontend install --frozen-lockfile
pnpm --dir frontend build
