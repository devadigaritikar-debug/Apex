import { z } from 'zod'
import { categories, departments } from './model'
const summary = z.object({
  summary: z.string(),
  uncertainty: z.string(),
  actions: z.array(z.string()),
})
export const tasks = {
  transcribe: {
    prompt:
      'Transcribe the spoken road question and translate it into English in summary. Keep town names intact. Do not answer. Use empty actions.',
    schema: summary,
  },
  report: {
    prompt:
      'For audio only, transcribe the spoken words verbatim into transcript. Otherwise transcript must be empty. In summary write a concise, courteous public maintenance request in the citizen’s voice. Incorporate the supplied description. Do not invent location, date, measurements, identity or cause. For unrelated or inconclusive input return an empty issues array and explain what is missing. Put the most likely issue first. Translate observations to the requested language. Draft an editable factual complaint. Identify distinct visible issues, unknowns, follow-up questions, advisory urgency with reasons and a jurisdiction suggestion. Never infer severity from votes.',
    schema: summary.extend({
      transcript: z.string(),
      issues: z.array(
        z.object({
          category: z.enum(categories),
          priority: z.enum(['Urgent', 'Routine', 'Unassessed']),
          reason: z.string(),
        }),
      ),
      missing: z.array(z.string()),
      suggestedDepartment: z.enum([...departments, 'Unknown']),
    }),
  },
  compare: {
    prompt:
      'Compare before and after images in order. Describe visible changes and limits only. Require field inspection.',
    schema: summary,
  },
  translate: {
    prompt:
      'Translate this public record faithfully. Keep IDs, dates, attribution and uncertainty.',
    schema: summary,
  },
  brief: {
    prompt:
      'Summarize these aggregate queue counts and suggest priorities for review. No extrapolation.',
    schema: summary,
  },
  service: {
    prompt:
      'Use only the selected sample guide and uploaded document. Explain fields, prerequisites and corrective steps, identifying omissions. Do not determine eligibility. Direct user to verify with official source.',
    schema: summary,
  },
}
