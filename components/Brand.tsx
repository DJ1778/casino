import { BRAND_ACCENT, BRAND_MAIN } from "@/lib/brand";

export const Brand = () => (
  <div className="brand">
    {BRAND_MAIN}<span>{BRAND_ACCENT}</span>
  </div>
);
export const DemoBadge = () => (
  <div className="demo" title="表示は暗号資産の単位ですが、すべてデモ用の残高です">
    <i />DEMO MODE ・ 換金不可
  </div>
);
