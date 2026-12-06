
import { crawlUrl } from "@/src/utils/crawler";
import { supabase } from "@/src/utils/supabase";

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    return res.status(405).json({ message: "Method not allowed" });
  }

  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  const { url, depth, chatId } = req.body;

  if (!url || !depth || !chatId) {
    return res.status(400).json({
      message: "Missing url, depth or chatId in request body",
    });
  }

  const sendEvent = (type: string, data: any) => {
    res.write(`${JSON.stringify({ type, ...data })}\n`);
  };

  try {
    // STEP 1: Scrape website
    console.log(`Starting scrape for URL: ${url}`);
    console.log("Chat ID:", chatId);

    sendEvent("progress", {
      message: `Starting scrape for ${url}`,
    });

    const response = await crawlUrl(url, depth, (msg) =>
      sendEvent("progress", { message: msg })
    ) as any;

    let markdownText = "";

    if (Array.isArray(response) && response.length > 0) {
      markdownText = response
        .map((item: any) => item.markdown)
        .join("\n\n---\n\n");
    }

    if (!markdownText) {
      throw new Error("No markdown text extracted.");
    }

    console.log(
      `Markdown extracted: ${markdownText.length} characters`
    );

    // STEP 2: Save article in Supabase
    const { error: articleError } = await supabase
      .from("articles")
      .insert({
        markdown: markdownText,
        chat_id: chatId,
      });

    if (articleError) {
      throw new Error(
        `Article insertion failed: ${articleError.message}`
      );
    }

    console.log("Article saved successfully.");

    sendEvent("progress", {
      message: "Website scraped and saved. Preparing RAG indexing...",
    });

    // STEP 3: Delete old chunks for this chat only
    const { error: deleteError } = await supabase
      .from("documents")
      .delete()
      .eq("chat_id", chatId);

    if (deleteError) {
      throw new Error(
        `Old document deletion failed: ${deleteError.message}`
      );
    }

    console.log("Old chunks deleted for chat:", chatId);

    // STEP 4: Call RAG setup after saving the article
    const protocol =
      req.headers["x-forwarded-proto"] || "http";

    const host =
      req.headers.host || "localhost:3000";

    const setupUrl = `${protocol}://${host}/api/setup_rag`;

    console.log("Calling RAG setup:", setupUrl);

    sendEvent("progress", {
      message: "Generating embeddings and indexing documents...",
    });

    const setupResponse = await fetch(setupUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ chatId }),
    });

    const setupResult = await setupResponse.json();

    if (!setupResponse.ok || !setupResult.success) {
      throw new Error(
        setupResult.error ||
        setupResult.message ||
        "RAG indexing failed."
      );
    }

    console.log("RAG indexing completed:", setupResult);

    // STEP 5: Send success
    sendEvent("end", {
      message: "Website scraped, saved and indexed successfully!",
      chatId,
      indexedChunks:
        setupResult.insertedChunks || setupResult.totalChunks || 0,
    });

    res.end();

  } catch (err: any) {
    console.error("Scrape/RAG error:", err);

    sendEvent("error", {
      message: "Scraping or RAG indexing failed.",
      error: err.message,
    });

    res.end();
  }
}
