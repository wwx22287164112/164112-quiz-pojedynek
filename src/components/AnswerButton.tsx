"use client";
// One of the four answers on /gry/[id]/tura. After answering it turns green (correct) or red (wrong choice).
import { Button } from "react-bootstrap";

export type AnswerButtonState = "idle" | "correct" | "wrong" | "other";

const VARIANTS: Record<AnswerButtonState, string> = {
  idle: "outline-primary",
  correct: "success",
  wrong: "danger",
  other: "outline-secondary",
};

type Props = { text: string; state: AnswerButtonState; disabled: boolean; onClick: () => void };

export default function AnswerButton({ text, state, disabled, onClick }: Props) {
  return (
    <Button variant={VARIANTS[state]} size="lg" className="w-100 h-100" disabled={disabled} onClick={onClick}>
      {text}
    </Button>
  );
}
