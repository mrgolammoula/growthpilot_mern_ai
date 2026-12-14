import React, { useEffect, useRef, useState } from "react";
import {
  Sparkles,
  Image as ImageIcon,
  Video,
  MessageCircle,
  Download,
  Copy,
  Check,
  Volume2,
  Square,
  Layers,
  ShieldCheck,
} from "lucide-react";

export default function MultimodalEngine({
  products = [],
  selectedProduct = "",
  onSelectProduct,
  authFetch,
  onGenerated,
}) {
  const [productTitle, setProductTitle] = useState(
    selectedProduct || products[0]?.title || "Botanical Glow Serum"
  );
  const [brandName, setBrandName] = useState("Aura Botanics");
  const [brandColor, setBrandColor] = useState("#10b981");
  const [brandTone, setBrandTone] = useState("Minimalist Luxury");
  const [language, setLanguage] = useState("Bangla");
  const [brief, setBrief] = useState(
    "Launch campaign with instant skin glow & margin-safe offer"
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [kit, setKit] = useState(null);
  const [recentKits, setRecentKits] = useState([]);
  const [copiedKey, setCopiedKey] = useState("");
  const [isPlaying, setIsPlaying] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [sceneIdx, setSceneIdx] = useState(0);

  const posterCanvasRef = useRef(null);
  const videoCanvasRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);

  useEffect(() => {
    if (selectedProduct) {
      setProductTitle(selectedProduct);
    } else if (products.length > 0 && !productTitle) {
      setProductTitle(products[0].title);
    }
  }, [selectedProduct, products]);

  const loadRecentKits = async () => {
    if (!authFetch) return;
    try {
      const res = await authFetch("/api/ai/campaign-kits");
      const data = await res.json();
      if (Array.isArray(data?.kits)) {
        setRecentKits(data.kits);
        if (data.kits.length > 0 && !kit) {
          setKit(data.kits[0]);
        }
      }
    } catch (_) {}
  };

  useEffect(() => {
    loadRecentKits();
  }, []);

  const currentProd =
    products.find((p) => p.title === productTitle) || products[0] || null;
  const priceNum = Number(kit?.price ?? currentProd?.price ?? 48);
  const costNum = Number(currentProd?.cost ?? 11);
  const marginPct =
    kit?.margin ??
    (priceNum > 0 ? Math.round(((priceNum - costNum) / priceNum) * 100) : 75);

  const handleGenerate = async (e) => {
    e?.preventDefault();
    setLoading(true);
    setError("");
    stopPlayback();
    try {
      const res = await authFetch("/api/ai/generate-campaign-kit", {
        method: "POST",
        body: JSON.stringify({
          productTitle: productTitle || "Botanical Glow Serum",
          brandName,
          brandColor,
          brandTone,
          brief,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to generate campaign kit");
      }
      setKit(data.kit);
      setSceneIdx(0);
      await loadRecentKits();
      if (onGenerated) onGenerated();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const renderPosterCanvas = (imgObj = null) => {
    const canvas = posterCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    const accent = kit?.brandColor || brandColor || "#10b981";
    const headline =
      kit?.posterHeadline || `${productTitle} — ${brandName}`;
    const badgeText =
      kit?.safeOfferBadge ||
      (language === "Bangla" ? "প্রফিট-সেফ অফার" : "PROFIT-SAFE OFFER");
    const ctaText =
      kit?.posterCta || (language === "Bangla" ? "এখনই অর্ডার করুন" : "Shop Now");

    ctx.fillStyle = "#090d16";
    ctx.fillRect(0, 0, w, h);

    if (imgObj && imgObj.complete && imgObj.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = 0.36;
      ctx.drawImage(imgObj, 0, 0, w, h);
      ctx.restore();
    }

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "rgba(9,13,22,0.55)");
    grad.addColorStop(0.55, "rgba(9,13,22,0.78)");
    grad.addColorStop(1, "rgba(9,13,22,0.96)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, w - 36, h - 36);

    ctx.fillStyle = accent;
    ctx.font = "bold 16px sans-serif";
    ctx.fillText((kit?.brandName || brandName).toUpperCase(), 40, 62);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 28px sans-serif";
    const words = headline.split(" ");
    let line = "";
    let y = 135;
    for (let i = 0; i < words.length; i++) {
      const testLine = line + words[i] + " ";
      if (ctx.measureText(testLine).width > w - 80 && i > 0) {
        ctx.fillText(line.trim(), 40, y);
        line = words[i] + " ";
        y += 38;
      } else {
        line = testLine;
      }
    }
    ctx.fillText(line.trim(), 40, y);

    ctx.fillStyle = accent;
    ctx.fillRect(40, h - 160, Math.min(w - 80, ctx.measureText(badgeText).width + 32), 36);
    ctx.fillStyle = "#04130d";
    ctx.font = "bold 15px sans-serif";
    ctx.fillText(badgeText, 56, h - 137);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText(`$${priceNum}  •  ${ctaText}`, 40, h - 75);
  };

  useEffect(() => {
    if (!kit?.posterUrl) {
      renderPosterCanvas(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => renderPosterCanvas(img);
    img.onerror = () => renderPosterCanvas(null);
    img.src = kit.posterUrl;
  }, [kit, brandColor, brandName, priceNum, language]);

  const drawVideoFrame = (idx, tick) => {
    const canvas = videoCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    const scenes = kit?.videoStoryboard || [];
    const active = scenes[idx] || {
      scene: 1,
      duration: "0-5s",
      caption: brief,
      voiceover: brief,
    };
    const accent = kit?.brandColor || brandColor || "#10b981";
    const zoom = 1 + 0.04 * Math.sin(tick * 0.15);

    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-w / 2, -h / 2);
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.16;
    ctx.beginPath();
    ctx.arc(w * 0.78, h * 0.3, 120, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = accent;
    ctx.font = "bold 14px sans-serif";
    ctx.fillText(
      `${kit?.brandName || brandName} • SCENE ${active.scene}/3 (${active.duration})`,
      28,
      42
    );

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 22px sans-serif";
    const words = (active.caption || "").split(" ");
    let line = "";
    let y = 115;
    for (let i = 0; i < words.length; i++) {
      const test = line + words[i] + " ";
      if (ctx.measureText(test).width > w - 56 && i > 0) {
        ctx.fillText(line.trim(), 28, y);
        line = words[i] + " ";
        y += 30;
      } else {
        line = test;
      }
    }
    ctx.fillText(line.trim(), 28, y);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "14px sans-serif";
    ctx.fillText(`VO: ${active.voiceover || ""}`.slice(0, 74), 28, h - 32);
  };

  useEffect(() => {
    drawVideoFrame(sceneIdx, 0);
  }, [kit, sceneIdx, brandColor, brandName, brief]);

  const speakText = (text, lang) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === "Bangla" ? "bn-BD" : "en-US";
    utter.rate = 0.98;
    window.speechSynthesis.speak(utter);
  };

  const stopPlayback = () => {
    setIsPlaying(false);
    setIsRecording(false);
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      try {
        recorderRef.current.stop();
      } catch (_) {}
    }
  };

  const playVideoAd = (recordWebm = false) => {
    const scenes = kit?.videoStoryboard || [];
    if (!scenes.length) return;
    stopPlayback();
    setIsPlaying(true);

    let current = 0;
    let tick = 0;
    setSceneIdx(0);
    speakText(scenes[0].voiceover || scenes[0].caption, kit?.language || language);

    if (recordWebm && videoCanvasRef.current?.captureStream && window.MediaRecorder) {
      try {
        const stream = videoCanvasRef.current.captureStream(24);
        const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
        chunksRef.current = [];
        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
        };
        recorder.onstop = () => {
          const blob = new Blob(chunksRef.current, { type: "video/webm" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `${(kit?.productTitle || "campaign")
            .toLowerCase()
            .replace(/\s+/g, "-")}-ad.webm`;
          a.click();
          URL.revokeObjectURL(url);
          setIsRecording(false);
        };
        recorderRef.current = recorder;
        recorder.start();
        setIsRecording(true);
      } catch (_) {}
    }

    const frameTimer = setInterval(() => {
      tick += 1;
      drawVideoFrame(current, tick);
    }, 120);

    const sceneTimer = setInterval(() => {
      current += 1;
      if (current >= scenes.length) {
        clearInterval(frameTimer);
        clearInterval(sceneTimer);
        setIsPlaying(false);
        if (recorderRef.current && recorderRef.current.state !== "inactive") {
          try {
            recorderRef.current.stop();
          } catch (_) {}
        }
        return;
      }
      setSceneIdx(current);
      speakText(
        scenes[current].voiceover || scenes[current].caption,
        kit?.language || language
      );
    }, 2600);
  };

  const downloadPosterPng = () => {
    const canvas = posterCanvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `${(kit?.productTitle || "poster")
      .toLowerCase()
      .replace(/\s+/g, "-")}-poster.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const copyText = (key, text) => {
    if (!text) return;
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(""), 1600);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
              <Sparkles className="w-4 h-4" />
              Profit-Aware Multimodal Engine (Poster • Voice Video • Social-to-COD Funnel)
            </div>
            <h2 className="text-lg font-bold text-white mt-1">
              Imprnt AI Creative Style + PromothAI Social Funnel + COGS Margin Guard
            </h2>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-medium">
              Gross Margin: {marginPct}%
            </span>
            <span className="px-2.5 py-1 rounded-full bg-slate-800 text-slate-200 border border-slate-700 font-medium">
              {kit?.safeOfferBadge || "Margin Guardrail Ready"}
            </span>
          </div>
        </div>

        <form onSubmit={handleGenerate} className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Hero SKU</label>
            {products.length > 0 ? (
              <select
                value={productTitle}
                onChange={(e) => {
                  setProductTitle(e.target.value);
                  if (onSelectProduct) onSelectProduct(e.target.value);
                }}
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
              >
                {products.map((p) => (
                  <option key={p._id || p.title} value={p.title}>
                    {p.title} (${p.price})
                  </option>
                ))}
              </select>
            ) : (
              <input
                value={productTitle}
                onChange={(e) => setProductTitle(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
              />
            )}
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Brand Name</label>
            <input
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
            />
          </div>

          <div className="flex gap-2">
            <div className="flex-1">
              <label className="block text-xs text-slate-400 mb-1">Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
              >
                <option value="Bangla">Bangla (বাংলা)</option>
                <option value="English">English</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Color</label>
              <input
                type="color"
                value={brandColor}
                onChange={(e) => setBrandColor(e.target.value)}
                className="h-[38px] w-14 rounded-lg bg-slate-950 border border-slate-700 p-1 cursor-pointer"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Brand Tone</label>
            <input
              value={brandTone}
              onChange={(e) => setBrandTone(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs text-slate-400 mb-1">One-Line Campaign Brief</label>
            <div className="flex gap-2">
              <input
                value={brief}
                onChange={(e) => setBrief(e.target.value)}
                className="flex-1 rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
              />
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm flex items-center gap-2 disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4" />
                {loading ? "Generating..." : "Generate Kit"}
              </button>
            </div>
          </div>
        </form>

        {error && (
          <p className="mt-3 text-xs text-rose-400 bg-rose-950/40 border border-rose-800/60 rounded-lg px-3 py-2">
            {error}
          </p>
        )}
      </div>

      {kit && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-white">
                <ImageIcon className="w-4 h-4 text-emerald-400" />
                Branded Campaign Poster
              </span>
              <button
                type="button"
                onClick={downloadPosterPng}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-white flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                PNG
              </button>
            </div>
            <canvas
              ref={posterCanvasRef}
              width={480}
              height={420}
              className="w-full rounded-lg border border-slate-800 bg-slate-950"
            />
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-white">
                <Video className="w-4 h-4 text-emerald-400" />
                15s Spoken Video Ad ({kit.language})
              </span>
              <div className="flex items-center gap-2">
                {!isPlaying ? (
                  <>
                    <button
                      type="button"
                      onClick={() => playVideoAd(false)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center gap-1"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      Play + Voice
                    </button>
                    <button
                      type="button"
                      onClick={() => playVideoAd(true)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-white flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export .webm
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={stopPlayback}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs flex items-center gap-1"
                  >
                    <Square className="w-3.5 h-3.5" />
                    Stop {isRecording ? "(Rec)" : ""}
                  </button>
                )}
              </div>
            </div>
            <canvas
              ref={videoCanvasRef}
              width={480}
              height={270}
              className="w-full rounded-lg border border-slate-800 bg-slate-950"
            />
            <div className="space-y-1.5">
              {(kit.videoStoryboard || []).map((sc) => (
                <div
                  key={sc.scene}
                  className="text-xs rounded-lg bg-slate-950/80 border border-slate-800/80 px-3 py-2 text-slate-300"
                >
                  <span className="font-semibold text-emerald-400">
                    Scene {sc.scene} ({sc.duration}):
                  </span>{" "}
                  {sc.caption}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 space-y-3">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-white">
              <Layers className="w-4 h-4 text-emerald-400" />
              Ready-to-Post Captions
            </span>
            {(kit.captions || []).map((c, idx) => (
              <div
                key={idx}
                className="rounded-lg bg-slate-950 border border-slate-800 p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-emerald-300">
                    {c.channel} • {c.hookType}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText(`cap-${idx}`, c.text)}
                    className="text-slate-300 hover:text-white inline-flex items-center gap-1"
                  >
                    {copiedKey === `cap-${idx}` ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedKey === `cap-${idx}` ? "Copied" : "Copy"}
                  </button>
                </div>
                <p className="text-xs text-slate-300 whitespace-pre-line">{c.text}</p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 space-y-3">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-white">
              <MessageCircle className="w-4 h-4 text-emerald-400" />
              Reel → Comment → DM → COD Order Funnel
            </span>
            {kit.funnelKit &&
              [
                ["Reel Hook", kit.funnelKit.reelHook, "f1"],
                ["Comment Auto-Reply", kit.funnelKit.commentAutoReply, "f2"],
                ["DM / COD Closer", kit.funnelKit.dmCloser, "f3"],
                ["Margin & COD Guard", kit.funnelKit.orderGuardrail, "f4"],
              ].map(([label, val, key]) => (
                <div
                  key={key}
                  className="rounded-lg bg-slate-950 border border-slate-800 p-3 space-y-1"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-emerald-300 inline-flex items-center gap-1">
                      {key === "f4" && <ShieldCheck className="w-3.5 h-3.5" />}
                      {label}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText(key, val)}
                      className="text-slate-300 hover:text-white inline-flex items-center gap-1"
                    >
                      {copiedKey === key ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedKey === key ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <p className="text-xs text-slate-300">{val}</p>
                </div>
              ))}
          </div>
        </div>
      )}

      {recentKits.length > 0 && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="text-xs font-semibold text-slate-400 mb-2">
            Saved Campaign Kits ({recentKits.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {recentKits.map((item) => (
              <button
                key={item._id}
                type="button"
                onClick={() => {
                  setKit(item);
                  setSceneIdx(0);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs border transition ${
                  kit?._id === item._id
                    ? "bg-emerald-500/20 border-emerald-500 text-emerald-200"
                    : "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700"
                }`}
              >
                {item.productTitle} • {item.language} • {item.margin}% GM
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
