#!/usr/bin/env bash
# Optional local smoke-test workflow using curl against a running server.
set -euo pipefail

BASE_URL="${BASE_URL:-http://127.0.0.1:3000}"

echo "1) Health check..."
curl -sS -i "${BASE_URL}/health" | head -n 12

echo -e "\n2) Login as viewer (read-only)..."
VIEWER_TOKEN=$(curl -sS -X POST "${BASE_URL}/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"viewer@example.com","password":"ViewerPass123!"}' \
  | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.accessToken);")

echo "3) Viewer attempts unauthorized write (expect 403 FORBIDDEN + x-request-id)..."
curl -sS -i -X POST "${BASE_URL}/resources" \
  -H "Authorization: Bearer ${VIEWER_TOKEN}" \
  -H "Content-Type: application/json" \
  -H "x-request-id: smoke-rbac-403-check" \
  -d '{"title":"Should be rejected"}'

echo -e "\n\n4) Login as editor (read/write)..."
EDITOR_TOKEN=$(curl -sS -X POST "${BASE_URL}/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"editor@example.com","password":"EditorPass123!"}' \
  | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.accessToken);")

echo "5) Editor submits invalid input (expect 400 VALIDATION_ERROR)..."
curl -sS -i -X POST "${BASE_URL}/resources" \
  -H "Authorization: Bearer ${EDITOR_TOKEN}" \
  -H "Content-Type: application/json" \
  -H "x-request-id: smoke-validation-400" \
  -d '{"title":"x","unknownField":true}'

echo -e "\n\n6) Editor creates valid resource (expect 201 Created)..."
curl -sS -i -X POST "${BASE_URL}/resources" \
  -H "Authorization: Bearer ${EDITOR_TOKEN}" \
  -H "Content-Type: application/json" \
  -H "x-request-id: smoke-create-201" \
  -d '{"title":"Smoke Test Resource","description":"Verified via curl","status":"active"}'
echo ""
