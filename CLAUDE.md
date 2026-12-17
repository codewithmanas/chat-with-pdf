# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev     # Next.js dev server (http://localhost:3000)
npm run build   # production build (also the main type-check, since there is no separate tsc script)
npm run lint    # next lint (eslint-config-next / core-web-vitals)
```

There is no test suite. Code is formatted with Prettier (defaults; no config file is committed).

## Required local setup

- `.env.local`: copy `.env.local.example`. It needs Clerk, Firebase web config (`NEXT_PUBLIC_FIREBASE_*`), `PINECONE_API_KEY` and `OPENAI_API_KEY`. `OpenAIEmbeddings()` reads `OPENAI_API_KEY` from the environment implicitly.
- `service_key.json` at the repo root: a Firebase Admin service-account key, loaded by `firebaseAdmin.ts` via `require('@/service_key.json')`. It is gitignored; the server code will not start without it.
- `lib/pinecone.ts` throws at import time if `PINECONE_API_KEY` is missing.
- The Pinecone index name is hard-coded as `indexName = "codewithmanas"` in `lib/langchain.ts`. The index must already exist and match OpenAI embedding dimensions.
- Firebase Storage needs a CORS config so the browser can fetch PDFs (see the comment at the top of `components/PdfView.tsx`).

## Architecture

Next.js 14 App Router app (TypeScript, `@/*` path alias to repo root, no `src/`). Users upload a PDF, it is embedded into Pinecone, and the user chats with it.

**Auth**: Clerk. `middleware.ts` protects `/dashboard(.*)`. Server code calls `auth().protect()` and uses `userId` from `auth()` to scope all data.

**Two Firebase SDKs**, used on different sides:
- `firebase.ts`: client SDK (`db`, `storage`), used from client components and hooks.
- `firebaseAdmin.ts`: Admin SDK (`adminDb`, `adminStorage`), used only in server components, server actions and `lib/`.

**Upload → embeddings pipeline**:
1. `components/FileUploader.tsx` (react-dropzone) calls `hooks/useUpload.ts`.
2. `useUpload` uploads the file to Firebase Storage, writes a Firestore doc with `{ name, size, type, downloadUrl, ref, createdAt }`, then calls the server action `actions/generateEmbeddings.ts`, and finally sets `fileId`. `FileUploader` then routes to `/dashboard/files/[fileId]`.
3. `generateEmbeddingsInPineconeVectorStore(docId)` in `lib/langchain.ts` uses the doc id as the **Pinecone namespace**. If the namespace already exists it reuses it; otherwise `generateDocs` reads `downloadUrl` from Firestore via the Admin SDK, fetches the PDF, loads it with LangChain's `PDFLoader`, splits with `RecursiveCharacterTextSplitter` and stores it with `PineconeStore.fromDocuments`.

**Data paths**: every file lives under `chatpdf_users/{userId}/files/{fileId}`, in both Storage and Firestore. The client writes there (`hooks/useUpload.ts`) and the server reads there (`lib/langchain.ts` `generateDocs`, `app/dashboard/files/[id]/page.tsx`). The paths are string literals on each side, so change them together.

**File view page** (`app/dashboard/files/[id]/page.tsx`): server component that loads `downloadUrl` from Firestore and renders `components/PdfView.tsx` (react-pdf, worker loaded from unpkg). The chat panel is not implemented yet. `lib/langchain.ts` already sets up `ChatOpenAI` (`gpt-4o-mini`) and imports the retrieval/history-aware chain helpers for it. `components/Documents.tsx` (dashboard list) is likewise still a placeholder.

**UI**: Tailwind with shadcn/ui (`components/ui/`, config in `components.json`, `cn` in `lib/utils.ts`) plus daisyUI, and a custom `amber` palette used as the brand color.
**Pinned versions**: Next 14.2, Clerk v5 (`auth()` is synchronous and `auth().protect()` is the pattern), LangChain 0.2.x. Check API differences before upgrading or copying newer examples.
