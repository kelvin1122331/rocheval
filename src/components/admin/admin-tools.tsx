"use client";

import { useEffect, useState } from "react";
import { api, json } from "@/lib/api-client";
import { plans } from "@/config/plans";

type Comment = {
  id: string;
  body: string;
  status: string;
  user: { username: string };
  media: { title: string };
};
export function AdminTools() {
  const [comments, setComments] = useState<Comment[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    api<{ comments: Comment[] }>("/api/admin/comments")
      .then((data) => setComments(data.comments))
      .catch((issue) =>
        setError(issue instanceof Error ? issue.message : "Komentar tidak tersedia."),
      );
  }, []);
  async function grant(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    const values = new FormData(event.currentTarget);
    try {
      await api(
        "/api/admin/subscriptions",
        json("POST", { username: values.get("username"), planSlug: values.get("planSlug") }),
      );
      setMessage("Langganan berhasil diberikan.");
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Langganan tidak dapat diberikan.");
    }
  }
  async function moderate(comment: Comment) {
    setError("");
    try {
      const data = await api<{ comment: Comment }>(
        `/api/admin/comments/${comment.id}`,
        json("PATCH", { status: comment.status === "VISIBLE" ? "HIDDEN" : "VISIBLE" }),
      );
      setComments((current) =>
        current.map((item) =>
          item.id === comment.id ? { ...item, status: data.comment.status } : item,
        ),
      );
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Moderasi gagal.");
    }
  }
  return (
    <div className="admin-tools">
      <section>
        <h2>Berikan langganan</h2>
        <form onSubmit={grant}>
          <label>
            Username
            <input name="username" required />
          </label>
          <label>
            Paket
            <select name="planSlug">
              {plans.map((plan) => (
                <option key={plan.slug} value={plan.slug}>
                  {plan.name}
                </option>
              ))}
            </select>
          </label>
          <button className="button button-primary">Berikan akses</button>
        </form>
      </section>
      {message && (
        <p className="success-message" role="status">
          {message}
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <section>
        <h2>Moderasi komentar</h2>
        <div className="admin-comments">
          {comments.length ? (
            comments.map((comment) => (
              <article key={comment.id}>
                <div>
                  <strong>
                    @{comment.user.username} · {comment.media.title}
                  </strong>
                  <p>{comment.body}</p>
                </div>
                <button className="button button-secondary" onClick={() => moderate(comment)}>
                  {comment.status === "VISIBLE" ? "Sembunyikan" : "Tampilkan"}
                </button>
              </article>
            ))
          ) : (
            <p className="muted">Belum ada komentar untuk dimoderasi.</p>
          )}
        </div>
      </section>
    </div>
  );
}
