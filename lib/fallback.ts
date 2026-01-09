import type { DecisionResponse } from "./schemas.js";

export function fallbackCards(input: {
  text: string;
  userState: string | undefined;
  reason?: string;
}): DecisionResponse {
  const { text, userState, reason } = input;

  return {
    cards: [
      {
        title: "我听到的是",
        content: `你刚才说：“${text}”。我也听到你现在感觉：${userState || "有点难受/不确定"}。`,
      },
      {
        title: "先做一件最小的事",
        content:
          "先把事情从“要一次想完”变成“下一步做什么”。你可以先确认：这件事最晚什么时候必须处理？（哪怕只是一句：今天/明天/本周）",
      },
      {
        title: "把压力拆小一点",
        items: [
          "把“必须做”写成 1 条（越短越好）",
          "把“可以晚点做”写成 1 条",
          "把“我还不知道的”写成 1 条（比如：金额/截止时间/对方回复）",
        ],
      },
      ...(reason
        ? [
            {
              title: "为什么我先给你通用版本",
              content:
                "我这次没有强行给出很具体的路线，是因为信息还不够稳定（或网络/系统忙）。等你补一句最关键的信息，我们再继续往下捋。",
            },
          ]
        : []),
    ],
  };
}
