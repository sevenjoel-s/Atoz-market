import { GoogleGenAI } from '@google/genai';

export class StudioAiError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export type StudioAiOperation =
  | 'remove_bg'
  | 'replace_bg'
  | 'enhance'
  | 'upscale'
  | 'remove_object'
  | 'replace_object'
  | 'restore'
  | 'expand'
  | 'generate'
  | 'img2img'
  | 'custom_prompt'
  | 'design_copy';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new StudioAiError(
      402,
      'Gemini AI image tools require a billing-enabled GEMINI_API_KEY configured in AI Studio Settings > Secrets. All manual canvas editing, filters, layers, text, shapes, and multi-format exports remain 100% active.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function parseDataUrl(dataUrl: string): { mimeType: string; base64: string } | null {
  const match = /^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/.exec(dataUrl.trim());
  if (!match) return null;
  return { mimeType: match[1], base64: match[2] };
}

function buildInstruction(operation: StudioAiOperation, userPrompt: string): string {
  const extra = userPrompt.trim();
  switch (operation) {
    case 'remove_bg':
      return `Isolate the primary foreground subject cleanly and place it on a pure solid studio neutral/transparent-ready matte white backdrop (#FFFFFF) with crisp edges, preserving fine hair, edges, and subject lighting.${extra ? ` Additional guidance: ${extra}` : ''}`;
    case 'replace_bg':
      return `Keep the exact foreground subject intact with natural edge blending and realistic contact shadows, and replace only the background with: ${extra || 'a softly lit minimalist architectural studio backdrop'}.`;
    case 'enhance':
      return `Perform studio-grade color grading, balanced exposure, micro-contrast enhancement, noise reduction, and natural sharpness while preserving subject identity and composition.${extra ? ` Style note: ${extra}` : ''}`;
    case 'upscale':
      return `Reconstruct and sharpen fine textures, crisp typography edges, and surface micro-details at ultra-high resolution without altering the artwork subject or layout.${extra ? ` Focus on: ${extra}` : ''}`;
    case 'remove_object':
      return `Seamlessly remove the specified unwanted object or element while naturally reconstructing the background texture and lighting behind it: ${extra || 'remove distracting background clutter'}.`;
    case 'replace_object':
      return `Preserve the overall scene lighting, perspective, and composition while modifying/replacing the target area as requested: ${extra || 'refine the focal object with polished studio detail'}.`;
    case 'restore':
      return `Restore image clarity, repair compression artifacts, scratches, or faded tones, and recover crisp photographic detail cleanly.${extra ? ` Note: ${extra}` : ''}`;
    case 'expand':
      return `Seamlessly extend and outpaint the scene edges naturally matching the existing lighting, perspective, and artistic style.${extra ? ` Extend with: ${extra}` : ''}`;
    case 'img2img':
      return `Transform this artwork cleanly using the following creative direction while preserving key composition geometry: ${extra || 'apply a refined editorial illustration finish'}.`;
    case 'generate':
      return extra || 'Clean modern studio graphic illustration with balanced composition and crisp detail';
    case 'custom_prompt':
    default:
      return extra || 'Enhance and polish this image cleanly with studio lighting and crisp contrast.';
  }
}

function mapGeminiSdkError(err: unknown): StudioAiError {
  if (err instanceof StudioAiError) return err;
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  if (lower.includes('api_key') || lower.includes('api key') || lower.includes('invalid')) {
    return new StudioAiError(
      403,
      'Configured GEMINI_API_KEY is invalid or missing permissions. Check AI Studio Settings > Secrets.'
    );
  }
  if (lower.includes('403') || lower.includes('permission') || lower.includes('billing')) {
    return new StudioAiError(
      402,
      'Gemini paid image generation requires a billing-enabled Gemini API key in AI Studio Settings > Secrets.'
    );
  }
  if (lower.includes('429') || lower.includes('quota') || lower.includes('resource_exhausted')) {
    return new StudioAiError(
      429,
      'Gemini AI rate limit or quota reached. Please wait a moment or check your API quota.'
    );
  }
  return new StudioAiError(502, `AI image request failed: ${msg.slice(0, 220)}`);
}

export async function runStudioAiImageEdit(params: {
  operation: StudioAiOperation;
  prompt: string;
  imageDataUrl?: string;
  highRes?: boolean;
  aspectRatio?: string;
}): Promise<{ dataUrl: string; mimeType: string; modelUsed: string }> {
  const ai = getGeminiClient();
  const modelUsed = params.highRes ? 'gemini-nano-banana-2.1' : 'gemini-3.1-flash-lite-image';
  const instruction = buildInstruction(params.operation, params.prompt || '');

  const contents: Array<string | { inlineData: { data: string; mimeType: string } }> = [];
  if (params.operation !== 'generate' && params.imageDataUrl) {
    const parsed = parseDataUrl(params.imageDataUrl);
    if (!parsed) {
      throw new StudioAiError(400, 'Please provide a valid canvas snapshot or uploaded image (PNG/JPG/WEBP).');
    }
    contents.push({
      inlineData: {
        data: parsed.base64,
        mimeType: parsed.mimeType,
      },
    });
  }
  contents.push(instruction);

  const imageConfig: Record<string, string> = {};
  if (params.aspectRatio && ['1:1', '3:4', '4:3', '9:16', '16:9'].includes(params.aspectRatio)) {
    imageConfig.aspectRatio = params.aspectRatio;
  }
  if (params.highRes) {
    imageConfig.imageSize = '2K';
  }

  try {
    const response = await ai.models.generateContent({
      model: modelUsed,
      contents,
      config: Object.keys(imageConfig).length > 0 ? { imageConfig } : undefined,
    });

    const parts = response.candidates?.[0]?.content?.parts || [];
    for (const part of parts) {
      if (part.inlineData?.data) {
        const mimeType = part.inlineData.mimeType || 'image/png';
        return {
          dataUrl: `data:${mimeType};base64,${part.inlineData.data}`,
          mimeType,
          modelUsed,
        };
      }
    }
    const textReply = parts.find((p) => p.text)?.text;
    throw new StudioAiError(
      422,
      textReply
        ? `Model declined to render an image: ${textReply.slice(0, 200)}`
        : 'AI returned no image output for that prompt. Try adjusting the instructions.'
    );
  } catch (err) {
    throw mapGeminiSdkError(err);
  }
}

export async function runStudioDesignCopySuggestion(params: {
  topic: string;
  context?: string;
}): Promise<{ text: string; modelUsed: string }> {
  const ai = getGeminiClient();
  const modelUsed = 'gemini-4-hydrogen';
  try {
    const response = await ai.models.generateContent({
      model: modelUsed,
      contents: `You are a concise typography and brand art director inside ATOZ Design Studio. Generate 3 crisp headline + subtitle copy ideas and a matching 3-color hex palette for: ${params.topic || 'modern digital product launch'}. ${params.context ? `Context: ${params.context}` : ''}`,
    });
    return {
      text: response.text || 'No copy generated.',
      modelUsed,
    };
  } catch (err) {
    throw mapGeminiSdkError(err);
  }
}
