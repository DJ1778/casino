"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import {
  PLINKO_TABLE, crashPointFrom, diceRoll, floatsFromBytes, floatsNeeded, hmacMessage, limboResult, minePositions, plinkoPath, slotReels, type PlinkoRows,
} from "@/lib/fair-shared";

type FairState = { serverSeedHash: string; clientSeed: string; nonce: number;
  previous: { serverSeed: string; serverSeedHash: string; clientSeed: string; lastNonce: number } | null };

const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
async function floatsWeb(serverSeed: string, clientSeed: string, nonce: number, count: number) {
  const key = await crypto.subtle.importKey("raw", enc.encode(serverSeed), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const out: number[] = [];
  for (let r = 0; out.length < count; r++) out.push(...floatsFromBytes(new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(hmacMessage(clientSeed, nonce, r))))));
  return out;
}

export default function FairPanel() {
  const [st, setSt] = useState<FairState | null>(null);
  const [seedText, setSeedText] = useState("");
  const [note, setNote] = useState("");
  const [vf, setVf] = useState({ serverSeed: "", clientSeed: "", nonce: "0", game: "dice", opt: "3" });
  const [out, setOut] = useState<{ hash: string; result: string } | null>(null);

  useEffect(() => { api<FairState>("/api/fair").then((s) => { setSt(s); setSeedText(s.clientSeed); }).catch(() => {}); }, []);

  async function rotate() {
    try {
      const s = await api<FairState>("/api/fair", { clientSeed: seedText });
      setSt(s); setNote("シードを交換しました。前のサーバーシードが公開されています。");
      if (s.previous) setVf((v) => ({ ...v, serverSeed: s.previous!.serverSeed, clientSeed: s.previous!.clientSeed ?? "" }));
    } catch (e) { setNote((e as Error).message); }
  }

  async function verify() {
    const n = Number(vf.nonce);
    const fl = await floatsWeb(vf.serverSeed, vf.clientSeed, n, 24);
    const hash = hex(await crypto.subtle.digest("SHA-256", enc.encode(vf.serverSeed)));
    let result = "";
    if (vf.game === "dice") result = `ダイスの出目 ${diceRoll(fl[0]).toFixed(2)}`;
    if (vf.game === "limbo") result = `リンボ ${limboResult(fl[0]).toFixed(2)}×`;
    if (vf.game === "crash") result = `クラッシュ地点 ${crashPointFrom((await floatsWeb(vf.serverSeed, "crash", n, 1))[0]).toFixed(2)}×（ノンス欄にラウンド番号を入れてください）`;
    if (vf.game === "slots") result = `スロット ${slotReels(fl).join(" ")}`;
    if (vf.game === "mines") result = `地雷の位置（1〜25）：${minePositions(fl, Number(vf.opt)).map((x) => x + 1).join(", ")}`;
    if (vf.game === "plinko") {
      const rows = Number(vf.opt) as PlinkoRows, path = plinkoPath(fl.slice(0, floatsNeeded.plinko), rows);
      const bin = path.reduce<number>((a, d) => a + d, 0);
      result = `プリンコ ${path.map((d) => (d ? "右" : "左")).join("")} → ${bin + 1}番目の枠（低 ${PLINKO_TABLE[rows].low[bin]}× ／ 中 ${PLINKO_TABLE[rows].medium[bin]}× ／ 高 ${PLINKO_TABLE[rows].high[bin]}×）`;
    }
    setOut({ hash, result });
  }

  return (
    <details className="ledger fair">
      <summary><h2>公平性（Provably Fair）</h2><span className="who">結果がベット前に決まっていて、改ざんされていないことを自分で確かめられます</span></summary>
      <div className="fairgrid">
        <div className="stack">
          <p className="who" style={{ margin: 0 }}>
            結果は HMAC-SHA256(サーバーシード, 「クライアントシード:ノンス:ラウンド」) から作られます。サーバーシードはハッシュだけを先に公開し、
            シードを交換したときに本体を公開します。ノンスはベットごとに1ずつ増えます。
          </p>
          <label className="kv"><span>サーバーシード（ハッシュ）</span><code>{st?.serverSeedHash ?? "…"}</code></label>
          <label className="kv"><span>次のノンス</span><code>{st?.nonce ?? "…"}</code></label>
          <label className="kv" htmlFor="client-seed"><span>クライアントシード（自由に変更できます）</span>
            <div className="betin"><input id="client-seed" value={seedText} onChange={(e) => setSeedText(e.target.value)} maxLength={64} /></div>
          </label>
          <button className="go alt" onClick={rotate}>シードを交換して公開</button>
          {note && <p className="who" style={{ margin: 0 }}>{note}</p>}
          {st?.previous && <>
            <label className="kv"><span>前のサーバーシード（公開済み）</span><code>{st.previous.serverSeed}</code></label>
            <label className="kv"><span>前のクライアントシード ／ 使ったノンス</span><code>{st.previous.clientSeed} ／ 0〜{st.previous.lastNonce}</code></label>
          </>}
        </div>
        <div className="stack">
          <h3 style={{ margin: 0, fontSize: 14 }}>検証ツール</h3>
          <label className="kv" htmlFor="vf-server"><span>サーバーシード</span><div className="betin"><input id="vf-server" value={vf.serverSeed} onChange={(e) => setVf({ ...vf, serverSeed: e.target.value })} /></div></label>
          <label className="kv" htmlFor="vf-client"><span>クライアントシード</span><div className="betin"><input id="vf-client" value={vf.clientSeed} onChange={(e) => setVf({ ...vf, clientSeed: e.target.value })} /></div></label>
          <div className="trio">
            <label className="kv" htmlFor="vf-nonce"><span>ノンス</span><div className="betin"><input id="vf-nonce" inputMode="numeric" value={vf.nonce} onChange={(e) => setVf({ ...vf, nonce: e.target.value })} /></div></label>
            <label className="kv" htmlFor="vf-game"><span>ゲーム</span>
              <select id="vf-game" className="sel" value={vf.game} onChange={(e) => setVf({ ...vf, game: e.target.value, opt: e.target.value === "plinko" ? "12" : "3" })}>
                <option value="dice">ダイス</option><option value="limbo">リンボ</option><option value="mines">マインズ</option><option value="plinko">プリンコ</option><option value="slots">スロット</option><option value="crash">クラッシュ</option>
              </select></label>
            {(vf.game === "mines" || vf.game === "plinko") && (
              <label className="kv" htmlFor="vf-opt"><span>{vf.game === "mines" ? "地雷の数" : "段数"}</span><div className="betin"><input id="vf-opt" inputMode="numeric" value={vf.opt} onChange={(e) => setVf({ ...vf, opt: e.target.value })} /></div></label>
            )}
          </div>
          <button className="go alt" onClick={verify} disabled={!vf.serverSeed}>結果を計算</button>
          {out && <>
            <label className="kv"><span>このサーバーシードのハッシュ</span><code>{out.hash}</code></label>
            <p style={{ margin: 0, fontWeight: 600 }}>{out.result}</p>
          </>}
          <p className="who" style={{ margin: 0 }}>トランプのゲームは、同じ乱数で山札を並べ替えています（lib/fair-shared.ts の shuffleCards）。</p>
        </div>
      </div>
    </details>
  );
}
