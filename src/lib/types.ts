export type FlowStepDetail = {
  inputs: string;
  outputs: string;
  decisions: string;
  ai: string;
  change?: string;
};

export type FlowStep = {
  id: string;
  name: string;
  owner: "human" | "ai_assisted" | "ai_led";
  confirm: "confirmed" | "estimated";
  desc: string;
  detail: FlowStepDetail;
  changeType?: "new" | "removed" | "changed" | "merged" | "unchanged";
};

export type Task = {
  id: string;
  title: string;
  status: "designing" | "trialing" | "operating";
  stage: number;
  updatedAt: string;
  tags: string[];
  currentFlow: FlowStep[];
  improvedFlow?: FlowStep[];
};
