
# Tracker UI

A React and TypeScript based record management application built using Vite.

## Features

- View records in a table.
- Search records by title.
- Filter records by status and category.
- Sort records using six sorting options.
- Navigate records using pagination.
- Create new records.
- Edit existing records.
- Move records through workflow statuses.
- Form validation.
- Responsive user interface.

## Technologies Used

- React
- TypeScript
- Vite
- CSS
- Vitest

## Run it

Install dependencies:

```bash
npm install
```

Start development server:

```bash
npm run dev
```

Run tests:

```bash
npm test
```

Check TypeScript:

```bash
npx tsc --noEmit
```

Build the application:

```bash
npm run build
```

## Decisions

1. React functional components and hooks are used to manage application state.
2. TypeScript interfaces are used to maintain type safety.
3. Mock API functions are separated from UI components.
4. Pagination, search, filtering and sorting are handled through the mock API.
5. Form validation is performed before creating or updating records.

## Known gaps

- The application currently uses an in-memory mock API.
- Records are not permanently stored after restarting the application.
- A real backend API will be integrated in later stages.
- Sorting options are currently implemented locally and need verification against the official API specification.
