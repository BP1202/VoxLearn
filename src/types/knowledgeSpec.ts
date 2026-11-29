import { z } from 'zod';

/**
 * CreateSpace AI — Knowledge Desk Types & Verifiable Citation Schemas
 */

export const MAX_KNOWLEDGE_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_PDF_PAGES = 30;
export const MAX_SELECTED_SOURCES = 4;
export const MAX_RETRIEVED_CHUNKS = 6;

export interface DocumentPage {
  pageNumber: number;
  text: string;
}

export interface DocumentChunk {
  chunkId: string;
  sourceId: string;
  sourceName: string;
  pageNumber: number;
  text: string;
}

export interface KnowledgeSource {
  id: string;
  name: string;
  kind: 'pdf' | 'image' | 'text';
  mimeType: string;
  pageCount: number;
  pages: DocumentPage[];
  isScannedOrImage: boolean;
  imageBase64?: string;
  pdfBytes?: ArrayBuffer;
  addedAt: number;
}

export const GroundedAnswerSegmentSchema = z.object({
  statement: z.string().min(1),
  citationChunkIds: z.array(z.string()).default([]),
  modelDerivedNote: z.string().optional(),
});

export const GroundedAnswerSchema = z.object({
  answerSegments: z.array(GroundedAnswerSegmentSchema).min(1),
  notFoundInSources: z.array(z.string()).default([]),
  suggestedLearningTopic: z.string().default(''),
  suggestedMiniAppPrompt: z.string().default(''),
});

export type GroundedAnswerRaw = z.infer<typeof GroundedAnswerSchema>;

export interface VerifiedCitation {
  chunkId: string;
  sourceId: string;
  sourceName: string;
  pageNumber: number;
  snippet: string;
  verified: boolean;
}

export interface VerifiedAnswerSegment {
  statement: string;
  citations: VerifiedCitation[];
  modelDerivedNote?: string;
}

export interface VerifiedGroundedAnswer {
  segments: VerifiedAnswerSegment[];
  notFoundInSources: string[];
  suggestedLearningTopic: string;
  suggestedMiniAppPrompt: string;
  isModelDerivedOnly: boolean;
}

export const WordExplanationSchema = z.object({
  word: z.string().min(1),
  pronunciation: z.string().default(''),
  definition: z.string().min(5),
  realWorldExample: z.string().min(5),
});

export type WordExplanation = z.infer<typeof WordExplanationSchema>;
