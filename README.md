# Pennywise

Personal expense tracker built with the MERN stack,
Google Sign-In, budget alerts, bank statement import,
and a scope-locked AI finance assistant.

- **Live Demo:** https://pennywise-tawny.vercel.app
- **Backend:** https://pennywise-xqha.onrender.com
- **Demo Login:** `demo@pennywise.com` / `Demo@123`
- **Repository:** https://github.com/Man09691/Pennywise

> The demo account is only for trying the app.
> Do not add real financial data to it.

## Overview

Pennywise helps a user track income and expenses,
organise transactions into categories, set monthly
budgets, import bank statements, and ask questions
about their own financial data through an AI assistant.

The app is deployed and in active use:

- Frontend on Vercel
- Backend API on Render
- Database on MongoDB Atlas
- Google Sign-In published for any Google account
- Email and password login also available

## Key Features

- Email/password login and Google Sign-In
- Income and expense CRUD with soft deletion
- Dashboard with income, expenses, and balance
- Category management, default and custom
- Monthly budgets with budget alerts
- Dismissible Alert Center for budget warnings
- CSV and SBI PDF bank statement import
- Transaction search and filtering
- React Query caching for instant data updates
- Scope-locked AI finance assistant, read-only
- MCP tool isolation for local AI development
- JWT auth, rate limiting, and per-user data access
- Light and dark theme, mobile friendly UI

## Screenshots

Screenshots to be added: login, dashboard, budgets,
transactions, bank import, and AI assistant.

---

## Table of Contents

- Features
- Technology Stack
- Architecture
- AI Assistant and MCP
- Project Structure
- Database Design
- API Design
- Security
- Bank Import Details
- Getting Started
- Deployment
- Testing Checklist
- Future Improvements
- Project Status
- Author
- License

## Features

### Authentication

- User registration and login with email/password
- Google Sign-In with Google Identity Services
- Google app published and in production, so any
  Google account can sign in, not only test users
- Same Google account reuses the same Pennywise
  account, no duplicate account is created
- JWT-based authentication and protected routes
- Password hashing with bcryptjs
- Change password for password-based accounts

### Transaction Management

- Add income and expenses
- Edit transactions
- Soft-delete transactions
- Transaction history with search and filtering
- Categories, payment methods, dates, and notes
- Dashboard updates instantly after add or edit,
  powered by React Query cache invalidation

### Dashboard

- Total income, total expenses, current balance
- Recent transactions
- Weekly income/expense visualization
- Financial activity summaries
- Budget alert banner when a budget is close to
  or over its limit

### Budgets and Alerts

- Monthly budget per category
- Budget progress against actual spending
- Alert when spending crosses the warning level
- Alert Center dropdown with all active alerts
- Alerts can be dismissed for the current visit
  and reappear on the next visit if still active

### Category Management

Pennywise supports shared default categories and
user-owned custom categories.

|  | Default Categories | Custom Categories |
| --- | --- | --- |
| Ownership | Shared between users | Belong to the creating user |
| isDefault | true | false |
| user | null | Owner's user ID |
| Edit/Delete | Not allowed | Owner only |
| Deletion rules | N/A | Cannot be deleted while referenced by transactions |

Category names are handled case-insensitively.
Example default categories: Food, Health, Bills, Income.

### Bank Statement Import

A review-based import workflow supporting CSV and
PDF bank statements:

```text
Upload
  -> Bank Detection
  -> Preview
  -> Table / Column Detection
  -> Transaction Extraction
  -> Normalization
  -> Validation
  -> Review
  -> Category Assignment
  -> Import
```

Capabilities include bank detection, date extraction,
debit/credit detection, balance extraction, description
extraction, duplicate detection, transaction
normalization, searchable imported transactions, and
review before saving.

#### SBI PDF Extraction

The PDF parser uses pdfjs-dist and PDF text
coordinates to reconstruct transaction tables from
State Bank of India statements. It is designed to:

- Detect SBI statements and locate the transaction table
- Detect transaction columns and reconstruct rows
  using PDF X/Y coordinates
- Handle multi-line descriptions
- Ignore repeated table headers and statement metadata
- Separate debit, credit, and balance
- Validate transaction candidates, normalize,
  and remove duplicates
- Track extraction confidence

The following are never treated as transactions:
statement period, account number, customer ID, branch,
IFSC, MICR, statement summary, opening/closing/clear
balance, interest rate, and page/footer information.

### Transaction Search

Imported transactions are normalized into searchable
fields: title, description, payment method, reference
number, UPI information, merchant information,
and category.

Example searches: `rahul`, `upi`, `123456`, `atm`

### Payment Method Detection

Automatically detected from transaction descriptions:
UPI, ATM, POS/Card, NEFT, RTGS, IMPS, Cheque, Cash,
NACH, ECS.

## Technology Stack

| Area | Technology |
| --- | --- |
| Frontend | React, Vite, React Router |
| Data fetching | React Query, Axios |
| UI | CSS, Lucide React |
| PDF parsing | pdfjs-dist |
| Backend | Node.js, Express.js, ES Modules |
| Database | MongoDB, MongoDB Atlas, Mongoose |
| Auth | JWT, bcryptjs, Google Identity Services |
| AI providers | Gemini, Groq, Ollama for local development |
| AI integration | Model Context Protocol, AJV validation |
| Deployment | Vercel frontend, Render backend |
| Monitoring | UptimeRobot health check on `/health` |
| Tools | Git, GitHub, VS Code, Postman, npm |

## Architecture

```text
                    User
                      |
                      v
          React + Vite Frontend (Vercel)
                      |
                   REST / HTTP
                      |
                      v
          Express.js Backend API (Render)
             |        |         |
             v        v         v
           Auth   Categories  Transactions
             |        |         |
             +--------+---------+
                      |
                      v
               MongoDB Atlas

Google Sign-In -> Google Identity Services
               -> ID token verified on backend
               -> Pennywise JWT issued

AI Assistant   -> Scope check and fast-path rules
               -> Gemini / Groq for hosted replies
               -> Ollama + MCP tools for local development
               -> Authenticated, user-scoped data only
```

## AI Assistant and MCP

The assistant answers questions about the signed-in
user's own Pennywise data, for example monthly
spending, category totals, and budget status.

Current behaviour:

- Scope-locked to finance and Pennywise data
- Non-finance, prediction, payment-method, and
  direct write/delete requests are rejected
- Fast-path rules answer common questions without
  an LLM call, for speed and cost control
- Gemini and Groq are used for hosted AI replies
- Ollama with llama3.2:3b is used for local
  development, without a paid LLM API
- Read-only MCP tools retrieve account data through
  authenticated Pennywise API calls
- The user's JWT is never supplied to the LLM
- Conversation history is sent with chat requests
  and is not yet persisted across logins

### Read-only MCP Tools

| Tool | Purpose |
| --- | --- |
| get_transactions | Retrieve the signed-in user's transactions, with supported filters |
| get_monthly_summary | Summarize income and expenses for a specified month |
| get_spending_by_category | Break down spending by category |
| get_categories | List accessible categories |
| get_budget_status | Retrieve budget status |

### AI Write Actions, Work in Progress

The next milestone is a confirmation-first write
flow. The agent will propose a transaction, the user
will confirm it, and only then will it be saved.
No automatic transaction write is enabled yet.

Groundwork already done:

- Pure date, type, category, and draft validation
  resolvers, with 11 unit tests passing
- PendingAction schema for proposed transactions
- Transaction.sourceActionId unique partial index
  for idempotent writes, so a retry or double
  confirm cannot create the same expense twice
- MongoDB transaction and rollback support verified
  using an isolated temporary collection

Planned flow:

```text
User requests transaction
  -> Resolve fields, ask for missing information
  -> Save pending draft, show confirmation card
  -> User confirms
  -> Atomically claim action for processing
  -> Create transaction with sourceActionId
  -> Mark action confirmed, recover safely on retry
```

Unknown categories will require explicit selection
or confirmation of a new category.

## Project Structure

```text
Pennywise/
|
|-- backend/
|   |-- controllers/
|   |-- middleware/
|   |-- models/
|   |-- routes/
|   |-- scripts/
|   |-- services/
|   |   `-- ai/
|   |       `-- writeActions/
|   |-- test/
|   |-- config/
|   |-- server.js
|   `-- package.json
|
|-- frontend/
|   |-- src/
|   |   |-- components/
|   |   |-- pages/
|   |   |-- services/
|   |   |-- utils/
|   |   `-- ...
|   `-- package.json
|
|-- mcp-server/
|   |-- src/
|   `-- package.json
|
`-- README.md
```

The exact structure may evolve as development continues.

## Database Design

### User

Stores user identity and authentication information,
including Google account linking for Google Sign-In users.

### Transaction

| Field | Description |
| --- | --- |
| user | Owning user |
| date | Transaction date |
| title | Transaction title |
| amount | Transaction amount |
| type | income or expense |
| category | Linked category |
| paymentMethod | Detected or assigned method |
| note | Optional note |
| isDeleted | Soft-delete flag |
| deletedAt | Deletion timestamp |
| sourceActionId | Optional AI pending action reference, unique for idempotency |

### Category

| Field | Description |
| --- | --- |
| name | Category name |
| type | expense or income |
| user | null for default, owner ID for custom |
| isDefault | Whether shared/default |
| isDeleted | Soft-delete flag |
| deletedAt | Deletion timestamp |

### Budget

Stores a user-owned monthly spending limit for a
category, used for budget progress and alerts.

### PendingAction, Write Workflow in Progress

Stores a user-owned proposed transaction, its missing
fields, optional proposed new category, status
(PENDING, PROCESSING, CONFIRMED, CANCELLED, FAILED),
processing timestamps, and expiration. The model is
present, but the full confirmation workflow is not
yet active.

## API Design

| Route | Description |
| --- | --- |
| /health | Backend health check, used by UptimeRobot |
| /api/auth | Register, login, Google Sign-In, password change |
| /api/transactions | Create, read, update, soft delete |
| /api/categories | Get, create, update, delete custom categories |
| /api/budgets | Monthly budgets and budget status |
| /assistant | JWT-protected AI assistant endpoint |

## Security

- **Password hashing:** bcryptjs, never plain text
- **JWT authentication:** protected routes verify
  tokens through authentication middleware
- **Google Sign-In:** Google ID token is verified
  on the backend before a Pennywise JWT is issued
- **Authorization:** users cannot read or modify
  another user's transactions, categories, or budgets
- **Rate limiting:** protects auth and API routes
- **AI scope locking:** the assistant rejects
  non-finance and unsafe requests before any tool runs
- **AI tool isolation:** MCP reads use the
  authenticated user context, JWT stays out of prompts
- **AI write safety, in progress:** unique
  sourceActionId index supports idempotent confirmed
  writes, end-to-end flow is not yet enabled
- **Soft delete:** transactions are marked
  isDeleted with a deletedAt timestamp and excluded
  from normal queries, preserving history
- **Secrets:** `.env` files, MongoDB credentials,
  JWT secrets, API keys, and the Google client secret
  are never committed to GitHub

## Bank Import Details

### PDF Extraction Pipeline

```text
PDF
  -> PDF.js text extraction
  -> Visual line grouping
  -> Bank detection
  -> Transaction header detection
  -> Column detection
  -> Row reconstruction
  -> Transaction validation
  -> Normalization
  -> Deduplication
  -> Search preparation
```

The parser extracts PDF text objects together with
their x, y, width, and height to reconstruct the
visual transaction table.

### Transaction Validation

A candidate transaction must have a valid date, a
positive finite amount, a meaningful description, a
position inside the transaction table, a valid
debit/credit amount source, and no metadata or
header indicators.

The balance column is informational and must never
automatically become the transaction amount.

Example:

```text
Raw bank row:
20/08/2026 | UPI/RAHUL SHARMA/HDFC | 500.00 | | 10,500.00
```

```json
{
  "date": "2026-08-20",
  "title": "UPI/RAHUL SHARMA/HDFC",
  "amount": 500,
  "type": "expense",
  "debit": 500,
  "credit": null,
  "balance": 10500,
  "paymentMethod": "UPI"
}
```

Transaction amount is 500, balance is 10,500.
These are always kept distinct.

### CSV Import

The CSV workflow is built around preview and review
before importing. Known fields: date, type, amount,
category, paymentMethod, title, note. Required fields:
date, type, amount. Missing fields can be reviewed
and edited before import.

## Getting Started

### Prerequisites

- Node.js and npm
- MongoDB Atlas account
- Git
- Ollama, only for local AI development

```bash
node --version
npm --version
```

### Backend Setup

```bash
cd backend
npm install
npm run dev
```

Create `backend/.env` from `backend/.env.example`.
Required variables, names only, no secret values:

```text
PORT
MONGO_URI
JWT_SECRET
FRONTEND_URL
GROQ_API_KEY
GEMINI_API_KEY
GOOGLE_CLIENT_ID
```

### Frontend Setup

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at http://localhost:5173

Create the frontend env file from its example and set:

```text
VITE_GOOGLE_CLIENT_ID
```

The same Google client ID is used on frontend and
backend. The Google client secret is not needed in
code and must never be shared or committed.

For Google Sign-In to work locally, add
`http://localhost:5173` as an authorized JavaScript
origin in Google Cloud Console. For production, add
the deployed frontend origin.

### Local AI and MCP Setup, Optional

```bash
ollama pull llama3.2:3b
ollama list
cd mcp-server
npm install
```

The MCP server uses stdio and is launched by its
client integration or for standalone inspection.
A local Ollama instance must be running for local
AI responses.

### Running the Complete Application

```bash
# Terminal 1, backend
cd backend
npm run dev

# Terminal 2, frontend
cd frontend
npm run dev
```

Then open http://localhost:5173 in your browser.

## Deployment

- **Frontend:** Vercel, https://pennywise-tawny.vercel.app
- **Backend:** Render, https://pennywise-xqha.onrender.com
- **Database:** MongoDB Atlas
- **Health check:** `GET /health` on the backend
- **Keep-alive:** UptimeRobot pings `/health` every
  5 minutes to reduce Render cold-start delay
- **Google Sign-In:** OAuth app published and in
  production, branding saved in Google Cloud Console

Environment variables are set in the Vercel and
Render dashboards, never in the repository.

## API Testing

Postman can be used to test the backend:

```text
Register -> Login -> Get JWT -> Test protected routes
-> Create category -> Create transaction
-> Get transactions -> Update transaction
-> Soft delete transaction
```

## Testing Checklist

### Authentication

- [x] Registration works
- [x] Email/password login works
- [x] Google login works locally and on live site
- [x] Google login works for an account that is
      not in the test users list
- [x] Same Google account does not create a
      duplicate Pennywise account
- [x] Invalid credentials are rejected
- [x] Protected routes require authentication
- [x] Password change works

### Categories

- [x] Default categories are available
- [x] Default categories cannot be edited or deleted
- [x] Custom categories can be created
- [x] Custom categories can be edited by their owner
- [x] Custom categories can be deleted by their owner
- [x] Category names are case-insensitive
- [x] Referenced categories cannot be deleted

### Transactions and Dashboard

- [x] Income can be added
- [x] Expense can be added
- [x] Transactions can be edited and soft-deleted
- [x] Soft-deleted transactions are excluded
- [x] Dashboard refreshes instantly after changes
- [x] Search and filters work
- [x] Mobile layout checked

### Budgets and Alerts

- [x] Monthly budget can be created
- [x] Budget alert appears near or over the limit
- [x] Alert can be dismissed from the Alert Center
- [x] Dismissed alert reappears on the next visit

### Bank Import

- [x] CSV upload works
- [x] PDF upload works
- [x] Bank detection works
- [x] SBI statements are detected
- [x] Transaction table is detected
- [x] Debit and credit are separated
- [x] Balance is not used as transaction amount
- [x] Repeated headers are ignored
- [x] Statement metadata is ignored
- [x] Multi-line transactions are reconstructed
- [x] Duplicate transactions are handled
- [x] Imported rows can be reviewed
- [x] Categories can be assigned before import

### AI Resolver Tests

```bash
cd backend
node --test ./test/writeActionResolvers.test.js
```

The last recorded run passed all 11 tests. Re-run
after changes to verify the current working tree.

## Future Improvements

- Complete AI transaction draft, confirmation, and
  idempotent creation workflow
- Recover interrupted AI actions and confirm new
  categories safely
- Per-user AI rate limiting and usage limits
- Persist user-specific chat history across sessions
- Agent memory with user-visible, deletable preferences
- Recurring transactions
- Monthly reports and advanced spending analytics
- More bank-specific parsers
- OCR support for scanned statements
- Automatic category suggestions
- Merchant normalization
- Import history and advanced duplicate detection
- Export to CSV and PDF
- Add product screenshots to this README

## Project Status

Pennywise is deployed and usable end to end:

- MERN architecture, live on Vercel and Render
- Email/password and Google Sign-In, published
- Transaction CRUD with soft deletion
- Shared default and user-owned custom categories
- Dashboard analytics with React Query caching
- Monthly budgets, alerts, and Alert Center
- Transaction search and filtering
- CSV import and SBI PDF statement extraction
- Transaction normalization and duplicate handling
- Scope-locked AI finance assistant, read-only
- Local Ollama and MCP integration for development
- AI write-action groundwork, confirmation flow
  still in development

The bank-import system is designed to be extensible,
so additional bank formats can be supported without
replacing the entire parser.

## Author

**Man Varmora**
Computer Engineering
Institute of Infrastructure, Technology, Research
and Management (IITRAM)

GitHub: [@Man09691](https://github.com/Man09691)

## License

This project is currently a personal and learning
project. A formal open-source license can be added
if the repository is released under one.

## Acknowledgements

Pennywise was developed as a hands-on project to
explore full-stack web development, REST API design,
authentication and authorization, Google OAuth,
MongoDB database design, React data caching, PDF
parsing, financial data normalization, bank-statement
processing, deployment, and MCP-based AI tool
integration.
