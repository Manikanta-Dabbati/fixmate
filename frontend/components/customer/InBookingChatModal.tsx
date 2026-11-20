"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { ChatMessage } from "@/types";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";

interface InBookingChatModalProps {
  jobId: string;
  csrf: string;
  currentUserName?: string;
  isOpen: boolean;
  onClose: () => void;
  apiPrefix?: string;
}

export function InBookingChatModal({
  jobId,
  csrf,
  currentUserName,
  isOpen,
  onClose,
  apiPrefix = "/api/v1/work"
}: InBookingChatModalProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [msgText, setMsgText] = useState("");
  const [fileAttachment, setFileAttachment] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const endRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    const fetchMessages = async () => {
      try {
        const res = await fetch(`${apiPrefix}/bookings/${jobId}/messages`, { cache: "no-store" });
        if (res.ok && active) {
          const data: ChatMessage[] = await res.json();
          setMessages(data);
        }
      } catch {
        // ignore polling errors
      }
    };
    void fetchMessages();
    const interval = setInterval(fetchMessages, 4000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [jobId, isOpen, refreshKey, apiPrefix]);

  useEffect(() => {
    if (isOpen) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, isOpen]);

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    if ((!msgText.trim() && !fileAttachment) || sending) return;
    setSending(true);
    setErr("");
    try {
      let attachmentId: number | null = null;
      if (fileAttachment) {
        if (fileAttachment.size > 2097152) {
          throw new Error("File exceeds 2 MB limit.");
        }
        const fd = new FormData();
        fd.append("file", fileAttachment);
        const upRes = await fetch(`${apiPrefix}/bookings/${jobId}/messages/attachment`, {
          method: "POST",
          headers: { "X-CSRF-TOKEN": csrf },
          body: fd
        });
        if (!upRes.ok) {
          const errText = await upRes.text().catch(() => "");
          throw new Error(errText || "Attachment upload failed.");
        }
        const upData = await upRes.json();
        attachmentId = upData.id;
      }

      const res = await fetch(`${apiPrefix}/bookings/${jobId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": csrf },
        body: JSON.stringify({
          message: msgText.trim() || (fileAttachment ? "Sent an attachment" : ""),
          attachmentId
        })
      });
      if (!res.ok) {
        throw new Error("Could not deliver message.");
      }
      setMsgText("");
      setFileAttachment(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setRefreshKey(k => k + 1);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to send message.");
    } finally {
      setSending(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="💬 Live Service Chat"
      subtitle="Private channel for customer, technician, and operations"
      maxWidth="580px"
    >
      <div className="chat-container" style={{ margin: 0, border: "none", boxShadow: "none" }}>
        {err && (
          <div
            className="notice"
            style={{
              padding: "8px 12px",
              margin: "0 0 10px",
              fontSize: "12px",
              background: "#fee2e2",
              color: "#991b1b"
            }}
          >
            {err}
          </div>
        )}

        <div
          className="chat-messages"
          style={{
            maxHeight: "340px",
            minHeight: "220px",
            background: "var(--color-surface)",
            padding: "12px",
            borderRadius: "8px",
            marginBottom: "12px"
          }}
        >
          {messages.length === 0 ? (
            <div
              style={{
                color: "var(--color-text-secondary)",
                fontSize: "13px",
                textAlign: "center",
                margin: "40px 0"
              }}
            >
              <div style={{ fontSize: "24px", marginBottom: "6px" }}>💬</div>
              No messages yet.<br />Send a message or attach photos to communicate directly.
            </div>
          ) : (
            messages.map(m => {
              const isMe = m.senderName === currentUserName;
              const roleBadgeColor =
                m.senderRole === "TECHNICIAN"
                  ? "#147D83"
                  : m.senderRole === "ADMIN"
                  ? "#92400e"
                  : "#10243A";

              return (
                <div key={m.id} className={`chat-bubble ${isMe ? "bubble-mine" : "bubble-other"}`}>
                  <div className="bubble-meta">
                    <strong>{m.senderName}</strong>
                    <span
                      style={{
                        padding: "1px 6px",
                        borderRadius: "8px",
                        fontSize: "10px",
                        background: isMe ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.06)",
                        color: isMe ? "#ffffff" : roleBadgeColor,
                        fontWeight: 600,
                        textTransform: "uppercase"
                      }}
                    >
                      {m.senderRole}
                    </span>
                    <span>
                      {new Date(m.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit"
                      })}
                    </span>
                  </div>
                  <div className="bubble-text" style={{ fontSize: "13px", lineHeight: "1.4" }}>
                    {m.message}
                  </div>
                  {m.attachmentUrl && (
                    <div className="bubble-attachment" style={{ marginTop: "6px" }}>
                      <a
                        href={m.attachmentUrl}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          fontSize: "12px",
                          textDecoration: "underline",
                          fontWeight: 500,
                          color: isMe ? "#ffffff" : "var(--color-primary-teal)"
                        }}
                      >
                        📎 View attachment
                      </a>
                    </div>
                  )}
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        <form onSubmit={handleSend} style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <input
            value={msgText}
            onChange={e => setMsgText(e.target.value)}
            placeholder="Type a message to technician or support…"
            maxLength={1000}
            disabled={sending}
            style={{
              flex: 1,
              padding: "10px 14px",
              borderRadius: "8px",
              border: "1px solid var(--color-border)",
              fontSize: "14px"
            }}
          />
          <label
            title="Attach image or PDF (max 2 MB)"
            style={{ margin: 0, cursor: "pointer", display: "flex", alignItems: "center" }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,application/pdf"
              disabled={sending}
              onChange={e => setFileAttachment(e.target.files?.[0] || null)}
              style={{ display: "none" }}
            />
            <span
              style={{
                padding: "10px 12px",
                background: fileAttachment ? "#dcfce7" : "var(--color-surface)",
                borderRadius: "8px",
                border: "1px solid var(--color-border)",
                fontSize: "13px",
                fontWeight: 500,
                color: fileAttachment ? "#166534" : "var(--color-text)"
              }}
            >
              {fileAttachment ? `📎 ${fileAttachment.name.slice(0, 8)}…` : "📎"}
            </span>
          </label>
          <Button
            type="submit"
            variant="primary"
            disabled={sending || (!msgText.trim() && !fileAttachment)}
            loading={sending}
          >
            Send
          </Button>
        </form>
      </div>
    </Modal>
  );
}
