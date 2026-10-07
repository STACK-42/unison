export interface Brief {
  question: string;
  options: string[];
  deciderName: string;
}

export interface Turn {
  from: "unison" | "participant";
  text: string;
}

/** A one-line constraint its owner approved for sharing. Never the owner's raw words. */
export interface SharedConstraint {
  personId: string;
  name: string;
  text: string;
}

export type InterviewStep = { kind: "ask"; text: string } | { kind: "propose"; constraint: string };
