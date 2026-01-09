import { zodTextFormat } from "openai/helpers/zod";
import {
  DecisionRequestSchema,
  ParseClassifySchema,
  DecisionResponseSchema,
  type DecisionResponse,
} from "../lib/schemas.js";
import { openai, MODEL } from "../lib/openai.js";
import { fallbackCards } from "../lib/fallback.js";
import { softenLanguage } from "../lib/audit.js";

function setCors(res: any) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
}

export default async function handler(req: any, res: any) {
  setCors(res);

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  if (!process.env.OPENAI_API_KEY) {
    return res.status(500).json({ error: "Missing OPENAI_API_KEY" });
  }

  const parsedReq = DecisionRequestSchema.safeParse(req.body);
  if (!parsedReq.success) {
    return res.status(400).json({ error: "Invalid request body" });
  }
  const { text, context } = parsedReq.data;

  let parsed: any = null;
  try {
    const r1 = await openai.responses.parse({
      model: MODEL,
      input: [
        {
          role: "system",
          content:
            "你是一个温柔、包容、理性的“决策辅助”助手。你不替用户做最终决定，只帮助澄清信息、降低压力、给出可执行的下一步。请输出严格结构化结果。",
        },
        {
          role: "user",
          content:
            `用户状态：${context.state}\n` +
            `事情类型：${context.category}\n` +
            `具体情况：${text}\n\n` +
            "任务：\n" +
            "1) 抽取关键信息（截止时间、钱/资源、必须做/可选、未知信息）\n" +
            "2) 给出决策类型 decision_type（BILLS/DAILY_SPEND/TIME_WORK/UNCLEAR）\n" +
            "3) 给出置信度 confidence（0-1），信息越少越低\n" +
            "注意：不要输出建议卡片。",
        },
      ],
      text: { format: zodTextFormat(ParseClassifySchema, "parse_classify") },
    });

    parsed = (r1 as any).output_parsed;
  } catch {
    const fb = fallbackCards({ text, userState: context.state, reason: "parse_fail" });
    return res.status(200).json(fb);
  }

  const conf = typeof parsed?.confidence === "number" ? parsed.confidence : 0;
  if (conf < 0.6) {
    const fb = fallbackCards({ text, userState: context.state, reason: "low_confidence" });
    return res.status(200).json(fb);
  }

  let cardsResp: DecisionResponse | null = null;
  try {
    const r2 = await openai.responses.parse({
      model: MODEL,
      input: [
        {
          role: "system",
          content:
            "你是一个温柔、包容、理性的“决策辅助”助手。输出必须是 JSON，字段仅包含：cards:[{title, content?, items?}]。你不替用户做最终决定，不做价值排序，不追求效率最大化。",
        },
        {
          role: "user",
          content:
            `用户状态：${context.state}\n` +
            `事情类型：${context.category}\n` +
            `具体情况：${text}\n\n` +
            `上一步抽取信息（仅供参考）：${JSON.stringify(parsed)}\n\n` +
            "请给 3-4 张“思考建议卡片”，帮助用户理清现状。\n" +
            "要求：\n" +
            "- 卡片必须具体、可执行（但不替用户做决定）\n" +
            "- 至少 1 张卡片用于“信息补全/需要问的问题”\n" +
            "- 至少 1 张卡片用于“最小下一步”\n" +
            "- 中文输出，语气温和不过度专业化\n",
        },
      ],
      text: { format: zodTextFormat(DecisionResponseSchema, "decision_cards") },
    });

    cardsResp = (r2 as any).output_parsed as DecisionResponse;
  } catch {
    const fb = fallbackCards({ text, userState: context.state, reason: "cards_fail" });
    return res.status(200).json(fb);
  }

  const audited = softenLanguage(cardsResp);

  return res.status(200).json(audited);
}
