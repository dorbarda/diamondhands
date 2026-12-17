"use client";

import React, { useMemo, useState } from "react";
import { Check, Download, Link2, MessageCircle, Send, Share2 } from "lucide-react";
import {
  downloadMatchCardPng,
  getTelegramShareUrl,
  getWhatsAppShareUrl,
  getXShareUrl,
  renderMatchCardDataUrl,
  shareMatchCardNative,
  type ShareCardInput,
} from "@/lib/share";

function XBrandIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

interface MatchCardShareBarProps {
  card: ShareCardInput;
  resultUrl: string;
  showPreview?: boolean;
}

export function MatchCardShareBar({
  card,
  resultUrl,
  showPreview = true,
}: MatchCardShareBarProps) {
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const gameHomeUrl = useMemo(() => {
    if (typeof window !== "undefined") return window.location.origin;
    try {
      return new URL(resultUrl).origin;
    } catch {
      return resultUrl;
    }
  }, [resultUrl]);

  const payload = useMemo(
    () => ({ ...card, inviteUrl: gameHomeUrl }),
    [card, gameHomeUrl]
  );

  const previewDataUrl = useMemo(() => {
    if (!showPreview) return null;
    return renderMatchCardDataUrl(payload);
  }, [payload, showPreview]);

  const handleNativeShare = async () => {
    const mode = await shareMatchCardNative(payload);
    if (mode === "downloaded") {
      setShareFeedback("Image saved & link copied!");
    } else if (mode === "shared_file") {
      setShareFeedback("Image shared!");
    } else {
      setShareFeedback("Shared!");
    }
    setTimeout(() => setShareFeedback(null), 2400);
  };

  const handleDownload = () => {
    downloadMatchCardPng(payload);
    setShareFeedback("PNG saved!");
    setTimeout(() => setShareFeedback(null), 2000);
  };

  const handleCopyLink = async () => {
    await navigator.clipboard.writeText(resultUrl).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <div id="match-share-panel" className="mt-3.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3">
      {previewDataUrl && (
        <div className="mb-3 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--card)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            id="match-card-preview-img"
            src={previewDataUrl}
            alt={`Matchup card: ${card.mySymbol} vs ${card.oppSymbol}`}
            className="block w-full h-auto"
          />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          id="share-card-native-btn"
          onClick={handleNativeShare}
          className="pill-control !h-9 !rounded-xl !border-[var(--accent-edge)] !bg-[var(--ink)] !px-3.5 !text-xs !font-bold !text-[var(--bg)] hover:opacity-90"
        >
          <Share2 className="h-3.5 w-3.5" />
          <span>{shareFeedback ?? "Share Image"}</span>
        </button>

        <a
          id="share-card-whatsapp-btn"
          href={getWhatsAppShareUrl(resultUrl)}
          target="_blank"
          rel="noopener noreferrer"
          className="pill-control !h-9 !rounded-xl !px-3.5 !text-xs !font-bold no-underline"
          style={{
            borderColor: "rgba(37, 211, 102, 0.45)",
            background: "rgba(37, 211, 102, 0.12)",
            color: "var(--ink)",
          }}
        >
          <MessageCircle className="h-3.5 w-3.5" style={{ color: "#1ea851" }} />
          <span>WhatsApp</span>
        </a>

        <a
          id="share-card-x-btn"
          href={getXShareUrl(undefined, resultUrl)}
          target="_blank"
          rel="noopener noreferrer"
          className="pill-control !h-9 !rounded-xl !px-3.5 !text-xs !font-bold no-underline"
        >
          <XBrandIcon className="h-3.5 w-3.5" />
          <span>Post on X</span>
        </a>

        <button
          type="button"
          id="download-card-btn"
          onClick={handleDownload}
          className="pill-control !h-9 !rounded-xl !px-3 !text-xs"
          title="Download PNG Match Card"
        >
          <Download className="h-3.5 w-3.5" />
          <span>PNG</span>
        </button>

        <button
          type="button"
          id="copy-result-link-btn"
          onClick={handleCopyLink}
          className="pill-control !h-9 !rounded-xl !px-3 !text-xs"
          title="Copy Playable Result Link"
        >
          {copiedLink ? (
            <>
              <Check className="h-3.5 w-3.5 text-[var(--up)]" /> Copied
            </>
          ) : (
            <>
              <Link2 className="h-3.5 w-3.5" /> Link
            </>
          )}
        </button>
      </div>
    </div>
  );
}

interface QuickSocialShareBarProps {
  text: string;
  url: string;
  title?: string;
  showTelegram?: boolean;
  compact?: boolean;
  idPrefix?: string;
}

export function QuickSocialShareBar({
  text,
  url,
  title = "DiamondHands",
  showTelegram = false,
  compact = false,
  idPrefix = "share",
}: QuickSocialShareBarProps) {
  const [copied, setCopied] = useState(false);

  const handleNative = async () => {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch {
        // user cancelled or unavailable
      }
    }
    await navigator.clipboard.writeText(`${text}\n${url}`).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(url ? `${text}\n${url}` : text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const sizeClass = compact ? "!h-8 !px-2.5 !text-xs" : "!h-10 !px-3.5 !text-xs";

  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <a
        id={`${idPrefix}-whatsapp-btn`}
        href={getWhatsAppShareUrl(url ? `${text}\n${url}` : text)}
        target="_blank"
        rel="noopener noreferrer"
        className={`pill-control ${sizeClass} !rounded-xl font-bold no-underline`}
        style={{
          borderColor: "rgba(37, 211, 102, 0.45)",
          background: "rgba(37, 211, 102, 0.12)",
          color: "var(--ink)",
        }}
      >
        <MessageCircle className="h-3.5 w-3.5" style={{ color: "#1ea851" }} />
        <span>WhatsApp</span>
      </a>

      <a
        id={`${idPrefix}-x-btn`}
        href={getXShareUrl(text, url || undefined)}
        target="_blank"
        rel="noopener noreferrer"
        className={`pill-control ${sizeClass} !rounded-xl font-bold no-underline`}
      >
        <XBrandIcon className="h-3.5 w-3.5" />
        <span>X</span>
      </a>

      {showTelegram && url && (
        <a
          id={`${idPrefix}-telegram-btn`}
          href={getTelegramShareUrl(text, url)}
          target="_blank"
          rel="noopener noreferrer"
          className={`pill-control ${sizeClass} !rounded-xl font-bold no-underline`}
          style={{
            borderColor: "rgba(42, 171, 238, 0.45)",
            background: "rgba(42, 171, 238, 0.12)",
            color: "var(--ink)",
          }}
        >
          <Send className="h-3.5 w-3.5" style={{ color: "#229ed9" }} />
          <span>Telegram</span>
        </a>
      )}

      <button
        type="button"
        id={`${idPrefix}-native-btn`}
        onClick={handleNative}
        className={`pill-control ${sizeClass} !rounded-xl font-bold`}
      >
        <Share2 className="h-3.5 w-3.5" />
        <span>Share</span>
      </button>

      <button
        type="button"
        id={`${idPrefix}-copy-btn`}
        onClick={handleCopy}
        className={`pill-control ${sizeClass} !rounded-xl`}
      >
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5 text-[var(--up)]" /> Copied
          </>
        ) : (
          <>
            <Link2 className="h-3.5 w-3.5" /> Copy
          </>
        )}
      </button>
    </div>
  );
}
