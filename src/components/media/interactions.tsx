"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, json } from "@/lib/api-client";
import { Icon } from "@/components/ui/icon";
import { useApp } from "@/components/providers/app-provider";

type Comment = {
  id: string;
  body: string;
  createdAt: string;
  userId: string;
  user: { id: string; username: string; displayName: string };
};
export function Interactions({ mediaId }: { mediaId: string }) {
  const { user } = useApp();
  const [comments, setComments] = useState<Comment[]>([]);
  const [count, setCount] = useState(0);
  const [liked, setLiked] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    Promise.all([
      api<{ comments: Comment[] }>(`/api/media/${mediaId}/comments`),
      api<{ count: number; liked: boolean }>(`/api/media/${mediaId}/likes`),
    ])
      .then(([commentData, likeData]) => {
        if (active) {
          setComments(commentData.comments);
          setCount(likeData.count);
          setLiked(likeData.liked);
        }
      })
      .catch((issue) => {
        if (active)
          setError(issue instanceof Error ? issue.message : "Interaksi tidak dapat dimuat.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mediaId, user?.id]);
  async function toggleLike() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const data = await api<{ count: number; liked: boolean }>(
        `/api/media/${mediaId}/likes`,
        json("POST"),
      );
      setCount(data.count);
      setLiked(data.liked);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Suka tidak dapat disimpan.");
    } finally {
      setBusy(false);
    }
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!text.trim()) {
      setError("Komentar tidak boleh kosong.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const data = await api<{ comment: Comment }>(
        `/api/media/${mediaId}/comments`,
        json("POST", { body: text }),
      );
      setComments((current) => [data.comment, ...current]);
      setText("");
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Komentar tidak dapat dikirim.");
    } finally {
      setBusy(false);
    }
  }
  async function remove(id: string) {
    setBusy(true);
    setError("");
    try {
      await api(`/api/comments/${id}`, json("DELETE"));
      setComments((current) => current.filter((item) => item.id !== id));
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Komentar tidak dapat dihapus.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="interactions">
      <div className="interaction-heading">
        <h3>
          <Icon name="comment" size={20} /> Komentar <span>{comments.length}</span>
        </h3>
        <button
          className={`button button-secondary like-button ${liked ? "liked" : ""}`}
          onClick={toggleLike}
          disabled={!user || busy}
          aria-pressed={liked}
        >
          <Icon name="heart" size={18} fill={liked ? "currentColor" : "none"} />{" "}
          {liked ? "Disukai" : "Suka"} <span>{count}</span>
        </button>
      </div>
      {!user && (
        <p className="interaction-login">
          <Link href="/masuk">Masuk</Link> untuk menyukai atau menulis komentar.
        </p>
      )}
      {user && (
        <form className="comment-form" onSubmit={submit}>
          <label htmlFor={`comment-${mediaId}`}>Tulis komentar</label>
          <textarea
            id={`comment-${mediaId}`}
            value={text}
            maxLength={1000}
            rows={3}
            placeholder="Bagikan pendapatmu…"
            onChange={(event) => setText(event.target.value)}
          />
          <div>
            <small>{text.length}/1000</small>
            <button className="button button-primary" disabled={busy || !text.trim()}>
              Kirim komentar <Icon name="arrowRight" size={16} />
            </button>
          </div>
        </form>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <p className="muted">Memuat komentar…</p>
      ) : comments.length ? (
        <div className="comments-list">
          {comments.map((comment) => (
            <article key={comment.id} className="comment">
              <span className="avatar">{comment.user.displayName.slice(0, 1).toUpperCase()}</span>
              <div>
                <strong>
                  {comment.user.displayName} <small>@{comment.user.username}</small>
                </strong>
                <time dateTime={comment.createdAt}>
                  {new Intl.DateTimeFormat("id-ID", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  }).format(new Date(comment.createdAt))}
                </time>
                <p>{comment.body}</p>
              </div>
              {user && comment.userId === user.id && (
                <button
                  className="icon-button"
                  aria-label="Hapus komentar"
                  onClick={() => remove(comment.id)}
                  disabled={busy}
                >
                  <Icon name="trash" size={18} />
                </button>
              )}
            </article>
          ))}
        </div>
      ) : (
        <p className="muted">Belum ada komentar. Jadilah yang pertama berbagi pendapat.</p>
      )}
    </section>
  );
}
