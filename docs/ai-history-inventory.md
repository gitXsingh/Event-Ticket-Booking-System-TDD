# AI conversation history inventory

Archive date: 2026-12-12

## Recoverable Codex history

The local Codex session store contains one assessment-related parent thread:

- Parent thread: `01a268fc-b61c-7da2-ad2f-6ab31ed04509`
- Title: `Inspect Bee Codex compatibility`
- Working directory: this repository
- Source format: Codex JSONL rollout records
- Source rollouts found: 7
- Archived rollouts: 7

The original rollout ordering and line counts were preserved. Each archive file is a same-format
JSONL copy of one source rollout. Only detected test credentials, account identifiers, and local
machine paths were redacted. No messages were summarized or reconstructed.

| Archive | Source rollout | Source lines | Archive lines |
| --- | --- | ---: | ---: |
| `prompts/codex-01a268fc-b61c-7da2-ad2f-6ab31ed04509-part-01.jsonl` | `rollout-2026-12-12T12-12-02-01a268fc-b61c-7da2-ad2f-6ab31ed04509.jsonl` | 7153 | 7153 |
| `prompts/codex-01a268fc-b61c-7da2-ad2f-6ab31ed04509-part-02.jsonl` | `rollout-2026-12-12T12-14-00-01a268fe-86c2-7771-8a6b-8d193177c934.jsonl` | 426 | 426 |
| `prompts/codex-01a268fc-b61c-7da2-ad2f-6ab31ed04509-part-03.jsonl` | `rollout-2026-12-12T14-22-18-01a26973-fa8b-7462-8298-d502275b6ed6.jsonl` | 574 | 574 |
| `prompts/codex-01a268fc-b61c-7da2-ad2f-6ab31ed04509-part-04.jsonl` | `rollout-2026-12-12T17-39-03-01a26a28-1d30-7b41-a705-83f8b40beb59.jsonl` | 467 | 467 |
| `prompts/codex-01a268fc-b61c-7da2-ad2f-6ab31ed04509-part-05.jsonl` | `rollout-2026-12-12T18-39-04-01a26a5f-0fb8-7a93-8689-da5df8361968.jsonl` | 78 | 78 |
| `prompts/codex-01a268fc-b61c-7da2-ad2f-6ab31ed04509-part-06.jsonl` | `rollout-2026-12-12T19-19-29-01a26a84-1000-7682-831c-841480e7630e.jsonl` | 332 | 332 |
| `prompts/codex-01a268fc-b61c-7da2-ad2f-6ab31ed04509-part-07.jsonl` | `rollout-2026-12-12T21-17-38-01a26af0-3a50-7c73-95c4-4828f6379a0d.jsonl` | 89 | 89 |

## Assessment topics present

The parent thread contains the available Codex turns covering project/specification inspection,
Bee/Codex setup, backend TDD and authentication, event and booking workflows, frontend design and
integration, PostgreSQL debugging, final assessment audit, browser testing, and homepage copy.

## Missing or unavailable history

- No repository `prompts/` directory or prior conversation export existed before this archive.
- No separate Codex parent thread for this assessment was found in local history.
- The local ChatGPT listing did not identify an assessment-specific conversation. ChatGPT titles and
  summaries are not sufficient evidence to classify unrelated chats, so none were copied.
- Any assessment work performed in ChatGPT must be exported manually by the user and added under
  `prompts/`. No ChatGPT transcript is claimed as archived here.
- The local Codex store contains Bee prompt templates under its private prompt directory, but those
  are reusable instructions, not conversation histories, and were not copied as transcripts.

## Verification

All seven source and archive line counts match. The archive was checked for the detected test
passwords, JWT test secret, account identifiers, and user-specific local path before commit. The
application source and functionality were not modified.
