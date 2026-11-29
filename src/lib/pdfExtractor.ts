import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  MAX_KNOWLEDGE_FILE_BYTES,
  MAX_PDF_PAGES,
  type DocumentChunk,
  type DocumentPage,
  type KnowledgeSource,
} from '../types/knowledgeSpec';
import { generateAppUUID } from './appStorage';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const CHUNK_TARGET_CHARS = 550;

/**
 * Splits extracted document pages into deterministic, citation-verifiable chunks.
 */
export function splitPagesToChunks(
  sourceId: string,
  sourceName: string,
  pages: DocumentPage[]
): DocumentChunk[] {
  const chunks: DocumentChunk[] = [];
  const shortId = sourceId.slice(0, 8);

  for (const page of pages) {
    const clean = page.text.replace(/\s+/g, ' ').trim();
    if (!clean) continue;

    let cursor = 0;
    let chunkIndex = 1;
    while (cursor < clean.length) {
      let end = Math.min(cursor + CHUNK_TARGET_CHARS, clean.length);
      if (end < clean.length) {
        const lastSpace = clean.lastIndexOf(' ', end);
        if (lastSpace > cursor + 200) {
          end = lastSpace;
        }
      }
      const slice = clean.slice(cursor, end).trim();
      if (slice) {
        chunks.push({
          chunkId: `${shortId}_p${page.pageNumber}_c${chunkIndex}`,
          sourceId,
          sourceName,
          pageNumber: page.pageNumber,
          text: slice,
        });
        chunkIndex += 1;
      }
      cursor = end;
    }
  }

  return chunks;
}

/**
 * Extracts text page-by-page locally from a PDF file using pdfjs-dist.
 */
export async function extractPdfSource(file: File): Promise<{
  source: KnowledgeSource;
  chunks: DocumentChunk[];
}> {
  if (file.size > MAX_KNOWLEDGE_FILE_BYTES) {
    throw new Error(
      `"${file.name}" exceeds the 10 MB upload limit. Please use a smaller PDF.`
    );
  }

  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer.slice(0) }).promise;
  const totalPages = pdf.numPages;

  if (totalPages > MAX_PDF_PAGES) {
    throw new Error(
      `"${file.name}" has ${totalPages} pages (limit: ${MAX_PDF_PAGES} pages for fast local extraction).`
    );
  }

  const pages: DocumentPage[] = [];
  let totalChars = 0;

  for (let p = 1; p <= totalPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .filter(Boolean);
    const pageText = strings.join(' ').replace(/\s+/g, ' ').trim();
    totalChars += pageText.length;
    pages.push({ pageNumber: p, text: pageText });
  }

  const sourceId = generateAppUUID();
  const isScanned = totalChars < 40;

  const source: KnowledgeSource = {
    id: sourceId,
    name: file.name,
    kind: 'pdf',
    mimeType: 'application/pdf',
    pageCount: totalPages,
    pages,
    isScannedOrImage: isScanned,
    pdfBytes: buffer,
    addedAt: Date.now(),
  };

  const chunks = isScanned ? [] : splitPagesToChunks(sourceId, file.name, pages);
  return { source, chunks };
}

/**
 * Splits a plain text or markdown file into numbered reading pages & chunks.
 */
export async function extractTextSource(file: File): Promise<{
  source: KnowledgeSource;
  chunks: DocumentChunk[];
}> {
  if (file.size > MAX_KNOWLEDGE_FILE_BYTES) {
    throw new Error(`"${file.name}" exceeds the 10 MB upload limit.`);
  }

  const rawText = (await file.text()).trim();
  if (!rawText) {
    throw new Error(`"${file.name}" appears to be empty.`);
  }

  const PAGE_CHARS = 1500;
  const pages: DocumentPage[] = [];
  let cursor = 0;
  let pageNum = 1;

  while (cursor < rawText.length && pageNum <= MAX_PDF_PAGES) {
    let end = Math.min(cursor + PAGE_CHARS, rawText.length);
    if (end < rawText.length) {
      const lastBreak = rawText.lastIndexOf('\n', end);
      if (lastBreak > cursor + 400) end = lastBreak;
    }
    pages.push({
      pageNumber: pageNum,
      text: rawText.slice(cursor, end).trim(),
    });
    cursor = end;
    pageNum += 1;
  }

  const sourceId = generateAppUUID();
  const source: KnowledgeSource = {
    id: sourceId,
    name: file.name,
    kind: 'text',
    mimeType: file.type || 'text/plain',
    pageCount: pages.length,
    pages,
    isScannedOrImage: false,
    addedAt: Date.now(),
  };

  const chunks = splitPagesToChunks(sourceId, file.name, pages);
  return { source, chunks };
}

/**
 * Prepares an image file for multimodal Knowledge Desk inspection.
 */
export async function extractImageSource(file: File): Promise<{
  source: KnowledgeSource;
  chunks: DocumentChunk[];
}> {
  if (file.size > 4 * 1024 * 1024) {
    throw new Error(`Image "${file.name}" exceeds the 4 MB inline limit.`);
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === 'string'
        ? resolve(reader.result)
        : reject(new Error('Failed to read image file.'));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  const base64 = dataUrl.split(',')[1] ?? '';
  const sourceId = generateAppUUID();

  const source: KnowledgeSource = {
    id: sourceId,
    name: file.name,
    kind: 'image',
    mimeType: file.type || 'image/jpeg',
    pageCount: 1,
    pages: [{ pageNumber: 1, text: `[Image attachment: ${file.name}]` }],
    isScannedOrImage: true,
    imageBase64: base64,
    addedAt: Date.now(),
  };

  return { source, chunks: [] };
}

