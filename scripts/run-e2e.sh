#!/usr/bin/env bash
set -e

echo "Ensuring database is running..."
docker compose up -d postgres

echo "Waiting for postgres to be ready..."
until docker exec trova-db pg_isready -U trova; do
  sleep 1
done

echo "Running E2E tests..."
export DATABASE_URL="postgresql://trova:password@localhost:5434/trova?schema=public"
pnpm --filter @trova/api test:e2e
