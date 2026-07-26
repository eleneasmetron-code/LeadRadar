import type { Lead } from '../types';

interface OpenRouterScore {
  score: number;
  reason: string;
  suggestedOffer: string;
  risks: string[];
  missingData: string[];
  tags: string[];
  manualCheck: boolean;
  model: string;
}

const aiRequestTimeoutMs = 25_000;

export async function scoreLeadWithOpenRouter(lead: Lead, offer: string, model: string, signal?: AbortSignal): Promise<OpenRouterScore> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), aiRequestTimeoutMs);
  const stopFromParent = () => controller.abort();

  if (signal?.aborted) {
    controller.abort();
  } else {
    signal?.addEventListener('abort', stopFromParent, { once: true });
  }

  let response: Response;
  try {
    response = await fetch('/api/ai-score', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: lead.name,
        niche: lead.niche,
        city: lead.city,
        country: lead.country,
        website: lead.website || 'нет сайта',
        phone: lead.phone || 'телефон не найден',
        email: lead.email || 'email не найден',
        description: lead.description,
        sourceUrl: lead.sourceUrl,
        currentOffer: offer,
        model,
        foundSignals: lead.signals,
        tags: lead.tags,
        rule: 'Не придумывать факты. Оценивать только по переданным данным.',
      }),
    });
  } catch (error) {
    if (signal?.aborted) {
      throw new Error('Задача остановлена пользователем');
    }

    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error(`OpenRouter не ответил за ${Math.round(aiRequestTimeoutMs / 1000)} секунд`);
    }

    throw error;
  } finally {
    window.clearTimeout(timeout);
    signal?.removeEventListener('abort', stopFromParent);
  }

  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(data?.error ?? `ошибка ${response.status}`);
  }

  return (await response.json()) as OpenRouterScore;
}

export function applyOpenRouterScore(lead: Lead, aiScore: OpenRouterScore): Lead {
  const nextStatus = lead.leadStatus === 'duplicate' ? 'duplicate' : aiScore.score >= 70 ? 'interesting' : 'new';
  const modelTag = `ИИ: ${aiScore.model}`;

  return {
    ...lead,
    score: aiScore.score,
    reason: aiScore.reason,
    suggestedOffer: aiScore.suggestedOffer || lead.suggestedOffer,
    aiComment: `${aiScore.reason}${aiScore.manualCheck ? '. Нужно проверить вручную.' : ''}`,
    risks: aiScore.risks,
    missingData: aiScore.missingData,
    tags: [...new Set([...lead.tags, ...aiScore.tags, modelTag])],
    leadStatus: nextStatus,
    statusHistory:
      nextStatus === lead.leadStatus
        ? lead.statusHistory
        : [
            ...lead.statusHistory,
            {
              status: nextStatus,
              date: new Date().toISOString(),
              note: 'Статус обновлён после оценки OpenRouter',
            },
          ],
  };
}
