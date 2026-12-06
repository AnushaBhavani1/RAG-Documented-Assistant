
import { NextApiRequest, NextApiResponse } from "next";
import { MarkdownTextSplitter } from "@langchain/textsplitters";
import { pipeline } from "@huggingface/transformers";
import { supabase } from "@/src/utils/supabase";
import { Doc } from "@/src/types/doc";

export default async function setup_rag(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    console.log("========== RAG SETUP STARTED ==========");

    const { chatId } = req.body;

    if (!chatId) {
      return res.status(400).json({
        success: false,
        error: "chatId is required",
      });
    }

    console.log("Current Chat ID:", chatId);

    // 1. Check whether documents already exist for this chat
    const { count, error: countError } = await supabase
      .from("documents")
      .select("*", { count: "exact", head: true })
      .eq("chat_id", chatId);

    if (countError) {
      throw new Error(
        `Document count error: ${countError.message}`
      );
    }

    console.log("Existing document chunks:", count);

    if (count !== null && count > 0) {
      console.log("Index already exists for this chat.");

      return res.status(200).json({
        success: true,
        message: "Index already exists",
        count,
      });
    }

    // 2. Fetch the article belonging to this chat
    console.log("Fetching markdown from Supabase...");

    const { data, error } = await supabase
      .from("articles")
      .select("markdown")
      .eq("chat_id", chatId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      throw new Error(
        `Article fetch error: ${error.message}`
      );
    }

    if (!data?.markdown) {
      console.log("No markdown found for chat:", chatId);

      return res.status(200).json({
        success: false,
        message: "No documents to index yet",
      });
    }

    console.log(
      "Markdown fetched successfully. Length:",
      data.markdown.length
    );

    console.log(
      "Article preview:",
      data.markdown.substring(0, 300)
    );

    // 3. Split markdown into chunks
    console.log("Splitting markdown into chunks...");

    const splitter = new MarkdownTextSplitter({
      chunkSize: 1000,
      chunkOverlap: 200,
    });

    const chunks = await splitter.splitText(data.markdown);

    console.log("Total chunks generated:", chunks.length);

    if (chunks.length === 0) {
      throw new Error("No chunks generated from markdown");
    }

    console.log("First chunk preview:", chunks[0]);

    // 4. Initialize embedding model
    console.log("Initializing embedding model...");

    const extractor = await pipeline(
      "feature-extraction",
      "Xenova/all-MiniLM-L6-v2"
    );

    console.log("Embedding model initialized successfully");

    // 5. Generate embeddings
    const processedDocs: Array<Doc> = [];

    for (let i = 0; i < chunks.length; i++) {
      console.log(`Processing chunk ${i + 1}/${chunks.length}`);

      try {
        const output = await extractor(chunks[i], {
          pooling: "mean",
          normalize: true,
        });

        if (!output?.data) {
          console.error("Embedding missing for chunk:", i);
          continue;
        }

        const embedding = Array.from(output.data);

        processedDocs.push({
          content: chunks[i],
          metadata: { chunk: i },
          embedding,
          chat_id: chatId,
        });

      } catch (chunkError) {
        console.error(
          `Error processing chunk ${i}:`,
          chunkError
        );
      }
    }

    console.log(
      "Successfully generated embeddings:",
      processedDocs.length,
      "/",
      chunks.length
    );

    if (processedDocs.length === 0) {
      throw new Error("No chunks could be embedded");
    }

    // 6. Insert documents into Supabase
    console.log("Inserting documents into Supabase...");
    console.log("Chat ID for insertion:", chatId);
    console.log("Documents to insert:", processedDocs.length);

    const { error: insertError } = await supabase
      .from("documents")
      .insert(processedDocs);

    if (insertError) {
      throw new Error(
        `Document insertion failed: ${insertError.message}`
      );
    }

    // 7. Verify inserted documents
    const { count: insertedCount, error: verifyError } =
      await supabase
        .from("documents")
        .select("*", { count: "exact", head: true })
        .eq("chat_id", chatId);

    if (verifyError) {
      throw new Error(
        `Verification failed: ${verifyError.message}`
      );
    }

    console.log("Verified inserted chunks:", insertedCount);
    console.log("========== RAG SETUP COMPLETED ==========");

    return res.status(200).json({
      success: true,
      message: "RAG indexing completed successfully",
      chatId,
      totalChunks: chunks.length,
      processedChunks: processedDocs.length,
      insertedChunks: insertedCount,
    });

  } catch (error) {
    console.error("RAG setup failed:", error);

    return res.status(500).json({
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to set up RAG",
    });
  }
}
