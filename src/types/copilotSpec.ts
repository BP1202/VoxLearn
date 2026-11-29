import { z } from 'zod';

/**
 * CreateSpace AI — Multimodal App Copilot Proposal Schema
 *
 * AI never executes code or mutates IndexedDB directly.
 * It returns one of these validated proposals for user review/confirmation.
 */

export const CopilotAddRecordProposalSchema = z.object({
  action: z.literal('add_record'),
  entityId: z.string().min(1),
  proposedData: z.record(
    z.string(),
    z.union([z.string(), z.number(), z.boolean()])
  ),
  summary: z.string().min(1).max(300),
  spokenReply: z.string().min(1).max(300),
});

export const CopilotAnswerQueryProposalSchema = z.object({
  action: z.literal('answer_query'),
  answerText: z.string().min(1).max(600),
  spokenReply: z.string().min(1).max(300),
  highlightedMetricIds: z.array(z.string()).default([]),
});

export const CopilotClarifyProposalSchema = z.object({
  action: z.literal('clarify'),
  question: z.string().min(1).max(300),
  spokenReply: z.string().min(1).max(300),
});

export const CopilotProposalSchema = z.discriminatedUnion('action', [
  CopilotAddRecordProposalSchema,
  CopilotAnswerQueryProposalSchema,
  CopilotClarifyProposalSchema,
]);

export type CopilotProposal = z.infer<typeof CopilotProposalSchema>;

export const COPILOT_LANGUAGES = [
  { label: 'English', code: 'en-US' },
  { label: 'Spanish', code: 'es-ES' },
  { label: 'French', code: 'fr-FR' },
  { label: 'German', code: 'de-DE' },
  { label: 'Hindi', code: 'hi-IN' },
  { label: 'Japanese', code: 'ja-JP' },
  { label: 'Portuguese', code: 'pt-BR' },
  { label: 'Chinese', code: 'zh-CN' },
  { label: 'Arabic', code: 'ar-SA' },
] as const;

