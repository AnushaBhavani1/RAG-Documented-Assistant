

# RAG Document Assistant

**A Retrieval-Augmented Generation application built with Next.js, TypeScript, LangChain.js, and Supabase.**

A web-based AI assistant that processes website content, converts it into vector embeddings, and uses semantic search to retrieve relevant information before generating context-aware answers.

## Overview

RAG Document Assistant allows users to provide website URLs and interact with an AI assistant using information extracted from those sources.

The application follows a Retrieval-Augmented Generation pipeline to improve response relevance by grounding answers in retrieved document content rather than relying entirely on the language model's pre-trained knowledge.

### Key Features

- **Website Ingestion:** Extracts website content and converts it into Markdown.
- **Text Chunking:** Splits extracted content into smaller chunks using LangChain.
- **Local Embeddings:** Generates vector embeddings using Transformers.js.
- **Semantic Search:** Retrieves relevant content using Supabase and pgvector.
- **Context-Aware Responses:** Generates answers using retrieved document context.
- **Chat History:** Stores conversations in Supabase and supports follow-up questions.
- **Streaming Responses:** Streams generated answers to the frontend.
- **Multiple Conversations:** Maintains separate chat sessions and associated document context.

## System Architecture

The application follows this workflow:

1. User submits a website URL.
2. Website content is extracted using Jina Reader.
3. LangChain splits the extracted content into chunks.
4. Transformers.js generates embeddings locally.
5. Embeddings and document chunks are stored in Supabase.
6. The user's question is converted into an embedding.
7. Supabase pgvector performs similarity search to retrieve relevant chunks.
8. Retrieved content and conversation history are passed to the language model.
9. OpenRouter generates a context-aware response.
10. The response is streamed to the frontend, and conversation history is stored.

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Styling | Tailwind CSS |
| AI Orchestration | LangChain.js |
| Web Content Extraction | Jina Reader |
| Embeddings | Transformers.js |
| Embedding Model | all-MiniLM-L6-v2 |
| Vector Database | Supabase, PostgreSQL, pgvector |
| LLM Provider | OpenRouter |
| Version Control | Git, GitHub |

## Technical Implementation

### 1. Document Ingestion
Uses Jina Reader to extract website content in a structured Markdown format, making it suitable for further processing.

### 2. Text Processing and Embeddings
LangChain's Markdown text splitter divides extracted content into manageable chunks. Transformers.js generates embeddings locally using the all-MiniLM-L6-v2 model.

### 3. Vector Storage and Retrieval
Document chunks and their embeddings are stored in Supabase. The pgvector extension performs similarity searches to identify content relevant to user questions.

### 4. Context-Aware Generation
Retrieved document chunks are combined with the user's question and relevant conversation history. The language model generates responses based on the supplied context.

### 5. Conversation Management
Chat sessions and message history are stored in Supabase. A sliding conversation window provides context for follow-up questions.

### 6. Streaming Responses
Server-Sent Events (SSE) deliver generated response chunks to the frontend as they are produced, improving the conversational experience.

## Getting Started

### Prerequisites

- Node.js 18 or later
- pnpm or npm
- A Supabase account
- An OpenRouter API key

### 1. Clone the Repository

```bash
git clone https://github.com/AnushaBhavani1/RAG-Documented-Assistant.git
cd RAG-Documented-Assistant
```

### 2. Install Dependencies

```bash
pnpm install
```

### 3. Configure Environment Variables

Create a `.env.local` file in the project root:

```env
NEXT_OPENROUTER_MODEL_NAME=openai/gpt-4o
NEXT_OPENROUTER_TOKEN=your_openrouter_key

NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
```

Replace the placeholder values with your own credentials. Never commit API keys or secrets to GitHub.

### 4. Configure Supabase

Enable the `vector` extension in your Supabase project and create the required database tables:

- `chats` – Stores chat sessions.
- `articles` – Stores extracted website content.
- `documents` – Stores document chunks and vector embeddings.
- `chat_history` – Stores conversation messages.

Create the `match_documents` PostgreSQL function to perform similarity searches using pgvector. Configure the necessary Row Level Security (RLS) policies for your application.

### 5. Run the Application

```bash
pnpm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Future Enhancements

- [ ] Improve UI/UX with dedicated ingestion and chat interfaces.
- [ ] Support multiple document formats, including PDF and DOCX.
- [ ] Introduce multi-context workspaces for managing separate knowledge bases.
- [ ] Improve retrieval accuracy through advanced search and reranking.
- [ ] Add authentication and user-specific document management.
- [ ] Optimize response latency and embedding generation.

## License

This project is licensed under the MIT License.

