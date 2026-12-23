# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev     # Next.js dev server (http://localhost:3000)
npm run build   # production build with Turbopack; also type-checks, but does not lint
npm run lint    # ESLint CLI (flat config in eslint.config.mjs, eslint-config-next / core-web-vitals)
npx tsc --noEmit  # type-check only
```

There is no test suite. Code is formatted with Prettier (defaults; no config file is committed).

## Required local setup

- `.env.local`: copy `.env.local.example`. It needs Clerk, Firebase web config (`NEXT_PUBLIC_FIREBASE_*`), `PINECONE_API_KEY` and `OPENAI_API_KEY`. `OpenAIEmbeddings()` reads `OPENAI_API_KEY` from the environment implicitly.
- `service_key.json` at the repo root: a Firebase Admin service-account key, loaded by `firebaseAdmin.ts` via `require('@/service_key.json')`. It is gitignored; the server code will not start without it.
- `lib/pinecone.ts` throws at import time if `PINECONE_API_KEY` is missing.
- The Pinecone index name is hard-coded as `indexName = "codewithmanas"` in `lib/langchain.ts`. The index must already exist and match OpenAI embedding dimensions.
- Firebase Storage requires the project to be on the Blaze plan; on the free Spark plan uploads fail with errors such as `storage/unauthorized`. It also needs a CORS config so the browser can fetch PDFs (see the comment at the top of `components/PdfView.tsx`).

## Architecture

Next.js 16 App Router app (TypeScript, `@/*` path alias to repo root, no `src/`). Users upload a PDF, it is embedded into Pinecone, and the user chats with it.

**Auth**: Clerk. `proxy.ts` (Next 16's name for `middleware.ts`) only runs `clerkMiddleware()`, which `auth()` depends on; it does **not** protect any route. Each page under `app/dashboard/` and each server action must start with its own `await auth.protect()`, so add it to every new one. Server code scopes all data by `userId` from `await auth()`. `createRouteMatcher` is deprecated by Clerk; don't reintroduce it.

**Two Firebase SDKs**, used on different sides:
- `firebase.ts`: client SDK (`db`, `storage`), used from client components and hooks.
- `firebaseAdmin.ts`: Admin SDK (`adminDb`, `adminStorage`), used only in server components, server actions and `lib/`.

**Upload → embeddings pipeline**:
1. `components/FileUploader.tsx` (react-dropzone) calls `hooks/useUpload.ts`.
2. `useUpload` uploads the file to Firebase Storage, writes a Firestore doc with `{ name, size, type, downloadUrl, ref, createdAt }`, then calls the server action `actions/generateEmbeddings.ts`, and finally sets `fileId`. `FileUploader` then routes to `/dashboard/files/[fileId]`.
3. `generateEmbeddingsInPineconeVectorStore(docId)` in `lib/langchain.ts` uses the doc id as the **Pinecone namespace**. If the namespace already exists it reuses it; otherwise `generateDocs` reads `downloadUrl` from Firestore via the Admin SDK, fetches the PDF, loads it with LangChain's `PDFLoader`, splits with `RecursiveCharacterTextSplitter` and stores it with `PineconeStore.fromDocuments`.

**Data paths (known mismatch)**: the client writes to `chatpdf_users/{userId}/files/{fileId}` in both Storage and Firestore (`hooks/useUpload.ts`), but the server reads Firestore from `users/{userId}/files/{fileId}` (`lib/langchain.ts` `generateDocs`, `app/dashboard/files/[id]/page.tsx`), so it doesn't find uploaded files. The paths are string literals on each side.

**File view page** (`app/dashboard/files/[id]/page.tsx`): server component that loads `downloadUrl` from Firestore and renders `components/PdfView.tsx` (react-pdf, worker loaded from unpkg). The chat panel is not implemented yet. `lib/langchain.ts` already sets up `ChatOpenAI` (`gpt-4o-mini`) and imports the retrieval/history-aware chain helpers for it. `components/Documents.tsx` (dashboard list) is likewise still a placeholder.

**UI**: Tailwind with shadcn/ui (`components/ui/`, config in `components.json`, `cn` in `lib/utils.ts`) plus daisyUI, and a custom `amber` palette used as the brand color.

**Version-specific patterns** (older examples won't work):
- Next 16 / React 19: `params` and `searchParams` are Promises and must be awaited. Use `React.JSX.Element`, not the global `JSX` namespace. Docs matching the installed version are in `node_modules/next/dist/docs/`.
- Clerk 7: `await auth()` and `await auth.protect()`, not `auth().protect()`. `<Show when="signed-in">` replaces `<SignedIn>`, which throws when rendered.
- Still on older majors: LangChain 0.2.x, Firebase 10, Pinecone 3, Tailwind 3. Check API differences before copying newer examples.

`AGENTS.md` is generated and updated by `next dev`; don't edit its managed blocks by hand.
