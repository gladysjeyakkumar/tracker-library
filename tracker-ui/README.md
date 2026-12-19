# Record Management UI

A React and TypeScript application for viewing, creating, editing, and tracking records.

## Run it

Make sure Node.js is installed.

Open the terminal inside the `tracker-ui` folder and run:

```bash
npm install
npm run dev
```

Open the local URL displayed in the terminal.

### Other commands

```bash
npm run build
npm run lint
npm run test
```

## Features

- View records in a list.
- Search and filter records.
- Navigate between record pages.
- Create new records.
- View record details.
- Edit existing records.
- Update record status.
- Handle loading, empty, and error states.
- Display a not-found page for invalid routes.

## Decisions

- React Router is used to manage page navigation.
- URL search parameters are used to maintain list filters.
- TypeScript is used for type safety.
- API functions are separated from UI components.
- Vitest and React Testing Library are used for component testing.

## Known gaps

- The current API uses mock data instead of a connected production backend.
- Records may reset when the application is refreshed.
- Authentication and user permissions are not implemented.

## AI Usage

See `AI_USAGE.md` for details about AI assistance during development.