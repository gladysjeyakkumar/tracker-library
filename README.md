\# Tracker Library



A secure record-management application built with a React frontend and FastAPI backend.



\## Features



\- User registration and login

\- JWT-based authentication

\- Role-based access control (requester, reviewer, admin)

\- Secure password hashing using Argon2

\- Record creation, listing, updating and workflow transitions

\- Search, filtering, sorting and pagination

\- PostgreSQL database with SQLAlchemy and Alembic migrations

\- Standardized API error responses

\- CORS origin configuration



\## Backend Setup



1\. Open the backend directory:



&#x20;  `cd backend`



2\. Activate the Python virtual environment:



&#x20;  `.\\.venv\\Scripts\\Activate.ps1`



3\. Install dependencies if a requirements file is provided:



&#x20;  `pip install -r requirements.txt`



4\. Configure the required environment variables in `backend/.env`:



&#x20;  - `DATABASE\_URL`

&#x20;  - `JWT\_SECRET`

&#x20;  - `SEED\_ADMIN\_USERNAME`

&#x20;  - `SEED\_ADMIN\_PASSWORD`

&#x20;  - `ALLOWED\_ORIGINS` (when configuring frontend origins)



5\. Run database migrations:



&#x20;  `.\\.venv\\Scripts\\alembic.exe upgrade head`



6\. Start the backend:



&#x20;  `python -m uvicorn main:app --reload`



7\. Open the API documentation:



&#x20;  `http://127.0.0.1:8000/docs`



\## Security Decisions



\- Passwords are stored as Argon2 hashes.

\- Authentication uses short-lived JWT access tokens.

\- User roles are loaded from the database on each request.

\- Record ownership is assigned by the authenticated user.

\- Requesters can access only their own records.

\- Reviewers can review records but cannot create or edit them.

\- Administrators have elevated permissions.

\- Login failures are rate-limited.

\- CORS origins are explicitly configured.



\## Known Gaps



\- Login rate limiting is in-memory and is not shared across multiple application processes.

\- Production deployment requires HTTPS and secure secret management.

\- Automated tests should be expanded for all role and workflow combinations.



\## Run It



Start the backend using the setup instructions above. Start the frontend using its own project instructions.



\## API Endpoints



\- `GET /health`

\- `POST /auth/register`

\- `POST /auth/login`

\- `GET /auth/me`

\- `POST /users/{id}/role`

\- `GET /records`

\- `POST /records`

\- `GET /records/{id}`

\- `PATCH /records/{id}`

\- `POST /records/{id}/transition`



