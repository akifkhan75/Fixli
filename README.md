# Trova — Find the right pro

Trova (Italian: *to find*) is a premium marketplace that connects customers with skilled local professionals — plumbers, electricians, carpenters, and more. Discovery-first: AI matching, live location, verification, and project workflows for repairs, installs, and builds.

## Features

-   **Dual User Roles:** Separate interfaces for Customers and Workers.
-   **Projects:** New builds, renovations and installations with prices from professionals and companies, payment stages, materials and site visits.
-   **Easy for everyone:** Sign in with a texted code, picture choices, read-aloud and voice input.
-   **AI Service Analysis:** Natural-language requests categorized and matched via Gemini.
-   **Live GPS Tracking:** Track professionals in real time on the way to the job.
-   **Worker Portfolio & Verification:** Visual gallery and document verification.
-   **Real-time Chat:** WebSocket messaging between customers and pros.
-   **Multi-language Support:** English, Arabic, and Urdu.

## Technology Stack

-   **Monorepo:** Turborepo
-   **Mobile App:** React Native, Expo, Redux Toolkit
-   **Backend API:** NestJS, TypeScript, Socket.io
-   **Database:** PostgreSQL (Prisma)
-   **Web / Admin:** Vite + React
-   **AI:** Google Gemini API

## Brand

| Token | Value |
|-------|-------|
| Primary | `#4F46E5` |
| Accent | `#F97316` |
| Background | `#EEF2FF` |
| Slogan | Find the right pro |

## Getting Started

```bash
# Start database
docker compose up -d postgres

# Install & run
pnpm install
pnpm run dev
```

See `.env.example` for required environment variables.
