import type { ReactNode } from "react";
import type { Msg } from "./types";

/** 左：ベット操作／右：ゲーム画面 */
export default function Shell({ betField, controls, action, stage, msg }: { betField: ReactNode; controls?: ReactNode; action: ReactNode; stage: ReactNode; msg?: Msg }) {
  return (
    <div className="shell">
      <div className="ctrl">
        {betField}
        {controls}
        <div className="act">{action}</div>
      </div>
      <div className="stage">
        {stage}
        {msg && <div className={`msg ${msg.tone ?? ""}`} aria-live="polite">{msg.text}</div>}
      </div>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="field">
      <span className="flabel"><span>{label}</span>{hint && <span>{hint}</span>}</span>
      {children}
    </div>
  );
}
