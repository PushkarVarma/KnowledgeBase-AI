# KnowledgeBase AI

KnowledgeBase AI is a MERN application for uploading PDFs into private knowledge bases and asking grounded questions about their contents. The backend extracts and normalizes PDF text, creates overlapping chunks, generates Gemini embeddings, and stores them for scoped MongoDB Atlas Vector Search. Retrieval combines vector candidates with the existing lexical reranker; generated answers are validated against current source chunks before citations are mapped into the response.

## Features

- Account registration, login, and cookie-based authentication
- Owner-scoped knowledge bases, documents, and conversations
- PDF upload, extraction, chunking, and embedding
- Hybrid retrieval with contextual follow-up handling
- Grounded answers with current-turn source citations
- Responsive React interface for managing knowledge bases and chat

## Requirements

- Node.js 20.19+ or 22.12+
- MongoDB Atlas with a Vector Search index named `vector_index` on `embedding`, configured for 768 dimensions and filters on `ownerId` and `knowledgeBaseId`
- A Gemini API key for document embedding and answer generation

## Setup

### Backend

1. Open a terminal in `backend`.
2. Install dependencies:

   ```bash
   npm install
   ```

3. Copy `.env.example` to `.env` and set `MONGODB_URI`, `JWT_SECRET`, and `GEMINI_API_KEY`. Use a MongoDB Atlas connection string and replace all sample values.
4. Start the API:

   ```bash
   npm run dev
   ```

The API listens on `http://localhost:5000` by default. Uploaded PDFs are stored in `backend/storage/uploads` and are excluded from Git.

### Frontend

1. Open a second terminal in `frontend`.
2. Install dependencies:

   ```bash
   npm install
   ```

3. Copy `.env.example` to `.env`. The default `VITE_API_BASE_URL` is `http://localhost:5000/api`.
4. Start the development server:

   ```bash
   npm run dev
   ```

Open `http://localhost:5173`.

## Validation

Run backend syntax checks and tests from `backend`:

```bash
npm run check
npm test
```

Create a production frontend build from `frontend`:

```bash
npm run build
```

The frontend API route list and additional UI details are documented in [frontend/src/README.md](./frontend/src/README.md).
